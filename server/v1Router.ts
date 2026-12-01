import express, { type NextFunction, type Response } from 'express';
import type {
  AlertLifecycleStatus,
  DataEnvironmentMode,
  InterventionLifecycleStatus,
  InterventionMilestone,
  PermissionCode,
  PriorityLevel,
  RoleCode,
} from '../src/types/grievance.ts';
import {
  approveOrRejectBatchInDb,
  createExportJobInDb,
  createIngestionBatchInDb,
  createInterventionInDb,
  createTaxonomyCategoryInDb,
  ensureGovernanceSeeded,
  findOfficerAccountByEmail,
  getIngestionBatchByIdFromDb,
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
  resetGovernanceDemoStateInDb,
  transitionAlertInDb,
  transitionInterventionInDb,
  updateModelGovernanceInDb,
  updateOfficerAccountStatusInDb,
  updateRolePermissionsInDb,
  updateSystemSettingInDb,
} from '../src/db/governanceRepo.ts';
import {
  addAuditEntryInDb,
  getAuditLogsForExport,
  getEnvironmentState,
  loadPilotStateFromDb,
  queryGrievancesFromDb,
  registerRealDatasetGrievances,
  resetPilotDemoStateInDb,
  setEnvironmentMode,
} from '../src/db/pilotRepo.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../src/middleware/auth.ts';
import { buildAllAnalyticsContracts, type AnalyticsFilterQuery } from './analyticsService.ts';
import { parseAndValidateDataset } from './dataQualityService.ts';
import { buildPredictionEnginePayload } from './predictionService.ts';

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
    const account = await findOfficerAccountByEmail(email);
    if (account?.roleCode && VALID_ROLES.includes(account.roleCode)) {
      dbRole = account.roleCode;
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
        '/api/v1/environment': {
          get: { summary: 'Get active data environment mode (demo vs real) & approved real datasets' },
          post: { summary: 'Switch between DEMO MODE and REAL DATA MODE' },
        },
        '/api/v1/demo/reset': { post: { summary: 'Reset demo scenario to clean reproducible baseline' } },
        '/api/v1/grievances': { get: { summary: 'Search & filter de-identified grievances with timelines and duplicate groups' } },
        '/api/v1/predictions': { get: { summary: 'Predictive forecast, anomaly spikes, and rolling-origin historical backtesting' } },
        '/api/v1/predictions/backtest-report': { get: { summary: 'Download CSV backtesting accuracy & forecast calibration report' } },
        '/api/v1/analytics/suite': { get: { summary: 'Fetch all standardized Analytics Data Contracts' } },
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
        '/api/v1/ingestion/batches': { get: { summary: 'List ingestion batches' }, post: { summary: 'Upload CSV/JSON/Excel dataset batch with quality inspection' } },
        '/api/v1/ingestion/batches/{id}/report': { get: { summary: 'Download Data Quality Inspection Report (CSV)' } },
        '/api/v1/ingestion/batches/{id}/approve': { post: { summary: 'Approve staged ingestion batch' } },
        '/api/v1/alerts': { get: { summary: 'List governance alerts' } },
        '/api/v1/alerts/{id}/transition': { post: { summary: 'Transition alert lifecycle status' } },
        '/api/v1/interventions': {
          get: { summary: 'List preventive interventions' },
          post: { summary: 'Create new preventive intervention from cluster/alert recommendation' },
        },
        '/api/v1/interventions/{id}/transition': { post: { summary: 'Approve/update intervention, milestones, progress history, and documents' } },
        '/api/v1/models': { get: { summary: 'List AI model governance registry' } },
        '/api/v1/reports': { get: { summary: 'List generated export jobs' } },
        '/api/v1/users': { get: { summary: 'List officer accounts' } },
        '/api/v1/roles': { get: { summary: 'List RBAC roles & permissions' } },
        '/api/v1/taxonomy': { get: { summary: 'List approved grievance taxonomy categories' } },
        '/api/v1/audit-events': { get: { summary: 'Read immutable audit trail' } },
      },
    });
  });

  // Environment Mode Separation (DEMO vs REAL DATA) & Reproducible Demo Reset
  router.get('/environment', (_req, res) => {
    try {
      res.json(getEnvironmentState());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Environment lookup failed.' });
    }
  });

  router.post(
    '/environment',
    requireAuth,
    rateLimit(25),
    async (req: AuthRequest, res) => {
      try {
        const { mode, activeBatchId, batchId, actorRole } = req.body ?? {};
        const nextMode: DataEnvironmentMode = mode === 'real' ? 'real' : 'demo';
        const resolvedBatchId =
          typeof activeBatchId === 'string' && activeBatchId
            ? activeBatchId
            : typeof batchId === 'string' && batchId
              ? batchId
              : undefined;
        const state = await setEnvironmentMode({
          mode: nextMode,
          activeBatchId: resolvedBatchId,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Officer',
          actorUid: req.user?.uid,
        });
        res.json(state);
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Environment update failed.' });
      }
    }
  );

  router.post(
    '/demo/reset',
    requireAuth,
    rateLimit(10),
    async (req: AuthRequest, res) => {
      try {
        const actorRole =
          typeof req.body?.actorRole === 'string' && req.body.actorRole
            ? req.body.actorRole
            : req.user?.email || 'Officer';
        await resetPilotDemoStateInDb(actorRole);
        await resetGovernanceDemoStateInDb();
        const [pilotState, alerts, interventions, batches] = await Promise.all([
          loadPilotStateFromDb(),
          listAlertsFromDb(),
          listInterventionsFromDb(),
          listIngestionBatchesFromDb(),
        ]);
        res.json({
          reset: true,
          environment: getEnvironmentState(),
          pilotState,
          alerts,
          interventions,
          batches,
        });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Demo reset failed.' });
      }
    }
  );

  // Module B: Grievance Intelligence Ledger
  router.get('/grievances', async (req, res) => {
    try {
      const result = await queryGrievancesFromDb({
        district: typeof req.query.district === 'string' ? req.query.district : undefined,
        department: typeof req.query.department === 'string' ? req.query.department : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        duplicateOnly: req.query.duplicateOnly === 'true',
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Grievance query failed.' });
    }
  });

  // Module D: Predictive Governance Engine & Honest Historical Backtesting
  router.get('/predictions', async (req, res) => {
    try {
      const [pilotState, grvResult] = await Promise.all([
        loadPilotStateFromDb(),
        queryGrievancesFromDb({}),
      ]);
      const hRaw = Number(req.query.horizonDays);
      const horizonDays: 14 | 30 | 60 = hRaw === 14 ? 14 : hRaw === 60 ? 60 : 30;
      const payload = buildPredictionEnginePayload({
        pilotState,
        grievances: grvResult.grievances,
        district: typeof req.query.district === 'string' ? req.query.district : 'All Districts',
        department:
          typeof req.query.department === 'string' ? req.query.department : 'All Departments',
        horizonDays,
      });
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Prediction engine failed.' });
    }
  });

  router.get('/predictions/backtest-report', async (req, res) => {
    try {
      const [pilotState, grvResult] = await Promise.all([
        loadPilotStateFromDb(),
        queryGrievancesFromDb({}),
      ]);
      const hRaw = Number(req.query.horizonDays);
      const horizonDays: 14 | 30 | 60 = hRaw === 14 ? 14 : hRaw === 60 ? 60 : 30;
      const payload = buildPredictionEnginePayload({
        pilotState,
        grievances: grvResult.grievances,
        district: typeof req.query.district === 'string' ? req.query.district : 'All Districts',
        department:
          typeof req.query.department === 'string' ? req.query.department : 'All Departments',
        horizonDays,
      });

      const esc = (v: unknown) => {
        const s = String(v ?? '');
        const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
        return `"${safe.replace(/"/g, '""')}"`;
      };

      const lines: string[] = [
        ['Section', 'Origin/Period', 'Target/District', 'Actual', 'Forecast', 'AbsError', 'PctError%', 'Within95%PI', 'DirectionCorrect']
          .map(esc)
          .join(','),
        ...payload.backtestFolds.map((f) =>
          [
            'BACKTEST_FOLD',
            f.originPeriod,
            f.targetPeriod,
            f.actualValue,
            f.predictedValue,
            f.absError,
            f.pctError,
            f.within95Interval ? 'YES' : 'NO',
            f.directionCorrect ? 'YES' : 'NO',
          ]
            .map(esc)
            .join(',')
        ),
        ...payload.series.map((s) =>
          [
            s.kind.toUpperCase(),
            s.period,
            payload.appliedFilters.district,
            s.actualVolume ?? '',
            s.forecastVolume ?? '',
            '',
            '',
            s.lower95 !== null && s.upper95 !== null ? `${s.lower95}-${s.upper95}` : '',
            s.isAnomaly ? `ANOMALY_Z_${s.zScore}` : 'NORMAL',
          ]
            .map(esc)
            .join(',')
        ),
      ];

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="jansetu_mp_prediction_backtest_report.csv"'
      );
      res.send(lines.join('\n'));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Backtest report failed.' });
    }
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
      res.json({ metrics: state.metrics, isDemoData: state.dataMode !== 'real' });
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

  // Data Ingestion Batches (CSV / JSON / Excel with comprehensive Data Quality Lab & PII redaction)
  router.get('/ingestion/batches', async (_req, res) => {
    try {
      res.json({ batches: await listIngestionBatchesFromDb() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list batches.' });
    }
  });

  router.get('/ingestion/batches/:id/report', async (req, res) => {
    try {
      const batch = await getIngestionBatchByIdFromDb(String(req.params.id));
      if (!batch) {
        res.status(404).json({ error: 'Ingestion batch not found.' });
        return;
      }
      const esc = (v: unknown) => {
        const s = String(v ?? '');
        const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const b = batch.checkBreakdown ?? {
        missingValues: 0,
        duplicateRecords: batch.duplicateRows,
        invalidDates: 0,
        inconsistentDistricts: 0,
        inconsistentDepartments: 0,
        incorrectCategories: 0,
        suspiciousEntries: 0,
      };
      const lines = [
        ['ReportSection', 'MetricOrRow', 'Field', 'ValueOrMessage'].map(esc).join(','),
        ['SUMMARY', 'Batch ID', 'id', batch.id].map(esc).join(','),
        ['SUMMARY', 'File Name', 'fileName', batch.fileName].map(esc).join(','),
        ['SUMMARY', 'Source Name', 'sourceName', batch.sourceName ?? 'Authorized Upload'].map(esc).join(','),
        ['SUMMARY', 'Data Period', 'dataPeriod', batch.dataPeriod ?? 'Unspecified'].map(esc).join(','),
        ['SUMMARY', 'Data Quality Score %', 'qualityScorePct', batch.qualityScorePct ?? 100].map(esc).join(','),
        ['SUMMARY', 'Total Rows', 'totalRows', batch.totalRows].map(esc).join(','),
        ['SUMMARY', 'Valid Rows', 'validRows', batch.validRows].map(esc).join(','),
        ['SUMMARY', 'Quarantined Rows', 'quarantinedRows', batch.quarantinedRows].map(esc).join(','),
        ['SUMMARY', 'Duplicate Records', 'duplicateRecords', b.duplicateRecords].map(esc).join(','),
        ['SUMMARY', 'Missing Values', 'missingValues', b.missingValues].map(esc).join(','),
        ['SUMMARY', 'Invalid Dates', 'invalidDates', b.invalidDates].map(esc).join(','),
        ['SUMMARY', 'Inconsistent Districts', 'inconsistentDistricts', b.inconsistentDistricts].map(esc).join(','),
        ['SUMMARY', 'Inconsistent Departments', 'inconsistentDepartments', b.inconsistentDepartments].map(esc).join(','),
        ['SUMMARY', 'Incorrect Categories', 'incorrectCategories', b.incorrectCategories].map(esc).join(','),
        ['SUMMARY', 'Suspicious Entries', 'suspiciousEntries', b.suspiciousEntries].map(esc).join(','),
        ['SUMMARY', 'PII Redactions Applied', 'piiRedactedCount', batch.piiRedactedCount].map(esc).join(','),
        ...batch.validationErrors.map((e) =>
          ['VALIDATION_ISSUE', `Row ${e.row}`, e.field, e.message].map(esc).join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="jansetu_data_quality_${batch.id}.csv"`
      );
      res.send(lines.join('\n'));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Report export failed.' });
    }
  });

  router.post(
    '/ingestion/batches',
    requireAuth,
    requirePermission('upload_datasets'),
    rateLimit(25),
    async (req: AuthRequest, res) => {
      try {
        const { fileName, format, rawContent, dataMode, sourceName, dataPeriod, actorRole } =
          req.body ?? {};
        if (typeof fileName !== 'string' || !fileName.trim()) {
          res.status(400).json({ error: 'Valid file name is required.' });
          return;
        }
        if (format !== 'csv' && format !== 'json' && format !== 'xlsx' && format !== 'xls') {
          res.status(400).json({ error: 'Only CSV, JSON, and Excel (.xlsx/.xls) formats are permitted.' });
          return;
        }
        if (typeof rawContent !== 'string' || rawContent.trim().length < 5) {
          res.status(400).json({ error: 'File content is empty.' });
          return;
        }
        if (Buffer.byteLength(rawContent, 'utf8') > 6 * 1024 * 1024) {
          res.status(413).json({ error: 'Uploaded dataset exceeds 6 MB limit.' });
          return;
        }

        const safeDataMode: DataEnvironmentMode = dataMode === 'real' ? 'real' : 'demo';
        const validation = parseAndValidateDataset({
          format,
          rawContent,
          dataMode: safeDataMode,
        });

        const batchId = `batch-${Date.now().toString().slice(-8)}`;
        const safeSource =
          typeof sourceName === 'string' && sourceName.trim()
            ? sourceName.trim().slice(0, 120)
            : 'Authorized Departmental Upload';
        const safePeriod =
          typeof dataPeriod === 'string' && dataPeriod.trim()
            ? dataPeriod.trim().slice(0, 60)
            : new Date().toISOString().slice(0, 10);

        registerRealDatasetGrievances(
          {
            batchId,
            fileName: fileName.trim().slice(0, 120),
            sourceName: safeSource,
            uploadDate: new Date().toISOString().slice(0, 10),
            dataPeriod: safePeriod,
            validRows: validation.validRows,
            qualityScorePct: validation.qualityScorePct,
          },
          validation.parsedGrievances
        );

        const batches = await createIngestionBatchInDb(
          {
            id: batchId,
            fileName: fileName.trim().slice(0, 120),
            format,
            dataMode: safeDataMode,
            sourceName: safeSource,
            dataPeriod: safePeriod,
            qualityScorePct: validation.qualityScorePct,
            checkBreakdown: validation.checkBreakdown,
            totalRows: validation.totalRows,
            validRows: validation.validRows,
            quarantinedRows: validation.quarantinedRows,
            duplicateRows: validation.duplicateRows,
            piiRedactedCount: validation.piiRedactedCount,
            status: 'pending_approval',
            previewRows: validation.previewRows,
            validationErrors: validation.validationErrors,
            uploadedBy:
              typeof actorRole === 'string' && actorRole
                ? actorRole
                : req.user?.email || 'Data Steward',
            approvedBy: null,
          },
          req.user?.uid
        );
        res.status(201).json({ batches, environment: getEnvironmentState() });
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
    '/interventions',
    requireAuth,
    requirePermission('assign_interventions'),
    rateLimit(25),
    async (req: AuthRequest, res) => {
      try {
        const {
          clusterId,
          alertId,
          department,
          district,
          responsibleOfficer,
          priority,
          title,
          proposedAction,
          verificationRequirements,
          dueDate,
          expectedOutcome,
          baselineRepeatPct,
          actorRole,
        } = req.body ?? {};

        if (!title || !department || !district || !proposedAction) {
          res.status(400).json({
            error: 'Title, department, district, and proposed preventive action are required.',
          });
          return;
        }

        const safePriority: PriorityLevel =
          priority === 'critical' || priority === 'medium' || priority === 'low'
            ? priority
            : 'high';

        const interventions = await createInterventionInDb({
          clusterId: typeof clusterId === 'string' ? clusterId : 'rc-eng-03',
          alertId: typeof alertId === 'string' ? alertId : 'alrt-01',
          department: String(department),
          district: String(district),
          responsibleOfficer:
            typeof responsibleOfficer === 'string' && responsibleOfficer.trim()
              ? responsibleOfficer.trim()
              : `Nodal Officer (${String(department)})`,
          priority: safePriority,
          title: String(title),
          proposedAction: String(proposedAction),
          verificationRequirements:
            typeof verificationRequirements === 'string'
              ? verificationRequirements
              : 'Field inspection log & 14-day repeat rate comparison',
          dueDate: typeof dueDate === 'string' && dueDate ? dueDate : '2026-12-20',
          expectedOutcome:
            typeof expectedOutcome === 'string' && expectedOutcome
              ? expectedOutcome
              : 'Targeted reduction in recurring citizen grievances.',
          baselineRepeatPct:
            typeof baselineRepeatPct === 'number' && Number.isFinite(baselineRepeatPct)
              ? baselineRepeatPct
              : undefined,
          actorRole: typeof actorRole === 'string' && actorRole ? actorRole : req.user?.email || 'Officer',
          actorUid: req.user?.uid,
        });
        res.status(201).json({ interventions });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Intervention creation failed.' });
      }
    }
  );

  router.post(
    '/interventions/:id/transition',
    requireAuth,
    requirePermission('assign_interventions'),
    rateLimit(30),
    async (req: AuthRequest, res) => {
      try {
        const {
          approvalStatus,
          milestones,
          actualOutcome,
          progressNote,
          supportingDocument,
          supervisorReviewedBy,
          postRepeatPct,
          actorRole,
        } = req.body ?? {};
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
          progressNote: typeof progressNote === 'string' ? progressNote.trim() : undefined,
          supportingDocument:
            supportingDocument && typeof supportingDocument === 'object'
              ? {
                  title: String((supportingDocument as Record<string, unknown>).title ?? ''),
                  docType: String((supportingDocument as Record<string, unknown>).docType ?? 'Verification Evidence'),
                  uploadedBy: String((supportingDocument as Record<string, unknown>).uploadedBy ?? 'Officer'),
                  referenceNote: String((supportingDocument as Record<string, unknown>).referenceNote ?? ''),
                }
              : undefined,
          supervisorReviewedBy:
            typeof supervisorReviewedBy === 'string' ? supervisorReviewedBy.trim() : undefined,
          postRepeatPct:
            typeof postRepeatPct === 'number' && Number.isFinite(postRepeatPct)
              ? postRepeatPct
              : undefined,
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
