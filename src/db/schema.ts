import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  AlertLifecycleStatus,
  AlertReviewEvent,
  AlternativeExplanation,
  AuditEntry,
  ClassificationOverride,
  DataEnvironmentMode,
  DataQualityCheckBreakdown,
  InterventionAction,
  InterventionLifecycleStatus,
  InterventionMilestone,
  InterventionProgressEvent,
  PermissionCode,
  PriorityLevel,
  ReviewDecision,
  RoleCode,
  SupportingDocumentRef,
  TrendSeverity,
} from '../types/grievance.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('District Officer'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const districtMetrics = pgTable('district_metrics', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  totalSampleGrievances: integer('total_sample_grievances').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const grievanceClusters = pgTable('grievance_clusters', {
  id: text('id').primaryKey(),
  clusterCode: text('cluster_code').notNull().unique(),
  title: text('title').notNull(),
  department: text('department').notNull(),
  taxonomyCategory: text('taxonomy_category').notNull(),
  serviceStandard: text('service_standard').notNull(),
  district: text('district').notNull(),
  affectedBlocks: jsonb('affected_blocks').$type<string[]>().notNull(),
  ticketCount: integer('ticket_count').notNull(),
  nearDuplicateCount: integer('near_duplicate_count').notNull(),
  repeatRatePct: real('repeat_rate_pct').notNull(),
  paperClosureRatePct: real('paper_closure_rate_pct').notNull(),
  avgTimeToIdentifyDays: real('avg_time_to_identify_days').notNull(),
  severity: text('severity').$type<TrendSeverity>().notNull(),
  confidenceScore: real('confidence_score').notNull().default(0.84),
  rootCauseHypothesis: text('root_cause_hypothesis').notNull(),
  alternativeExplanations: jsonb('alternative_explanations')
    .$type<AlternativeExplanation[]>()
    .notNull()
    .default([]),
  explainableSignals: jsonb('explain_signals').$type<string[]>().notNull(),
  recommendedIntervention: text('recommended_intervention').notNull(),
  suggestedPriority: text('suggested_priority').$type<PriorityLevel>().notNull().default('high'),
  verificationRequirements: text('verification_requirements')
    .notNull()
    .default('Photo-verified site inspection & 14-day repeat tracking log.'),
  reviewDecision: text('review_decision').$type<ReviewDecision>().notNull().default('pending'),
  officerFeedbackNote: text('officer_feedback_note').notNull().default(''),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  overriddenClassification: jsonb('overridden_classification').$type<ClassificationOverride | null>(),
  aiPreventiveMemo: text('ai_preventive_memo'),
  interventionData: jsonb('intervention_data').$type<InterventionAction>().notNull(),
  sortOrder: integer('sort_order').notNull().default(100),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const grievanceSamples = pgTable('grievance_samples', {
  id: serial('id').primaryKey(),
  clusterId: text('cluster_id')
    .references(() => grievanceClusters.id, { onDelete: 'cascade' })
    .notNull(),
  ticketId: text('ticket_id').notNull().unique(),
  language: text('language').$type<'Hindi' | 'English' | 'Hinglish'>().notNull(),
  block: text('block').notNull(),
  filedAt: text('filed_at').notNull(),
  reopenCount: integer('reopen_count').notNull(),
  nearDuplicateGroupSize: integer('near_duplicate_group_size').notNull(),
  redactedText: text('redacted_text').notNull(),
  englishGloss: text('english_gloss').notNull(),
  createdByUid: text('created_by_uid'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  timestampLabel: text('timestamp_label').notNull(),
  actorRole: text('actor_role').notNull(),
  actorUid: text('actor_uid'),
  eventType: text('event_type').$type<AuditEntry['eventType']>().notNull(),
  targetId: text('target_id').notNull(),
  summary: text('summary').notNull(),
  guardrailCheck: text('guardrail_check').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  role: text('role').$type<'user' | 'model'>().notNull(),
  mode: text('mode').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const rbacRoles = pgTable('rbac_roles', {
  code: text('code').$type<RoleCode>().primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  permissions: jsonb('permissions').$type<PermissionCode[]>().notNull(),
  requiresMfa: boolean('requires_mfa').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const officerAccounts = pgTable('officer_accounts', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  roleCode: text('role_code').$type<RoleCode>().notNull(),
  departmentScope: text('department_scope').notNull(),
  districtScope: text('district_scope').notNull(),
  status: text('status').$type<'active' | 'invited' | 'locked'>().notNull().default('active'),
  mfaEnabled: boolean('mfa_enabled').notNull().default(true),
  failedAttempts: integer('failed_attempts').notNull().default(0),
  lastLoginAt: text('last_login_at').notNull(),
  invitedBy: text('invited_by').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const taxonomyCategories = pgTable('taxonomy_categories', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  department: text('department').notNull(),
  categoryName: text('category_name').notNull(),
  serviceStandard: text('service_standard').notNull(),
  slaDays: integer('sla_days').notNull(),
  version: text('version').notNull().default('v2.1'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const ingestionBatches = pgTable('ingestion_batches', {
  id: text('id').primaryKey(),
  fileName: text('file_name').notNull(),
  format: text('format').$type<'csv' | 'json' | 'xlsx' | 'xls'>().notNull(),
  dataMode: text('data_mode').$type<DataEnvironmentMode>().default('demo'),
  sourceName: text('source_name'),
  dataPeriod: text('data_period'),
  qualityScorePct: real('quality_score_pct'),
  checkBreakdown: jsonb('check_breakdown').$type<DataQualityCheckBreakdown | null>(),
  totalRows: integer('total_rows').notNull(),
  validRows: integer('valid_rows').notNull(),
  quarantinedRows: integer('quarantined_rows').notNull(),
  duplicateRows: integer('duplicate_rows').notNull(),
  piiRedactedCount: integer('pii_redacted_count').notNull(),
  status: text('status').$type<'pending_approval' | 'approved' | 'rejected'>().notNull(),
  previewRows: jsonb('preview_rows')
    .$type<
      Array<{
        ticketId: string;
        district: string;
        department: string;
        filedAt: string;
        redactedSummary: string;
      }>
    >()
    .notNull(),
  validationErrors: jsonb('validation_errors')
    .$type<Array<{ row: number; field: string; message: string }>>()
    .notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  approvedBy: text('approved_by'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const governanceAlerts = pgTable('governance_alerts', {
  id: text('id').primaryKey(),
  alertCode: text('alert_code').notNull().unique(),
  clusterId: text('cluster_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  department: text('department').notNull(),
  district: text('district').notNull(),
  category: text('category').notNull(),
  potentialImpact: text('potential_impact').$type<'high' | 'medium' | 'low'>().notNull(),
  confidenceScore: real('confidence_score').notNull(),
  evidenceCoveragePct: real('evidence_coverage_pct').notNull(),
  affectedVolume: integer('affected_volume').notNull(),
  status: text('status').$type<AlertLifecycleStatus>().notNull().default('new'),
  assignedOfficer: text('assigned_officer').notNull(),
  dueDate: text('due_date').notNull(),
  reviewHistory: jsonb('review_history').$type<AlertReviewEvent[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const preventiveInterventions = pgTable('preventive_interventions', {
  id: text('id').primaryKey(),
  interventionCode: text('intervention_code').notNull().unique(),
  clusterId: text('cluster_id').notNull(),
  alertId: text('alert_id').notNull(),
  department: text('department').notNull(),
  district: text('district').notNull(),
  responsibleOfficer: text('responsible_officer').notNull(),
  priority: text('priority').$type<PriorityLevel>().notNull().default('high'),
  title: text('title').notNull(),
  proposedAction: text('proposed_action').notNull(),
  verificationRequirements: text('verification_requirements')
    .notNull()
    .default('Field supervisor verification & 14-day repeat rate comparison'),
  approvalStatus: text('approval_status').$type<InterventionLifecycleStatus>().notNull(),
  supervisorReviewedBy: text('supervisor_reviewed_by'),
  startDate: text('start_date').notNull(),
  dueDate: text('due_date').notNull(),
  milestones: jsonb('milestones').$type<InterventionMilestone[]>().notNull(),
  progressHistory: jsonb('progress_history')
    .$type<InterventionProgressEvent[]>()
    .notNull()
    .default([]),
  supportingDocuments: jsonb('supporting_documents')
    .$type<SupportingDocumentRef[]>()
    .notNull()
    .default([]),
  expectedOutcome: text('expected_outcome').notNull(),
  actualOutcome: text('actual_outcome').notNull(),
  baselineRepeatPct: real('baseline_repeat_pct').notNull(),
  postRepeatPct: real('post_repeat_pct').notNull(),
  baselineReopenPct: real('baseline_reopen_pct').notNull(),
  postReopenPct: real('post_reopen_pct').notNull(),
  baselineResolutionDays: real('baseline_resolution_days').notNull(),
  postResolutionDays: real('post_resolution_days').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const aiModels = pgTable('ai_models', {
  id: text('id').primaryKey(),
  modelName: text('model_name').notNull(),
  version: text('version').notNull(),
  checksum: text('checksum').notNull(),
  intendedUse: text('intended_use').notNull(),
  limitations: text('limitations').notNull(),
  evaluationMetrics: jsonb('evaluation_metrics')
    .$type<{ evalF1?: number; latencyMs: number; piiLeakageIncidents: number }>()
    .notNull(),
  approvalStatus: text('approval_status')
    .$type<'approved' | 'shadow' | 'rolled_back'>()
    .notNull(),
  externalProcessingEnabled: boolean('external_processing_enabled')
    .notNull()
    .default(false),
  lastRunAt: text('last_run_at').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const exportJobs = pgTable('export_jobs', {
  id: text('id').primaryKey(),
  reportType: text('report_type').notNull(),
  format: text('format').$type<'CSV' | 'JSON' | 'PDF_PRINT'>().notNull(),
  filtersSummary: text('filters_summary').notNull(),
  requestedBy: text('requested_by').notNull(),
  status: text('status').$type<'ready' | 'expired'>().notNull().default('ready'),
  expiresAt: text('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const grievanceClustersRelations = relations(grievanceClusters, ({ many }) => ({
  samples: many(grievanceSamples),
}));

export const grievanceSamplesRelations = relations(grievanceSamples, ({ one }) => ({
  cluster: one(grievanceClusters, {
    fields: [grievanceSamples.clusterId],
    references: [grievanceClusters.id],
  }),
}));
