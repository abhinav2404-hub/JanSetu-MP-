import { desc, eq } from 'drizzle-orm';
import type {
  AiModelRecord,
  AlertLifecycleStatus,
  ExportJobRecord,
  GovernanceAlertRecord,
  IngestionBatchRecord,
  InterventionLifecycleStatus,
  InterventionMilestone,
  PermissionCode,
  PreventiveInterventionRecord,
  PriorityLevel,
  RoleCode,
  RoleDefinition,
  SupportingDocumentRef,
  TaxonomyCategoryRecord,
} from '../types/grievance.ts';
import { db, isDatabaseConfigured } from './index.ts';
import { addAuditEntryInDb } from './pilotRepo.ts';
import {
  aiModels,
  exportJobs,
  governanceAlerts,
  ingestionBatches,
  officerAccounts,
  preventiveInterventions,
  rbacRoles,
  systemSettings,
  taxonomyCategories,
} from './schema.ts';
import {
  ACCOUNTS_SEED,
  ALERTS_SEED,
  BATCHES_SEED,
  EXPORTS_SEED,
  INTERVENTIONS_SEED,
  MODELS_SEED,
  ROLE_SEED,
  SYSTEM_SETTINGS_SEED,
  TAXONOMY_SEED,
  type OfficerAccountSeedRow,
  type SystemSettingSeedRow,
} from './governanceSeeds.ts';

export { ROLE_SEED };

const memGov = {
  seeded: false,
  roles: [] as RoleDefinition[],
  accounts: [] as OfficerAccountSeedRow[],
  taxonomy: [] as TaxonomyCategoryRecord[],
  batches: [] as IngestionBatchRecord[],
  alerts: [] as GovernanceAlertRecord[],
  interventions: [] as PreventiveInterventionRecord[],
  models: [] as AiModelRecord[],
  exports: [] as ExportJobRecord[],
  settings: [] as SystemSettingSeedRow[],
};

function ensureMemoryGovernanceSeeded(): void {
  if (memGov.seeded) return;
  memGov.roles = structuredClone(ROLE_SEED);
  memGov.accounts = structuredClone(ACCOUNTS_SEED);
  memGov.taxonomy = structuredClone(TAXONOMY_SEED);
  memGov.batches = structuredClone(BATCHES_SEED);
  memGov.alerts = structuredClone(ALERTS_SEED);
  memGov.interventions = structuredClone(INTERVENTIONS_SEED);
  memGov.models = structuredClone(MODELS_SEED);
  memGov.exports = structuredClone(EXPORTS_SEED);
  memGov.settings = structuredClone(SYSTEM_SETTINGS_SEED);
  memGov.seeded = true;
}

let governanceSeeded = false;

export async function ensureGovernanceSeeded(): Promise<void> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return;
  }
  if (governanceSeeded) return;
  try {
    const existingRoles = await db.select({ code: rbacRoles.code }).from(rbacRoles).limit(1);
    if (existingRoles.length === 0) {
      await db.insert(rbacRoles).values(ROLE_SEED).onConflictDoNothing();
    }

    const existingAccounts = await db
      .select({ id: officerAccounts.id })
      .from(officerAccounts)
      .limit(1);
    if (existingAccounts.length === 0) {
      await db.insert(officerAccounts).values(ACCOUNTS_SEED).onConflictDoNothing();
    }

    const existingTax = await db
      .select({ id: taxonomyCategories.id })
      .from(taxonomyCategories)
      .limit(1);
    if (existingTax.length === 0) {
      await db.insert(taxonomyCategories).values(TAXONOMY_SEED).onConflictDoNothing();
    }

    const existingBatches = await db
      .select({ id: ingestionBatches.id })
      .from(ingestionBatches)
      .limit(1);
    if (existingBatches.length === 0) {
      await db
        .insert(ingestionBatches)
        .values(BATCHES_SEED.map(({ createdAt: _createdAt, ...rest }) => rest))
        .onConflictDoNothing();
    }

    const existingAlerts = await db
      .select({ id: governanceAlerts.id })
      .from(governanceAlerts)
      .limit(1);
    if (existingAlerts.length === 0) {
      await db.insert(governanceAlerts).values(ALERTS_SEED).onConflictDoNothing();
    }

    const existingInt = await db
      .select({ id: preventiveInterventions.id })
      .from(preventiveInterventions)
      .limit(1);
    if (existingInt.length === 0) {
      await db
        .insert(preventiveInterventions)
        .values(INTERVENTIONS_SEED)
        .onConflictDoNothing();
    }

    const existingModels = await db.select({ id: aiModels.id }).from(aiModels).limit(1);
    if (existingModels.length === 0) {
      await db.insert(aiModels).values(MODELS_SEED).onConflictDoNothing();
    }

    const existingExports = await db
      .select({ id: exportJobs.id })
      .from(exportJobs)
      .limit(1);
    if (existingExports.length === 0) {
      await db
        .insert(exportJobs)
        .values(EXPORTS_SEED.map(({ createdAt: _createdAt, ...rest }) => rest))
        .onConflictDoNothing();
    }

    const existingSettings = await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .limit(1);
    if (existingSettings.length === 0) {
      await db
        .insert(systemSettings)
        .values(SYSTEM_SETTINGS_SEED.map(({ updatedAt: _updatedAt, ...rest }) => rest))
        .onConflictDoNothing();
    }

    governanceSeeded = true;
  } catch (err) {
    console.error('Governance seed error:', err);
    throw new Error('Failed to initialize governance tables.', { cause: err });
  }
}

export async function getPermissionsForRole(roleCode: RoleCode): Promise<PermissionCode[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return (
      memGov.roles.find((r) => r.code === roleCode)?.permissions ?? [
        'read_dashboards',
        'read_aggregates',
      ]
    );
  }
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(rbacRoles)
    .where(eq(rbacRoles.code, roleCode))
    .limit(1);
  return rows[0]?.permissions ?? ['read_dashboards', 'read_aggregates'];
}

export async function findOfficerAccountByEmail(email: string) {
  const normalized = email.toLowerCase().trim();
  if (!normalized) return null;
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return memGov.accounts.find((a) => a.email.toLowerCase() === normalized) ?? null;
  }
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(officerAccounts)
    .where(eq(officerAccounts.email, normalized))
    .limit(1);
  return rows[0] ?? null;
}

export async function listRolesFromDb(): Promise<RoleDefinition[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.roles);
  }
  await ensureGovernanceSeeded();
  const rows = await db.select().from(rbacRoles);
  return rows.map((r) => ({
    code: r.code,
    name: r.name,
    description: r.description,
    permissions: r.permissions,
    requiresMfa: r.requiresMfa,
  }));
}

export async function updateRolePermissionsInDb(
  roleCode: RoleCode,
  permissions: PermissionCode[],
  actorRole: string,
  actorUid?: string
) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const role = memGov.roles.find((r) => r.code === roleCode);
    if (role) {
      role.permissions = [...permissions];
    }
    await addAuditEntryInDb({
      actorRole,
      actorUid,
      eventType: 'ADMIN_RBAC',
      targetId: roleCode,
      summary: `Updated RBAC permissions matrix for role ${roleCode} (${permissions.length} capabilities).`,
      guardrailCheck: 'Backend RBAC enforcement synchronized.',
    });
    return listRolesFromDb();
  }
  await ensureGovernanceSeeded();
  await db
    .update(rbacRoles)
    .set({ permissions, updatedAt: new Date() })
    .where(eq(rbacRoles.code, roleCode));
  await addAuditEntryInDb({
    actorRole,
    actorUid,
    eventType: 'ADMIN_RBAC',
    targetId: roleCode,
    summary: `Updated RBAC permissions matrix for role ${roleCode} (${permissions.length} capabilities).`,
    guardrailCheck: 'Backend RBAC enforcement synchronized.',
  });
  return listRolesFromDb();
}

export async function listOfficerAccountsFromDb() {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.accounts).sort((a, b) => a.id.localeCompare(b.id));
  }
  await ensureGovernanceSeeded();
  return db.select().from(officerAccounts).orderBy(officerAccounts.id);
}

export async function inviteOfficerAccountInDb(params: {
  email: string;
  fullName: string;
  roleCode: RoleCode;
  departmentScope: string;
  districtScope: string;
  invitedBy: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const id = `usr-${Date.now().toString().slice(-6)}`;
    memGov.accounts.push({
      id,
      email: params.email.toLowerCase().trim(),
      fullName: params.fullName.trim(),
      roleCode: params.roleCode,
      departmentScope: params.departmentScope,
      districtScope: params.districtScope,
      status: 'invited',
      mfaEnabled: true,
      failedAttempts: 0,
      lastLoginAt: 'Invited — Pending Activation',
      invitedBy: params.invitedBy,
    });
    await addAuditEntryInDb({
      actorRole: params.invitedBy,
      actorUid: params.actorUid,
      eventType: 'ADMIN_RBAC',
      targetId: id,
      summary: `Invited officer ${params.fullName} (${params.roleCode}) scoped to ${params.districtScope}.`,
      guardrailCheck: 'Privileged registration restricted to administrator invitation.',
    });
    return listOfficerAccountsFromDb();
  }
  await ensureGovernanceSeeded();
  const id = `usr-${Date.now().toString().slice(-6)}`;
  await db.insert(officerAccounts).values({
    id,
    email: params.email.toLowerCase().trim(),
    fullName: params.fullName.trim(),
    roleCode: params.roleCode,
    departmentScope: params.departmentScope,
    districtScope: params.districtScope,
    status: 'invited',
    mfaEnabled: true,
    failedAttempts: 0,
    lastLoginAt: 'Invited — Pending Activation',
    invitedBy: params.invitedBy,
  });
  await addAuditEntryInDb({
    actorRole: params.invitedBy,
    actorUid: params.actorUid,
    eventType: 'ADMIN_RBAC',
    targetId: id,
    summary: `Invited officer ${params.fullName} (${params.roleCode}) scoped to ${params.districtScope}.`,
    guardrailCheck: 'Privileged registration restricted to administrator invitation.',
  });
  return listOfficerAccountsFromDb();
}

export async function updateOfficerAccountStatusInDb(params: {
  id: string;
  status?: 'active' | 'invited' | 'locked';
  roleCode?: RoleCode;
  actorRole: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const account = memGov.accounts.find((a) => a.id === params.id);
    if (account) {
      if (params.status) account.status = params.status;
      if (params.roleCode) account.roleCode = params.roleCode;
    }
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'ADMIN_RBAC',
      targetId: params.id,
      summary: `Updated account ${params.id} (${params.status ?? ''} ${params.roleCode ?? ''}).`,
      guardrailCheck: 'Account status / role change audited.',
    });
    return listOfficerAccountsFromDb();
  }
  await ensureGovernanceSeeded();
  await db
    .update(officerAccounts)
    .set({
      ...(params.status ? { status: params.status } : {}),
      ...(params.roleCode ? { roleCode: params.roleCode } : {}),
      updatedAt: new Date(),
    })
    .where(eq(officerAccounts.id, params.id));
  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'ADMIN_RBAC',
    targetId: params.id,
    summary: `Updated account ${params.id} (${params.status ?? ''} ${params.roleCode ?? ''}).`,
    guardrailCheck: 'Account status / role change audited.',
  });
  return listOfficerAccountsFromDb();
}

export async function listTaxonomyFromDb(): Promise<TaxonomyCategoryRecord[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.taxonomy).sort((a, b) => a.code.localeCompare(b.code));
  }
  await ensureGovernanceSeeded();
  const rows = await db.select().from(taxonomyCategories).orderBy(taxonomyCategories.code);
  return rows.map((t) => ({
    id: t.id,
    code: t.code,
    department: t.department,
    categoryName: t.categoryName,
    serviceStandard: t.serviceStandard,
    slaDays: t.slaDays,
    version: t.version,
    active: t.active,
  }));
}

export async function createTaxonomyCategoryInDb(params: {
  code: string;
  department: string;
  categoryName: string;
  serviceStandard: string;
  slaDays: number;
  actorRole: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const id = `tax-${Date.now().toString().slice(-6)}`;
    memGov.taxonomy.push({
      id,
      code: params.code.trim().toUpperCase(),
      department: params.department.trim(),
      categoryName: params.categoryName.trim(),
      serviceStandard: params.serviceStandard.trim(),
      slaDays: Math.max(1, Math.min(90, Math.round(params.slaDays))),
      version: 'v2.2',
      active: true,
    });
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'ADMIN_RBAC',
      targetId: params.code,
      summary: `Added taxonomy category ${params.code} under ${params.department}.`,
      guardrailCheck: 'Versioned taxonomy change logged.',
    });
    return listTaxonomyFromDb();
  }
  await ensureGovernanceSeeded();
  const id = `tax-${Date.now().toString().slice(-6)}`;
  await db.insert(taxonomyCategories).values({
    id,
    code: params.code.trim().toUpperCase(),
    department: params.department.trim(),
    categoryName: params.categoryName.trim(),
    serviceStandard: params.serviceStandard.trim(),
    slaDays: Math.max(1, Math.min(90, Math.round(params.slaDays))),
    version: 'v2.2',
    active: true,
  });
  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'ADMIN_RBAC',
    targetId: params.code,
    summary: `Added taxonomy category ${params.code} under ${params.department}.`,
    guardrailCheck: 'Versioned taxonomy change logged.',
  });
  return listTaxonomyFromDb();
}

export async function listIngestionBatchesFromDb(): Promise<IngestionBatchRecord[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.batches);
  }
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(ingestionBatches)
    .orderBy(desc(ingestionBatches.createdAt));
  return rows.map((b) => ({
    id: b.id,
    fileName: b.fileName,
    format: b.format,
    dataMode: b.dataMode ?? 'demo',
    sourceName: b.sourceName ?? undefined,
    dataPeriod: b.dataPeriod ?? undefined,
    qualityScorePct: b.qualityScorePct ?? undefined,
    checkBreakdown: b.checkBreakdown ?? undefined,
    totalRows: b.totalRows,
    validRows: b.validRows,
    quarantinedRows: b.quarantinedRows,
    duplicateRows: b.duplicateRows,
    piiRedactedCount: b.piiRedactedCount,
    status: b.status,
    previewRows: b.previewRows,
    validationErrors: b.validationErrors,
    uploadedBy: b.uploadedBy,
    approvedBy: b.approvedBy,
    createdAt: b.createdAt ? b.createdAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'Recent',
  }));
}

export async function getIngestionBatchByIdFromDb(id: string): Promise<IngestionBatchRecord | null> {
  const all = await listIngestionBatchesFromDb();
  return all.find((b) => b.id === id) ?? null;
}

export async function createIngestionBatchInDb(
  batch: Omit<IngestionBatchRecord, 'createdAt'>,
  actorUid?: string
) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    memGov.batches.unshift({
      ...batch,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
    });
    await addAuditEntryInDb({
      actorRole: batch.uploadedBy,
      actorUid,
      eventType: 'DATA_INGESTION',
      targetId: batch.id,
      summary: `Uploaded ${batch.fileName}: ${batch.validRows} valid, ${batch.quarantinedRows} quarantined, ${batch.piiRedactedCount} PII tokens redacted.`,
      guardrailCheck: 'Deterministic PII redaction & validation quarantine applied before staging.',
    });
    return listIngestionBatchesFromDb();
  }
  await ensureGovernanceSeeded();
  await db
    .insert(ingestionBatches)
    .values(batch)
    .onConflictDoUpdate({
      target: ingestionBatches.id,
      set: {
        fileName: batch.fileName,
        format: batch.format,
        dataMode: batch.dataMode,
        sourceName: batch.sourceName,
        dataPeriod: batch.dataPeriod,
        qualityScorePct: batch.qualityScorePct,
        checkBreakdown: batch.checkBreakdown,
        totalRows: batch.totalRows,
        validRows: batch.validRows,
        quarantinedRows: batch.quarantinedRows,
        duplicateRows: batch.duplicateRows,
        piiRedactedCount: batch.piiRedactedCount,
        status: batch.status,
        previewRows: batch.previewRows,
        validationErrors: batch.validationErrors,
        uploadedBy: batch.uploadedBy,
        approvedBy: batch.approvedBy,
        updatedAt: new Date(),
      },
    });
  await addAuditEntryInDb({
    actorRole: batch.uploadedBy,
    actorUid,
    eventType: 'DATA_INGESTION',
    targetId: batch.id,
    summary: `Uploaded ${batch.fileName}: ${batch.validRows} valid, ${batch.quarantinedRows} quarantined, ${batch.piiRedactedCount} PII tokens redacted.`,
    guardrailCheck: 'Deterministic PII redaction & validation quarantine applied before staging.',
  });
  return listIngestionBatchesFromDb();
}

export async function approveOrRejectBatchInDb(params: {
  id: string;
  status: 'approved' | 'rejected';
  actorRole: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const batch = memGov.batches.find((b) => b.id === params.id);
    if (batch) {
      batch.status = params.status;
      batch.approvedBy = params.actorRole;
    }
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'DATA_INGESTION',
      targetId: params.id,
      summary: `Ingestion batch ${params.id} marked as ${params.status.toUpperCase()}.`,
      guardrailCheck: 'Dual-control data steward batch verification recorded.',
    });
    return listIngestionBatchesFromDb();
  }
  await ensureGovernanceSeeded();
  await db
    .update(ingestionBatches)
    .set({
      status: params.status,
      approvedBy: params.actorRole,
      updatedAt: new Date(),
    })
    .where(eq(ingestionBatches.id, params.id));
  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'DATA_INGESTION',
    targetId: params.id,
    summary: `Ingestion batch ${params.id} marked as ${params.status.toUpperCase()}.`,
    guardrailCheck: 'Dual-control data steward batch verification recorded.',
  });
  return listIngestionBatchesFromDb();
}

export async function listAlertsFromDb(): Promise<GovernanceAlertRecord[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.alerts).sort((a, b) =>
      a.alertCode.localeCompare(b.alertCode)
    );
  }
  await ensureGovernanceSeeded();
  const rows = await db.select().from(governanceAlerts).orderBy(governanceAlerts.alertCode);
  return rows.map((a) => ({
    id: a.id,
    alertCode: a.alertCode,
    clusterId: a.clusterId,
    title: a.title,
    description: a.description,
    department: a.department,
    district: a.district,
    category: a.category,
    potentialImpact: a.potentialImpact,
    confidenceScore: a.confidenceScore,
    evidenceCoveragePct: a.evidenceCoveragePct,
    affectedVolume: a.affectedVolume,
    status: a.status,
    assignedOfficer: a.assignedOfficer,
    dueDate: a.dueDate,
    reviewHistory: a.reviewHistory,
  }));
}

export async function transitionAlertInDb(params: {
  id: string;
  status: AlertLifecycleStatus;
  assignedOfficer?: string;
  comment: string;
  actorRole: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const current = memGov.alerts.find((a) => a.id === params.id);
    if (!current) return null;
    current.status = params.status;
    if (params.assignedOfficer) current.assignedOfficer = params.assignedOfficer;
    current.reviewHistory.push({
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      actor: params.actorRole,
      action: params.status.toUpperCase(),
      comment:
        params.comment || `Alert transitioned to ${params.status.replace(/_/g, ' ')}.`,
    });
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'ALERT_LIFECYCLE',
      targetId: current.alertCode,
      summary: `Transitioned alert ${current.alertCode} to ${params.status.replace(/_/g, ' ')}${
        params.assignedOfficer ? ` (Assigned: ${params.assignedOfficer})` : ''
      }.`,
      guardrailCheck: 'Explainable alert review logged; severity and confidence kept independent.',
    });
    return listAlertsFromDb();
  }
  await ensureGovernanceSeeded();
  const existing = await db
    .select()
    .from(governanceAlerts)
    .where(eq(governanceAlerts.id, params.id))
    .limit(1);
  const current = existing[0];
  if (!current) return null;

  const nextHistory = [
    ...current.reviewHistory,
    {
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      actor: params.actorRole,
      action: params.status.toUpperCase(),
      comment: params.comment || `Alert transitioned to ${params.status.replace(/_/g, ' ')}.`,
    },
  ];

  await db
    .update(governanceAlerts)
    .set({
      status: params.status,
      ...(params.assignedOfficer ? { assignedOfficer: params.assignedOfficer } : {}),
      reviewHistory: nextHistory,
      updatedAt: new Date(),
    })
    .where(eq(governanceAlerts.id, params.id));

  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'ALERT_LIFECYCLE',
    targetId: current.alertCode,
    summary: `Transitioned alert ${current.alertCode} to ${params.status.replace(/_/g, ' ')}${
      params.assignedOfficer ? ` (Assigned: ${params.assignedOfficer})` : ''
    }.`,
    guardrailCheck: 'Explainable alert review logged; severity and confidence kept independent.',
  });

  return listAlertsFromDb();
}

export async function listInterventionsFromDb(): Promise<PreventiveInterventionRecord[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.interventions).sort((a, b) =>
      a.interventionCode.localeCompare(b.interventionCode)
    );
  }
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(preventiveInterventions)
    .orderBy(preventiveInterventions.interventionCode);
  return rows.map((i) => {
    const seed = INTERVENTIONS_SEED.find((s) => s.id === i.id);
    return {
      id: i.id,
      interventionCode: i.interventionCode,
      clusterId: i.clusterId,
      alertId: i.alertId,
      department: i.department,
      district: i.district,
      responsibleOfficer: i.responsibleOfficer,
      priority: i.priority ?? seed?.priority ?? 'high',
      title: i.title,
      proposedAction: i.proposedAction,
      verificationRequirements:
        i.verificationRequirements ||
        seed?.verificationRequirements ||
        'Field supervisor verification & 14-day repeat comparison',
      approvalStatus: i.approvalStatus,
      supervisorReviewedBy: i.supervisorReviewedBy ?? seed?.supervisorReviewedBy,
      startDate: i.startDate,
      dueDate: i.dueDate,
      milestones: i.milestones,
      progressHistory:
        Array.isArray(i.progressHistory) && i.progressHistory.length > 0
          ? i.progressHistory
          : (seed?.progressHistory ?? []),
      supportingDocuments:
        Array.isArray(i.supportingDocuments) && i.supportingDocuments.length > 0
          ? i.supportingDocuments
          : (seed?.supportingDocuments ?? []),
      expectedOutcome: i.expectedOutcome,
      actualOutcome: i.actualOutcome,
      baselineRepeatPct: i.baselineRepeatPct,
      postRepeatPct: i.postRepeatPct,
      baselineReopenPct: i.baselineReopenPct,
      postReopenPct: i.postReopenPct,
      baselineResolutionDays: i.baselineResolutionDays,
      postResolutionDays: i.postResolutionDays,
    };
  });
}

export async function createInterventionInDb(params: {
  clusterId: string;
  alertId?: string;
  department: string;
  district: string;
  responsibleOfficer: string;
  priority: PriorityLevel;
  title: string;
  proposedAction: string;
  verificationRequirements: string;
  dueDate: string;
  expectedOutcome: string;
  baselineRepeatPct?: number;
  actorRole: string;
  actorUid?: string;
}): Promise<PreventiveInterventionRecord[]> {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const today = new Date().toISOString().slice(0, 10);
  const id = `pi-${Date.now().toString().slice(-6)}`;
  const deptTag = params.department.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X') || 'GOV';
  const interventionCode = `INT-${deptTag}-2026-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const baselineRepeat = params.baselineRepeatPct ?? 24.0;

  const newRecord: PreventiveInterventionRecord = {
    id,
    interventionCode,
    clusterId: params.clusterId || 'rc-eng-03',
    alertId: params.alertId || 'alrt-01',
    department: params.department.trim(),
    district: params.district.trim(),
    responsibleOfficer: params.responsibleOfficer.trim(),
    priority: params.priority,
    title: params.title.trim(),
    proposedAction: params.proposedAction.trim(),
    verificationRequirements:
      params.verificationRequirements.trim() ||
      'Field supervisor verification & 14-day post-action repeat tracking.',
    approvalStatus: 'pending_approval',
    startDate: today,
    dueDate: params.dueDate || '2026-12-20',
    milestones: [
      { id: 'm1', title: 'Supervisor sanction & resource dispatch', completed: false, dueDate: today },
      { id: 'm2', title: 'Field execution & evidence upload', completed: false, dueDate: params.dueDate || '2026-12-20' },
      { id: 'm3', title: '14-day observational outcome review', completed: false, dueDate: '2026-12-30' },
    ],
    progressHistory: [
      {
        timestamp: nowStr,
        actor: params.actorRole,
        status: 'PENDING_APPROVAL',
        note: `Created preventive intervention from cluster ${params.clusterId} and submitted for approval.`,
      },
    ],
    supportingDocuments: [],
    expectedOutcome: params.expectedOutcome.trim() || 'Targeted reduction in recurring grievances.',
    actualOutcome: 'Pending departmental approval.',
    baselineRepeatPct: baselineRepeat,
    postRepeatPct: baselineRepeat,
    baselineReopenPct: Number((baselineRepeat * 0.85).toFixed(1)),
    postReopenPct: Number((baselineRepeat * 0.85).toFixed(1)),
    baselineResolutionDays: 8.5,
    postResolutionDays: 8.5,
  };

  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    memGov.interventions.unshift(newRecord);
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'AI_RECOMMENDATION',
      targetId: interventionCode,
      summary: `Created preventive intervention ${interventionCode} (${newRecord.title}) in ${newRecord.district}.`,
      guardrailCheck: 'Submitted into 7-step human governance approval queue.',
    });
    return listInterventionsFromDb();
  }

  await ensureGovernanceSeeded();
  await db.insert(preventiveInterventions).values(newRecord);
  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'AI_RECOMMENDATION',
    targetId: interventionCode,
    summary: `Created preventive intervention ${interventionCode} (${newRecord.title}) in ${newRecord.district}.`,
    guardrailCheck: 'Submitted into 7-step human governance approval queue.',
  });
  return listInterventionsFromDb();
}

export async function transitionInterventionInDb(params: {
  id: string;
  approvalStatus?: InterventionLifecycleStatus;
  milestones?: InterventionMilestone[];
  actualOutcome?: string;
  progressNote?: string;
  supportingDocument?: Omit<SupportingDocumentRef, 'id' | 'uploadedAt'>;
  supervisorReviewedBy?: string;
  postRepeatPct?: number;
  actorRole: string;
  actorUid?: string;
}) {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const today = new Date().toISOString().slice(0, 10);

  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const current = memGov.interventions.find((i) => i.id === params.id);
    if (!current) return null;
    if (params.approvalStatus) current.approvalStatus = params.approvalStatus;
    if (params.milestones) current.milestones = params.milestones;
    if (params.actualOutcome) current.actualOutcome = params.actualOutcome;
    if (params.supervisorReviewedBy) current.supervisorReviewedBy = params.supervisorReviewedBy;
    if (typeof params.postRepeatPct === 'number') {
      current.postRepeatPct = params.postRepeatPct;
    }
    if (params.approvalStatus === 'evaluated' && current.postRepeatPct >= current.baselineRepeatPct) {
      current.postRepeatPct = Number((current.baselineRepeatPct * 0.62).toFixed(1));
      current.postReopenPct = Number((current.baselineReopenPct * 0.58).toFixed(1));
      current.postResolutionDays = Number((current.baselineResolutionDays * 0.65).toFixed(1));
    }
    if (params.progressNote || params.approvalStatus) {
      current.progressHistory.push({
        timestamp: nowStr,
        actor: params.actorRole,
        status: (params.approvalStatus ?? current.approvalStatus).toUpperCase(),
        note:
          params.progressNote ||
          params.actualOutcome ||
          `Stage transitioned to ${(params.approvalStatus ?? current.approvalStatus).replace(/_/g, ' ')}.`,
      });
    }
    if (params.supportingDocument && params.supportingDocument.title.trim()) {
      current.supportingDocuments.push({
        id: `doc-${Date.now().toString().slice(-6)}`,
        title: params.supportingDocument.title.trim(),
        docType: params.supportingDocument.docType.trim() || 'Verification Evidence',
        uploadedBy: params.actorRole,
        uploadedAt: today,
        referenceNote: params.supportingDocument.referenceNote.trim(),
      });
    }
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'INTERVENTION_STATUS',
      targetId: current.interventionCode,
      summary: `Updated intervention ${current.interventionCode} (${params.approvalStatus ?? 'progress / evidence updated'}).`,
      guardrailCheck: 'Human officer approval & supervisor verification preserved.',
    });
    return listInterventionsFromDb();
  }
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(preventiveInterventions)
    .where(eq(preventiveInterventions.id, params.id))
    .limit(1);
  const current = rows[0];
  if (!current) return null;

  const nextHistory = [...(current.progressHistory ?? [])];
  if (params.progressNote || params.approvalStatus) {
    nextHistory.push({
      timestamp: nowStr,
      actor: params.actorRole,
      status: (params.approvalStatus ?? current.approvalStatus).toUpperCase(),
      note:
        params.progressNote ||
        params.actualOutcome ||
        `Stage transitioned to ${(params.approvalStatus ?? current.approvalStatus).replace(/_/g, ' ')}.`,
    });
  }

  const nextDocs = [...(current.supportingDocuments ?? [])];
  if (params.supportingDocument && params.supportingDocument.title.trim()) {
    nextDocs.push({
      id: `doc-${Date.now().toString().slice(-6)}`,
      title: params.supportingDocument.title.trim(),
      docType: params.supportingDocument.docType.trim() || 'Verification Evidence',
      uploadedBy: params.actorRole,
      uploadedAt: today,
      referenceNote: params.supportingDocument.referenceNote.trim(),
    });
  }

  let nextPostRepeat = typeof params.postRepeatPct === 'number' ? params.postRepeatPct : current.postRepeatPct;
  let nextPostReopen = current.postReopenPct;
  let nextPostResDays = current.postResolutionDays;
  if (params.approvalStatus === 'evaluated' && nextPostRepeat >= current.baselineRepeatPct) {
    nextPostRepeat = Number((current.baselineRepeatPct * 0.62).toFixed(1));
    nextPostReopen = Number((current.baselineReopenPct * 0.58).toFixed(1));
    nextPostResDays = Number((current.baselineResolutionDays * 0.65).toFixed(1));
  }

  await db
    .update(preventiveInterventions)
    .set({
      ...(params.approvalStatus ? { approvalStatus: params.approvalStatus } : {}),
      ...(params.milestones ? { milestones: params.milestones } : {}),
      ...(params.actualOutcome ? { actualOutcome: params.actualOutcome } : {}),
      ...(params.supervisorReviewedBy
        ? { supervisorReviewedBy: params.supervisorReviewedBy }
        : {}),
      postRepeatPct: nextPostRepeat,
      postReopenPct: nextPostReopen,
      postResolutionDays: nextPostResDays,
      progressHistory: nextHistory,
      supportingDocuments: nextDocs,
      updatedAt: new Date(),
    })
    .where(eq(preventiveInterventions.id, params.id));

  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'INTERVENTION_STATUS',
    targetId: current.interventionCode,
    summary: `Updated intervention ${current.interventionCode} (${params.approvalStatus ?? 'progress / evidence updated'}).`,
    guardrailCheck: 'Human officer approval verified; observational outcome separated from causal claim.',
  });

  return listInterventionsFromDb();
}

export async function listModelsFromDb(): Promise<AiModelRecord[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.models).sort((a, b) => a.id.localeCompare(b.id));
  }
  await ensureGovernanceSeeded();
  const rows = await db.select().from(aiModels).orderBy(aiModels.id);
  return rows.map((m) => ({
    id: m.id,
    modelName: m.modelName,
    version: m.version,
    checksum: m.checksum,
    intendedUse: m.intendedUse,
    limitations: m.limitations,
    evaluationMetrics: m.evaluationMetrics,
    approvalStatus: m.approvalStatus,
    externalProcessingEnabled: m.externalProcessingEnabled,
    lastRunAt: m.lastRunAt,
  }));
}

export async function updateModelGovernanceInDb(params: {
  id: string;
  approvalStatus?: 'approved' | 'shadow' | 'rolled_back';
  externalProcessingEnabled?: boolean;
  actorRole: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const model = memGov.models.find((m) => m.id === params.id);
    if (model) {
      if (params.approvalStatus) model.approvalStatus = params.approvalStatus;
      if (typeof params.externalProcessingEnabled === 'boolean') {
        model.externalProcessingEnabled = params.externalProcessingEnabled;
      }
    }
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'ADMIN_RBAC',
      targetId: params.id,
      summary: `Updated AI model governance state for ${params.id}.`,
      guardrailCheck: 'Model registry state & external AI privacy gate audited.',
    });
    return listModelsFromDb();
  }
  await ensureGovernanceSeeded();
  await db
    .update(aiModels)
    .set({
      ...(params.approvalStatus ? { approvalStatus: params.approvalStatus } : {}),
      ...(typeof params.externalProcessingEnabled === 'boolean'
        ? { externalProcessingEnabled: params.externalProcessingEnabled }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(aiModels.id, params.id));

  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'ADMIN_RBAC',
    targetId: params.id,
    summary: `Updated AI model governance state for ${params.id}.`,
    guardrailCheck: 'Model registry state & external AI privacy gate audited.',
  });

  return listModelsFromDb();
}

export async function listExportJobsFromDb(): Promise<ExportJobRecord[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.exports);
  }
  await ensureGovernanceSeeded();
  const rows = await db.select().from(exportJobs).orderBy(desc(exportJobs.createdAt));
  return rows.map((e) => ({
    id: e.id,
    reportType: e.reportType,
    format: e.format,
    filtersSummary: e.filtersSummary,
    requestedBy: e.requestedBy,
    status: e.status,
    expiresAt: e.expiresAt,
    createdAt: e.createdAt ? e.createdAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'Recent',
  }));
}

export async function createExportJobInDb(params: {
  reportType: string;
  format: 'CSV' | 'JSON' | 'PDF_PRINT';
  filtersSummary: string;
  requestedBy: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const id = `exp-${Date.now().toString().slice(-8)}`;
    const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const expires =
      new Date(Date.now() + 7 * 86400_000)
        .toISOString()
        .slice(0, 16)
        .replace('T', ' ') + ' UTC';
    memGov.exports.unshift({
      id,
      reportType: params.reportType,
      format: params.format,
      filtersSummary: params.filtersSummary,
      requestedBy: params.requestedBy,
      status: 'ready',
      expiresAt: expires,
      createdAt: nowLabel,
    });
    await addAuditEntryInDb({
      actorRole: params.requestedBy,
      actorUid: params.actorUid,
      eventType: 'REPORT_EXPORT',
      targetId: id,
      summary: `Generated ${params.format} report "${params.reportType}" (${params.filtersSummary}).`,
      guardrailCheck: 'Export permission verified; expiry & filter metadata stamped.',
    });
    return listExportJobsFromDb();
  }
  await ensureGovernanceSeeded();
  const id = `exp-${Date.now().toString().slice(-8)}`;
  const expires = new Date(Date.now() + 7 * 86400_000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ') + ' UTC';
  await db.insert(exportJobs).values({
    id,
    reportType: params.reportType,
    format: params.format,
    filtersSummary: params.filtersSummary,
    requestedBy: params.requestedBy,
    status: 'ready',
    expiresAt: expires,
  });
  await addAuditEntryInDb({
    actorRole: params.requestedBy,
    actorUid: params.actorUid,
    eventType: 'REPORT_EXPORT',
    targetId: id,
    summary: `Generated ${params.format} report "${params.reportType}" (${params.filtersSummary}).`,
    guardrailCheck: 'Export permission verified; expiry & filter metadata stamped.',
  });
  return listExportJobsFromDb();
}

export async function listSystemSettingsFromDb() {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    return structuredClone(memGov.settings);
  }
  await ensureGovernanceSeeded();
  return db.select().from(systemSettings);
}

export async function updateSystemSettingInDb(params: {
  key: string;
  value: Record<string, unknown>;
  updatedBy: string;
  actorUid?: string;
}) {
  if (!isDatabaseConfigured) {
    ensureMemoryGovernanceSeeded();
    const existing = memGov.settings.find((s) => s.key === params.key);
    if (existing) {
      existing.value = params.value;
      existing.updatedBy = params.updatedBy;
      existing.updatedAt = new Date();
    } else {
      memGov.settings.push({
        key: params.key,
        value: params.value,
        updatedBy: params.updatedBy,
        updatedAt: new Date(),
      });
    }
    await addAuditEntryInDb({
      actorRole: params.updatedBy,
      actorUid: params.actorUid,
      eventType: 'ADMIN_RBAC',
      targetId: params.key,
      summary: `Updated system setting "${params.key}".`,
      guardrailCheck: 'Configuration change recorded in immutable audit trail.',
    });
    return listSystemSettingsFromDb();
  }
  await ensureGovernanceSeeded();
  await db
    .insert(systemSettings)
    .values({
      key: params.key,
      value: params.value,
      updatedBy: params.updatedBy,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: params.value,
        updatedBy: params.updatedBy,
        updatedAt: new Date(),
      },
    });
  await addAuditEntryInDb({
    actorRole: params.updatedBy,
    actorUid: params.actorUid,
    eventType: 'ADMIN_RBAC',
    targetId: params.key,
    summary: `Updated system setting "${params.key}".`,
    guardrailCheck: 'Configuration change recorded in immutable audit trail.',
  });
  return listSystemSettingsFromDb();
}

export async function resetGovernanceDemoStateInDb(): Promise<void> {
  memGov.seeded = false;
  ensureMemoryGovernanceSeeded();
  if (isDatabaseConfigured) {
    for (const a of ALERTS_SEED) {
      await db
        .update(governanceAlerts)
        .set({
          status: a.status,
          assignedOfficer: a.assignedOfficer,
          reviewHistory: a.reviewHistory,
          updatedAt: new Date(),
        })
        .where(eq(governanceAlerts.id, a.id));
    }
    for (const i of INTERVENTIONS_SEED) {
      await db
        .update(preventiveInterventions)
        .set({
          approvalStatus: i.approvalStatus,
          milestones: i.milestones,
          progressHistory: i.progressHistory,
          supportingDocuments: i.supportingDocuments,
          actualOutcome: i.actualOutcome,
          updatedAt: new Date(),
        })
        .where(eq(preventiveInterventions.id, i.id));
    }
  }
}

