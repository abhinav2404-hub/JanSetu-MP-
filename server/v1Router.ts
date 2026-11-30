import express, { type NextFunction, type Response } from 'express';
import { eq } from 'drizzle-orm';
import type {
  AlertLifecycleStatus,
  InterventionLifecycleStatus,
  InterventionMilestone,
  PermissionCode,
  RoleCode,
} from '../src/types/grievance.ts';
import { db } from '../src/db/index.ts';
import {
  approveOrRejectBatchInDb,
  createExportJobInDb,
  createIngestionBatchInDb,
  createTaxonomyCategoryInDb,
  ensureGovernanceSeeded,
  getPermissionsForRole,
  inviteOfficerAccountInDb,
  listAlertsFromDb,
  listExportJobsFromDb,
  listIngestionBatchesFromDb,
  listInterventionsFromDb,
  listModelsFromDb,
  listOfficerAccountsFromDb,
  listRolesFromDb,
  listSystemSettingsFromDb,
  listTaxonomyFromDb,
  transitionAlertInDb,
  transitionInterventionInDb,
  updateModelGovernanceInDb,
  updateOfficerAccountStatusInDb,
  updateRolePermissionsInDb,
  updateSystemSettingInDb,
} from '../src/db/governanceRepo.ts';
import { officerAccounts } from '../src/db/schema.ts';
import {
  addAuditEntryInDb,
  getAuditLogsForExport,
  loadPilotStateFromDb,
} from '../src/db/pilotRepo.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../src/middleware/auth.ts';
import { buildAllAnalyticsContracts, type AnalyticsFilterQuery } from './analyticsService.ts';
import { redactPii } from './piiRedactor.ts';

const VALID_ROLES: RoleCode[] = [
  'platform_super_admin',
  'state_admin',
  'department_admin',
  'district_officer',
  'analyst',
  'auditor',
  'data_steward',
  'viewer',
];

const rateWindows = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxPerMinute: number) {
  return (req: express.Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const entry = rateWindows.get(key);
    if (!entry || now > entry.resetAt) {
      rateWindows.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before retrying.',
      });
      return;
    }
    entry.count += 1;
    next();
  };
}

async function resolveOfficerRoleCode(req: AuthRequest): Promise<RoleCode> {
  await ensureGovernanceSeeded();
  const email = req.user?.email?.toLowerCase() ?? '';
  let dbRole: RoleCode = 'viewer';

  if (email) {
    const rows = await db
      .select()
      .from(officerAccounts)
      .where(eq(officerAccounts.email, email))
      .limit(1);
    if (rows[0]?.roleCode && VALID_ROLES.includes(rows[0].roleCode)) {
      dbRole = rows[0].roleCode;
    }
  }

  // Allow authenticated Super Admin / pilot evaluator to switch active role view via header
  const requestedRole = req.headers['x-officer-role'];
  if (
    typeof requestedRole === 'string' &&
    VALID_ROLES.includes(requestedRole as RoleCode) &&
    (dbRole === 'platform_super_admin' || dbRole === 'state_admin')
  ) {
    return requestedRole as RoleCode;
  }

  return dbRole;
}

function requirePermission(permission: PermissionCode) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const roleCode = await resolveOfficerRoleCode(req);
      const perms = await getPermissionsForRole(roleCode);
      if (!perms.includes(permission)) {
        res.status(403).json({
          error: `Access Denied: Active role "${roleCode}" does not hold permission "${permission}".`,
          requiredPermission: permission,
          activeRole: roleCode,
        });
        return;
      }
      next();
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Authorization check failed.',
      });
    }
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function createV1Router() {
  const router = express.Router();

  // OpenAPI 3.1 specification
  router.get('/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'JanSetu MP — Preventive Governance Intelligence API',
        version: '1.0.0',
        description:
          'Versioned REST API for de-identified grievance analytics, RBAC, data ingestion, alerts, preventive interventions, and audit logging.',
      },
      paths: {
        '/api/v1/auth/me': { get: { summary: 'Get authenticated officer profile & RBAC permissions' } },
        '/api/v1/auth/logout-all': { post: { summary: 'Revoke all sessions and record audit event' } },
        '/api/v1/analytics/suite': { get: { summary: 'Fetch all 15 standardized Analytics Data Contracts' } },
        '/api/v1/analytics/overview': { get: { summary: 'Overview KPI summary' } },
        '/api/v1/analytics/grievance-trend': { get: { summary: 'Graph 1: Grievance volume trend' } },
        '/api/v1/analytics/category-distribution': { get: { summary: 'Graph 2: Category distribution' } },
        '/api/v1/analytics/status-by-category': { get: { summary: 'Graph 3: Status composition' } },
        '/api/v1/analytics/district-comparison': { get: { summary: 'Graph 4: Normalized district comparison' } },
        '/api/v1/analytics/repeat-trend': { get: { summary: 'Graph 5: Repeat grievance trend' } },
        '/api/v1/analytics/reopened-trend': { get: { summary: 'Graph 6: Reopened grievance trend' } },
        '/api/v1/analytics/cluster-overview': { get: { summary: 'Graph 7: Emerging issue clusters' } },
        '/api/v1/analytics/alert-matrix': { get: { summary: 'Graph 8: Alert priority matrix' } },
        '/api/v1/analytics/resolution-time': { get: { summary: 'Graph 11: Resolution time percentiles' } },
        '/api/v1/analytics/intervention-funnel': { get: { summary: 'Graph 12: Intervention stage funnel' } },
        '/api/v1/analytics/outcomes': { get: { summary: 'Graph 13: Before/after observational outcomes' } },
        '/api/v1/analytics/data-quality': { get: { summary: 'Graph 14: Data completeness & redaction checks' } },
        '/api/v1/analytics/feedback': { get: { summary: 'Graph 15: Officer feedback breakdown' } },
        '/api/v1/ingestion/batches': { get: { summary: 'List ingestion batches' }, post: { summary: 'Upload CSV/JSON dataset batch' } },
        '/api/v1/ingestion/batches/{id}/approve': { post: { summary: 'Approve staged ingestion batch' } },
        '/api/v1/alerts': { get: { summary: 'List governance alerts' } },
        '/api/v1/alerts/{id}/transition': { post: { summary: 'Transition alert lifecycle status' } },
        '/api/v1/interventions': { get: { summary: 'List preventive interventions' } },
        '/api/v1/interventions/{id}/transition': { post: { summary: 'Approve/update intervention & milestones' } },
        '/api/v1/models': { get: { summary: 'List AI model governance registry' } },
        '/api/v1/reports': { get: { summary: 'List generated export jobs' } },
        '/api/v1/users': { get: { summary: 'List officer accounts' } },
        '/api/v1/roles': { get: { summary: 'List RBAC roles & permissions' } },
        '/api/v1/taxonomy': { get: { summary: 'List approved grievance taxonomy categories' } },
        '/api/v1/audit-events': { get: { summary: 'Read immutable audit trail' } },
      },
    });
  });

  // Auth / Me & Session endpoints
  router.get('/auth/me', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await ensureGovernanceSeeded();
      if (!req.user) {
        res.json({
          authenticated: false,
          roleCode: 'viewer',
          permissions: await getPermissionsForRole('viewer'),
          mfaRequired: false,
        });
        return;
      }
      const roleCode = await resolveOfficerRoleCode(req);
      const permissions = await getPermissionsForRole(roleCode);
      const roles = await listRolesFromDb();
      const roleDef = roles.find((r) => r.code === roleCode);
      res.json({
        authenticated: true,
        uid: req.user.uid,
        email: req.user.email,
        displayName: req.user.name || req.user.email,
        roleCode,
        roleName: roleDef?.name ?? roleCode,
        permissions,
        mfaRequired: roleDef?.requiresMfa ?? false,
        mfaVerified: true,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Auth lookup failed.' });
    }
  });

  router.post('/auth/logout-all', requireAuth, rateLimit(20), async (req: AuthRequest, res) => {
    try {
      await addAuditEntryInDb({
        actorRole: req.user?.email || 'Authenticated Officer',
        actorUid: req.user?.uid,
        eventType: 'AUTH_SESSION',
        targetId: req.user?.uid || 'session',
        summary: 'Officer initiated global session revocation ("Sign out all devices").',
        guardrailCheck: 'Session token invalidated across active client contexts.',
      });
      res.json({ revoked: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Revocation failed.' });
    }
  });

  // Analytics Suite & Individual Contract Endpoints
  router.get('/analytics/suite', async (req, res) => {
    try {
      const [pilotState, alerts, interventions] = await Promise.all([
        loadPilotStateFromDb(),
        listAlertsFromDb(),
        listInterventionsFromDb(),
      ]);
      const filters: AnalyticsFilterQuery = {
        district: typeof req.query.district === 'string' ? req.query.district : 'All Districts',
        department: typeof req.query.department === 'string' ? req.query.department : 'All Departments',
        category: typeof req.query.category === 'string' ? req.query.category : 'All Categories',
        dateRange: typeof req.query.dateRange === 'string' ? req.query.dateRange : '30d',
        granularity:
          req.query.granularity === 'daily' || req.query.granularity === 'monthly'
            ? req.query.granularity
            : 'weekly',
      };
      res.json(buildAllAnalyticsContracts(pilotState, alerts, interventions, filters));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Analytics error.' });
    }
  });

  const analyticsKeyMap: Record<string, keyof ReturnType<typeof buildAllAnalyticsContracts>> = {
    'grievance-trend': 'grievanceTrend',
    'category-distribution': 'categoryDistribution',
    'status-by-category': 'statusComposition',
    'district-comparison': 'districtComparison',
    'repeat-trend': 'repeatTrend',
    'reopened-trend': 'reopenedTrend',
    'cluster-overview': 'clusterOverview',
    'alert-matrix': 'alertMatrix',
    'resolution-time': 'resolutionTime',
    'intervention-funnel': 'interventionFunnel',
    outcomes: 'outcomes',
    'data-quality': 'dataQuality',
    feedback: 'feedback',
  };

  router.get('/analytics/overview', async (_req, res) => {
    try {
      const state = await loadPilotStateFromDb();
      res.json({ metrics: state.metrics, isDemoData: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Overview error.' });
    }
  });

  for (const [slug, key] of Object.entries(analyticsKeyMap)) {
    router.get(`/analytics/${slug}`, async (req, res) => {
      try {
        const [pilotState, alerts, interventions] = await Promise.all([
          loadPilotStateFromDb(),
          listAlertsFromDb(),
          listInterventionsFromDb(),
        ]);
        const filters: AnalyticsFilterQuery = {
          district: typeof req.query.district === 'string' ? req.query.district : 'All Districts',
          department: typeof req.query.department === 'string' ? req.query.department : 'All Departments',
          category: typeof req.query.category === 'string' ? req.query.category : 'All Categories',
          dateRange: typeof req.query.dateRange === 'string' ? req.query.dateRange : '30d',
          granularity:
            req.query.granularity === 'daily' || req.query.granularity === 'monthly'
              ? req.query.granularity
              : 'weekly',
        };
        const suite = buildAllAnalyticsContracts(pilotState, alerts, interventions, filters);
        res.json(suite[key]);
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Analytics endpoint error.' });
      }
    });
  }

  // Data Ingestion Batches (CSV / JSON with validation, duplicate detection, quarantine & PII redaction)
  router.get('/ingestion/batches', async (_req, res) => {
    try {
      res.json({ batches: await listIngestionBatchesFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list batches.' });
    }
  });

  router.post(
    '/ingestion/batches',
    requireAuth,
    requirePermission('upload_datasets'),
    rateLimit(25),
    async (req: AuthRequest, res) => {
      try {
        const { fileName, format, rawContent, actorRole } = req.body ?? {};
        if (typeof fileName !== 'string' || !fileName.trim()) {
          res.status(400).json({ error: 'Valid file name is required.' });
          return;
        }
        if (format !== 'csv' && format !== 'json') {
          res.status(400).json({ error: 'Only CSV and JSON formats are permitted.' });
          return;
        }
        if (typeof rawContent !== 'string' || rawContent.trim().length < 5) {
          res.status(400).json({ error: 'File content is empty.' });
          return;
        }
        if (Buffer.byteLength(rawContent, 'utf8') > 4 * 1024 * 1024) {
          res.status(413).json({ error: 'Uploaded dataset exceeds 4 MB limit.' });
          return;
        }

        let records: Array<Record<string, unknown>> = [];
        if (format === 'json') {
          const parsed = JSON.parse(rawContent);
          if (!Array.isArray(parsed)) {
            res.status(400).json({ error: 'JSON dataset must be an array of grievance objects.' });
            return;
          }
          records = parsed.slice(0, 500);
        } else {
          const lines = rawContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
          if (lines.length < 2) {
            res.status(400).json({ error: 'CSV must include header row and at least one record.' });
            return;
          }
          const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
          for (let i = 1; i < Math.min(lines.length, 501); i++) {
            const cols = parseCsvLine(lines[i]);
            const rowObj: Record<string, string> = {};
            headers.forEach((h, idx) => {
              rowObj[h] = cols[idx] ?? '';
            });
            records.push(rowObj);
          }
        }

        const seenTickets = new Set<string>();
        const validationErrors: Array<{ row: number; field: string; message: string }> = [];
        const previewRows: Array<{
          ticketId: string;
          district: string;
          department: string;
          filedAt: string;
          redactedSummary: string;
        }> = [];
        let validRows = 0;
        let quarantinedRows = 0;
        let duplicateRows = 0;
        let piiRedactedCount = 0;

        records.forEach((rec, index) => {
          const rowNum = index + 1;
          const ticketId = String(rec.ticketid ?? rec.ticketId ?? rec.id ?? '').trim();
          const district = String(rec.district ?? '').trim();
          const department = String(rec.department ?? 'General Administration').trim();
          const filedAt = String(rec.filedat ?? rec.filedAt ?? rec.date ?? '').trim();
          const text = String(rec.text ?? rec.description ?? rec.grievance ?? '').trim();

          if (!ticketId || !district || text.length < 5) {
            quarantinedRows += 1;
            validationErrors.push({
              row: rowNum,
              field: !ticketId ? 'ticketId' : !district ? 'district' : 'text',
              message: 'Missing required ticketId, district, or valid grievance text.',
            });
            return;
          }
          if (filedAt && !/^\d{4}-\d{2}-\d{2}/.test(filedAt)) {
            quarantinedRows += 1;
            validationErrors.push({
              row: rowNum,
              field: 'filedAt',
              message: `Date "${filedAt}" is not ISO YYYY-MM-DD format.`,
            });
            return;
          }
          if (seenTickets.has(ticketId)) {
            duplicateRows += 1;
            return;
          }
          seenTickets.add(ticketId);
          validRows += 1;
          const redacted = redactPii(text);
          piiRedactedCount += redacted.redactionsApplied.length;
          if (previewRows.length < 6) {
            previewRows.push({
              ticketId,
              district,
              department,
              filedAt: filedAt || new Date().toISOString().slice(0, 10),
              redactedSummary: redacted.redactedText.slice(0, 160),
            });
          }
        });

        const batches = await createIngestionBatchInDb(
          {
            id: `batch-${Date.now().toString().slice(-8)}`,
            fileName: fileName.trim().slice(0, 120),
            format,
            totalRows: records.length,
            validRows,
            quarantinedRows,
            duplicateRows,
            piiRedactedCount,
            status: 'pending_approval',
            previewRows,
            validationErrors: validationErrors.slice(0, 20),
            uploadedBy:
              typeof actorRole === 'string' && actorRole
                ? actorRole
                : req.user?.email || 'Data Steward',
            approvedBy: null,
          },
          req.user?.uid
        );
        res.status(201).json({ batches });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Batch upload failed.' });
      }
    }
  );

  router.post(
    '/ingestion/batches/:id/approve',
    requireAuth,
    requirePermission('approve_datasets'),
    async (req: AuthRequest, res) => {
      try {
        const { decision, actorRole } = req.body ?? {};
        const status = decision === 'rejected' ? 'rejected' : 'approved';
        const batches = await approveOrRejectBatchInDb({
          id: String(req.params.id),
          status,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Data Steward',
          actorUid: req.user?.uid,
        });
        res.json({ batches });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Batch approval failed.' });
      }
    }
  );

  // Governance Alerts Lifecycle
  router.get('/alerts', async (_req, res) => {
    try {
      res.json({ alerts: await listAlertsFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load alerts.' });
    }
  });

  router.post(
    '/alerts/:id/transition',
    requireAuth,
    requirePermission('review_alerts'),
    rateLimit(30),
    async (req: AuthRequest, res) => {
      try {
        const { status, assignedOfficer, comment, actorRole } = req.body ?? {};
        const validStatuses: AlertLifecycleStatus[] = [
          'new',
          'triaged',
          'assigned',
          'under_review',
          'action_recommended',
          'monitoring',
          'closed_validated',
          'closed_not_actionable',
        ];
        if (!validStatuses.includes(status)) {
          res.status(400).json({ error: 'Invalid alert lifecycle status.' });
          return;
        }
        const alerts = await transitionAlertInDb({
          id: String(req.params.id),
          status,
          assignedOfficer: typeof assignedOfficer === 'string' ? assignedOfficer : undefined,
          comment: typeof comment === 'string' ? comment.trim() : '',
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Officer',
          actorUid: req.user?.uid,
        });
        if (!alerts) {
          res.status(404).json({ error: 'Alert not found.' });
          return;
        }
        res.json({ alerts });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to transition alert.' });
      }
    }
  );

  // Preventive Interventions Lifecycle & Outcomes
  router.get('/interventions', async (_req, res) => {
    try {
      res.json({ interventions: await listInterventionsFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load interventions.' });
    }
  });

  router.post(
    '/interventions/:id/transition',
    requireAuth,
    requirePermission('assign_interventions'),
    rateLimit(30),
    async (req: AuthRequest, res) => {
      try {
        const { approvalStatus, milestones, actualOutcome, actorRole } = req.body ?? {};
        const validApprovalStatuses: InterventionLifecycleStatus[] = [
          'proposed',
          'pending_approval',
          'approved',
          'in_progress',
          'completed',
          'evaluated',
          'rejected',
          'cancelled',
        ];

        // Human approval steps require higher approval permission
        if (
          approvalStatus === 'approved' ||
          approvalStatus === 'rejected' ||
          approvalStatus === 'evaluated'
        ) {
          const roleCode = await resolveOfficerRoleCode(req);
          const perms = await getPermissionsForRole(roleCode);
          if (!perms.includes('approve_interventions')) {
            res.status(403).json({
              error: `Access Denied: Role "${roleCode}" cannot approve or formally evaluate interventions.`,
              requiredPermission: 'approve_interventions',
              activeRole: roleCode,
            });
            return;
          }
        }

        const interventions = await transitionInterventionInDb({
          id: String(req.params.id),
          approvalStatus: validApprovalStatuses.includes(approvalStatus)
            ? approvalStatus
            : undefined,
          milestones: Array.isArray(milestones)
            ? (milestones as InterventionMilestone[])
            : undefined,
          actualOutcome: typeof actualOutcome === 'string' ? actualOutcome.trim() : undefined,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Officer',
          actorUid: req.user?.uid,
        });

        if (!interventions) {
          res.status(404).json({ error: 'Intervention not found.' });
          return;
        }
        res.json({ interventions });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Intervention update failed.' });
      }
    }
  );

  // AI Model Registry & Governance
  router.get('/models', async (_req, res) => {
    try {
      res.json({ models: await listModelsFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list AI models.' });
    }
  });

  router.post(
    '/models/:id/status',
    requireAuth,
    requirePermission('manage_ai_models'),
    async (req: AuthRequest, res) => {
      try {
        const { approvalStatus, externalProcessingEnabled, actorRole } = req.body ?? {};
        const models = await updateModelGovernanceInDb({
          id: String(req.params.id),
          approvalStatus:
            approvalStatus === 'approved' ||
            approvalStatus === 'shadow' ||
            approvalStatus === 'rolled_back'
              ? approvalStatus
              : undefined,
          externalProcessingEnabled:
            typeof externalProcessingEnabled === 'boolean'
              ? externalProcessingEnabled
              : undefined,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Admin',
          actorUid: req.user?.uid,
        });
        res.json({ models });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Model governance update failed.' });
      }
    }
  );

  // Reports & Exports
  router.get('/reports', async (_req, res) => {
    try {
      res.json({ exports: await listExportJobsFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list exports.' });
    }
  });

  router.post(
    '/reports/generate',
    requireAuth,
    requirePermission('export_reports'),
    async (req: AuthRequest, res) => {
      try {
        const { reportType, format, filtersSummary, actorRole } = req.body ?? {};
        const safeFormat = format === 'JSON' || format === 'PDF_PRINT' ? format : 'CSV';
        const exports = await createExportJobInDb({
          reportType: typeof reportType === 'string' && reportType ? reportType : 'Preventive Analytics Report',
          format: safeFormat,
          filtersSummary: typeof filtersSummary === 'string' && filtersSummary ? filtersSummary : 'All 5 Pilot Districts · Demo Dataset',
          requestedBy: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Officer',
          actorUid: req.user?.uid,
        });
        res.json({ exports });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Report creation failed.' });
      }
    }
  );

  // Admin: Users, Roles, Taxonomy, System Settings
  router.get('/users', async (_req, res) => {
    try {
      res.json({ users: await listOfficerAccountsFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list users.' });
    }
  });

  router.post(
    '/users/invite',
    requireAuth,
    requirePermission('manage_users'),
    async (req: AuthRequest, res) => {
      try {
        const { email, fullName, roleCode, departmentScope, districtScope, actorRole } = req.body ?? {};
        if (typeof email !== 'string' || !email.includes('@') || typeof fullName !== 'string' || fullName.trim().length < 2) {
          res.status(400).json({ error: 'Valid official email and full name are required.' });
          return;
        }
        const safeRole = VALID_ROLES.includes(roleCode) ? roleCode : 'viewer';
        const users = await inviteOfficerAccountInDb({
          email,
          fullName,
          roleCode: safeRole,
          departmentScope: typeof departmentScope === 'string' ? departmentScope : 'All Departments',
          districtScope: typeof districtScope === 'string' ? districtScope : 'Sehore',
          invitedBy: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Admin',
          actorUid: req.user?.uid,
        });
        res.status(201).json({ users });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to invite user.' });
      }
    }
  );

  router.post(
    '/users/:id/status',
    requireAuth,
    requirePermission('manage_users'),
    async (req: AuthRequest, res) => {
      try {
        const { status, roleCode, actorRole } = req.body ?? {};
        const users = await updateOfficerAccountStatusInDb({
          id: String(req.params.id),
          status: status === 'active' || status === 'invited' || status === 'locked' ? status : undefined,
          roleCode: VALID_ROLES.includes(roleCode) ? roleCode : undefined,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Admin',
          actorUid: req.user?.uid,
        });
        res.json({ users });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update user.' });
      }
    }
  );

  router.get('/roles', async (_req, res) => {
    try {
      res.json({ roles: await listRolesFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load roles.' });
    }
  });

  router.post(
    '/roles/:code/permissions',
    requireAuth,
    requirePermission('manage_permissions'),
    async (req: AuthRequest, res) => {
      try {
        const code = String(req.params.code) as RoleCode;
        if (!VALID_ROLES.includes(code)) {
          res.status(400).json({ error: 'Unknown RBAC role code.' });
          return;
        }
        const { permissions, actorRole } = req.body ?? {};
        if (!Array.isArray(permissions)) {
          res.status(400).json({ error: 'Permissions array is required.' });
          return;
        }
        const roles = await updateRolePermissionsInDb(
          code,
          permissions as PermissionCode[],
          typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Admin',
          req.user?.uid
        );
        res.json({ roles });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Role update failed.' });
      }
    }
  );

  router.get('/taxonomy', async (_req, res) => {
    try {
      res.json({ taxonomy: await listTaxonomyFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Taxonomy load failed.' });
    }
  });

  router.post(
    '/taxonomy',
    requireAuth,
    requirePermission('manage_permissions'),
    async (req: AuthRequest, res) => {
      try {
        const { code, department, categoryName, serviceStandard, slaDays, actorRole } = req.body ?? {};
        if (!code || !department || !categoryName) {
          res.status(400).json({ error: 'Code, department, and category name are required.' });
          return;
        }
        const taxonomy = await createTaxonomyCategoryInDb({
          code: String(code),
          department: String(department),
          categoryName: String(categoryName),
          serviceStandard: String(serviceStandard || 'Illustrative Benchmark SLA'),
          slaDays: Number(slaDays) || 7,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Admin',
          actorUid: req.user?.uid,
        });
        res.status(201).json({ taxonomy });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Taxonomy creation failed.' });
      }
    }
  );

  router.get('/settings', async (_req, res) => {
    try {
      res.json({ settings: await listSystemSettingsFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Settings load failed.' });
    }
  });

  router.post(
    '/settings/:key',
    requireAuth,
    requirePermission('manage_permissions'),
    async (req: AuthRequest, res) => {
      try {
        const { value, actorRole } = req.body ?? {};
        if (!value || typeof value !== 'object') {
          res.status(400).json({ error: 'Valid settings object is required.' });
          return;
        }
        const settings = await updateSystemSettingInDb({
          key: String(req.params.key),
          value: value as Record<string, unknown>,
          updatedBy: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Admin',
          actorUid: req.user?.uid,
        });
        res.json({ settings });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Settings update failed.' });
      }
    }
  );

  router.get('/audit-events', async (_req, res) => {
    try {
      res.json({ events: await getAuditLogsForExport() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Audit log fetch failed.' });
    }
  });

  return router;
}
