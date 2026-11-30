export type ViewId =
  | 'overview'
  | 'analytics'
  | 'clusters'
  | 'geospatial'
  | 'three3d'
  | 'alerts'
  | 'interventions'
  | 'outcomes'
  | 'intake'
  | 'models'
  | 'assistant'
  | 'reports'
  | 'governance'
  | 'admin'
  | 'auth-portal';

export type ReviewDecision = 'pending' | 'accepted' | 'refined' | 'rejected';

export type InterventionStatus = 'proposed' | 'in_progress' | 'verified_closed';

export type TrendSeverity = 'emerging_spike' | 'chronic_repeat' | 'stabilizing';

export type RoleCode =
  | 'platform_super_admin'
  | 'state_admin'
  | 'department_admin'
  | 'district_officer'
  | 'analyst'
  | 'auditor'
  | 'data_steward'
  | 'viewer';

export type PermissionCode =
  | 'read_dashboards'
  | 'read_aggregates'
  | 'read_redacted_evidence'
  | 'upload_datasets'
  | 'approve_datasets'
  | 'review_patterns'
  | 'review_alerts'
  | 'assign_interventions'
  | 'approve_interventions'
  | 'export_reports'
  | 'manage_users'
  | 'manage_permissions'
  | 'read_audit_logs'
  | 'manage_ai_models';

export type AlertLifecycleStatus =
  | 'new'
  | 'triaged'
  | 'assigned'
  | 'under_review'
  | 'action_recommended'
  | 'monitoring'
  | 'closed_validated'
  | 'closed_not_actionable';

export type InterventionLifecycleStatus =
  | 'proposed'
  | 'pending_approval'
  | 'approved'
  | 'in_progress'
  | 'completed'
  | 'evaluated'
  | 'rejected'
  | 'cancelled';

export interface DeidentifiedSample {
  ticketId: string;
  language: 'Hindi' | 'English' | 'Hinglish';
  block: string;
  filedAt: string;
  reopenCount: number;
  nearDuplicateGroupSize: number;
  redactedText: string;
  englishGloss: string;
}

export interface InterventionAction {
  id: string;
  title: string;
  ownerRole: string;
  serviceStandardRef: string;
  status: InterventionStatus;
  dueDate: string;
  expectedRepeatReductionPct: number;
  postActionRepeatDeltaPct?: number;
  notes: string;
}

export interface RootCauseCluster {
  id: string;
  clusterCode: string;
  title: string;
  department: string;
  taxonomyCategory: string;
  serviceStandard: string;
  district: string;
  affectedBlocks: string[];
  ticketCount: number;
  nearDuplicateCount: number;
  repeatRatePct: number;
  paperClosureRatePct: number;
  avgTimeToIdentifyDays: number;
  severity: TrendSeverity;
  rootCauseHypothesis: string;
  explainableSignals: string[];
  recommendedIntervention: string;
  samples: DeidentifiedSample[];
  reviewDecision: ReviewDecision;
  officerFeedbackNote: string;
  reviewedBy?: string;
  reviewedAt?: string;
  intervention: InterventionAction;
  aiPreventiveMemo?: string;
}

export interface BlockHotspot {
  id: string;
  name: string;
  district: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  grievanceVolume: number;
  repeatRatePct: number;
  nearDuplicatePct: number;
  actionClosurePct: number;
  topClusterId: string;
  topIssueSummary: string;
  kAnonymitySuppressed: boolean;
}

export interface PilotDistrict {
  id: string;
  name: string;
  hindiName: string;
  svgPath: string;
  labelX: number;
  labelY: number;
  lat: number;
  lng: number;
  totalSampleGrievances: number;
  repeatRatePct: number;
  nearDuplicateRatePct: number;
  paperClosureRatePct: number;
  actionClosureRatePct: number;
  emergingIssueLeadDays: number;
  weeklyRepeatTrend: number[];
  blocks: BlockHotspot[];
}

export interface DepartmentQualitySignal {
  department: string;
  shortName: string;
  sampleTickets: number;
  paperClosureRatePct: number;
  thirtyDayReopenRatePct: number;
  nearDuplicateRatePct: number;
  acceptedRootCauses: number;
  totalRootCauses: number;
}

export interface TrendAlert {
  id: string;
  clusterId: string;
  district: string;
  block: string;
  department: string;
  headline: string;
  signalBasis: string;
  detectedLeadDays: number;
  weekOverWeekSpikePct: number;
  detectedAt: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorRole: string;
  eventType:
    | 'PII_REDACTION'
    | 'NLP_TAXONOMY_CLUSTER'
    | 'CONSENTED_STT'
    | 'OFFICER_REVIEW'
    | 'INTERVENTION_STATUS'
    | 'PREVENTIVE_MEMO'
    | 'ALERT_LIFECYCLE'
    | 'DATA_INGESTION'
    | 'ADMIN_RBAC'
    | 'REPORT_EXPORT'
    | 'AUTH_SESSION';
  targetId: string;
  summary: string;
  guardrailCheck: string;
}

export interface PilotSummaryMetrics {
  classificationF1: number;
  rootCauseAcceptancePct: number;
  repeatComplaintRatePct: number;
  reopenedComplaintRatePct: number;
  repeatDeltaVsBaselinePct: number;
  medianTimeToIdentifyDays: number;
  actionClosureRatePct: number;
  totalSampleTickets: number;
  totalNearDuplicatesGrouped: number;
  activeCandidatePatterns: number;
  alertsAwaitingReview: number;
  interventionsInProgress: number;
}

export interface PilotStatePayload {
  districts: PilotDistrict[];
  clusters: RootCauseCluster[];
  departmentSignals: DepartmentQualitySignal[];
  trendAlerts: TrendAlert[];
  auditLog: AuditEntry[];
  metrics: PilotSummaryMetrics;
}

export interface NlpAnalysisResult {
  redactedText: string;
  redactionsApplied: string[];
  languageDetected: 'Hindi' | 'English' | 'Hinglish';
  department: string;
  taxonomyCategory: string;
  serviceStandard: string;
  normalizedEnglishSummary: string;
  normalizedHindiSummary: string;
  matchedClusterId: string | null;
  matchedClusterTitle: string | null;
  duplicateLikelihood:
    | 'High (Near-Duplicate)'
    | 'Moderate (Related Pattern)'
    | 'Low (Novel Issue)';
  repeatRiskReason: string;
  rootCauseHypothesis: string;
  recommendedPreventiveAction: string;
  confidenceRationale: string;
}

export type ChatMode = 'fast' | 'general' | 'deep';

export interface ChatTurn {
  id?: number;
  role: 'user' | 'model';
  mode: ChatMode;
  content: string;
  redactionsApplied?: string[];
  createdAt?: string;
}

export interface MapsGroundingPlace {
  title: string;
  uri: string;
  placeId?: string;
  reviewSnippets?: string[];
}

export interface MapsGroundingResponse {
  answerMarkdown: string;
  places: MapsGroundingPlace[];
  widgetToken?: string;
}

export interface OfficerNote {
  id: string;
  uid: string;
  district: string;
  block: string;
  clusterId: string;
  noteText: string;
  createdAtLabel: string;
}

export interface SavedBookmark {
  id: string;
  uid: string;
  targetId: string;
  label: string;
  viewType: 'cluster' | 'district';
}

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  permissions: PermissionCode[];
  requiresMfa: boolean;
}

export interface OfficerAccountRecord {
  id: string;
  email: string;
  fullName: string;
  roleCode: RoleCode;
  departmentScope: string;
  districtScope: string;
  status: 'active' | 'invited' | 'locked';
  mfaEnabled: boolean;
  failedAttempts: number;
  lastLoginAt: string;
  invitedBy: string;
}

export interface TaxonomyCategoryRecord {
  id: string;
  code: string;
  department: string;
  categoryName: string;
  serviceStandard: string;
  slaDays: number;
  version: string;
  active: boolean;
}

export interface IngestionBatchRecord {
  id: string;
  fileName: string;
  format: 'csv' | 'json';
  totalRows: number;
  validRows: number;
  quarantinedRows: number;
  duplicateRows: number;
  piiRedactedCount: number;
  status: 'pending_approval' | 'approved' | 'rejected';
  previewRows: Array<{
    ticketId: string;
    district: string;
    department: string;
    filedAt: string;
    redactedSummary: string;
  }>;
  validationErrors: Array<{ row: number; field: string; message: string }>;
  uploadedBy: string;
  approvedBy: string | null;
  createdAt: string;
}

export interface AlertReviewEvent {
  timestamp: string;
  actor: string;
  action: string;
  comment: string;
}

export interface GovernanceAlertRecord {
  id: string;
  alertCode: string;
  clusterId: string;
  title: string;
  description: string;
  department: string;
  district: string;
  category: string;
  potentialImpact: 'high' | 'medium' | 'low';
  confidenceScore: number;
  evidenceCoveragePct: number;
  affectedVolume: number;
  status: AlertLifecycleStatus;
  assignedOfficer: string;
  dueDate: string;
  reviewHistory: AlertReviewEvent[];
}

export interface InterventionMilestone {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string;
}

export interface PreventiveInterventionRecord {
  id: string;
  interventionCode: string;
  clusterId: string;
  alertId: string;
  department: string;
  district: string;
  responsibleOfficer: string;
  title: string;
  proposedAction: string;
  approvalStatus: InterventionLifecycleStatus;
  startDate: string;
  dueDate: string;
  milestones: InterventionMilestone[];
  expectedOutcome: string;
  actualOutcome: string;
  baselineRepeatPct: number;
  postRepeatPct: number;
  baselineReopenPct: number;
  postReopenPct: number;
  baselineResolutionDays: number;
  postResolutionDays: number;
}

export interface AiModelRecord {
  id: string;
  modelName: string;
  version: string;
  checksum: string;
  intendedUse: string;
  limitations: string;
  evaluationMetrics: {
    evalF1?: number;
    latencyMs: number;
    piiLeakageIncidents: number;
  };
  approvalStatus: 'approved' | 'shadow' | 'rolled_back';
  externalProcessingEnabled: boolean;
  lastRunAt: string;
}

export interface ExportJobRecord {
  id: string;
  reportType: string;
  format: 'CSV' | 'JSON' | 'PDF_PRINT';
  filtersSummary: string;
  requestedBy: string;
  status: 'ready' | 'expired';
  expiresAt: string;
  createdAt: string;
}

export interface AnalyticsContract<T> {
  metricId: string;
  metricName: string;
  unit: string;
  definitionVersion: string;
  periodStart: string;
  periodEnd: string;
  granularity: 'daily' | 'weekly' | 'monthly' | 'snapshot';
  series: T;
  numerator: number;
  denominator: number;
  appliedFilters: {
    district: string;
    department: string;
    category: string;
    dateRange: string;
  };
  dataSource: string;
  lastRefresh: string;
  dataCoveragePct: number;
  privacySuppression: string;
  limitations: string;
  isDemoData: boolean;
}
