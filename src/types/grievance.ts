export type ViewId =
  | 'overview'
  | 'grievances'
  | 'analytics'
  | 'clusters'
  | 'predictions'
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
  | 'auth-portal'
  | 'authorized-log';

export type DataEnvironmentMode = 'demo' | 'real';

export type ReviewDecision = 'pending' | 'accepted' | 'refined' | 'rejected';

export type InterventionStatus = 'proposed' | 'in_progress' | 'verified_closed';

export type TrendSeverity = 'emerging_spike' | 'chronic_repeat' | 'stabilizing';

export type GrievanceStatus =
  | 'open'
  | 'in_progress'
  | 'resolved'
  | 'closed'
  | 'reopened';

export type PriorityLevel = 'critical' | 'high' | 'medium' | 'low';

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

export interface GrievanceTimelineEvent {
  timestamp: string;
  stage: string;
  actor: string;
  note: string;
}

export interface GrievanceRecord {
  id: string;
  ticketId: string;
  district: string;
  block: string;
  department: string;
  category: string;
  language: 'Hindi' | 'English' | 'Hinglish';
  filedAt: string;
  updatedAt: string;
  status: GrievanceStatus;
  priority: PriorityLevel;
  slaDays: number;
  resolutionDays: number | null;
  reopenCount: number;
  isRepeat: boolean;
  duplicateGroupId: string | null;
  clusterId: string | null;
  nlpConfidence: number;
  redactedSummary: string;
  englishGloss: string;
  datasetMode: DataEnvironmentMode;
  timeline: GrievanceTimelineEvent[];
}

export interface AlternativeExplanation {
  hypothesis: string;
  likelihoodPct: number;
  reason: string;
}

export interface ClassificationOverride {
  department: string;
  taxonomyCategory: string;
  rootCauseHypothesis: string;
  overriddenBy: string;
  overriddenAt: string;
  reason: string;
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
  confidenceScore: number;
  rootCauseHypothesis: string;
  alternativeExplanations: AlternativeExplanation[];
  explainableSignals: string[];
  recommendedIntervention: string;
  suggestedPriority: PriorityLevel;
  verificationRequirements: string;
  samples: DeidentifiedSample[];
  reviewDecision: ReviewDecision;
  officerFeedbackNote: string;
  reviewedBy?: string;
  reviewedAt?: string;
  overriddenClassification?: ClassificationOverride;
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
    | 'HUMAN_OVERRIDE'
    | 'AI_RECOMMENDATION'
    | 'INTERVENTION_STATUS'
    | 'PREVENTIVE_MEMO'
    | 'ALERT_LIFECYCLE'
    | 'DATA_INGESTION'
    | 'DATA_ACCESS'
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
  dataMode?: DataEnvironmentMode;
  activeDatasetLabel?: string;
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

export interface DataQualityCheckBreakdown {
  missingValues: number;
  duplicateRecords: number;
  invalidDates: number;
  inconsistentDistricts: number;
  inconsistentDepartments: number;
  incorrectCategories: number;
  suspiciousEntries: number;
}

export interface IngestionBatchRecord {
  id: string;
  fileName: string;
  format: 'csv' | 'json' | 'xlsx' | 'xls';
  dataMode?: DataEnvironmentMode;
  sourceName?: string;
  dataPeriod?: string;
  qualityScorePct?: number;
  checkBreakdown?: DataQualityCheckBreakdown;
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

export interface InterventionProgressEvent {
  timestamp: string;
  actor: string;
  status: string;
  note: string;
}

export interface SupportingDocumentRef {
  id: string;
  title: string;
  docType: string;
  uploadedBy: string;
  uploadedAt: string;
  referenceNote: string;
}

export interface PreventiveInterventionRecord {
  id: string;
  interventionCode: string;
  clusterId: string;
  alertId: string;
  department: string;
  district: string;
  responsibleOfficer: string;
  priority: PriorityLevel;
  title: string;
  proposedAction: string;
  verificationRequirements: string;
  approvalStatus: InterventionLifecycleStatus;
  supervisorReviewedBy?: string;
  startDate: string;
  dueDate: string;
  milestones: InterventionMilestone[];
  progressHistory: InterventionProgressEvent[];
  supportingDocuments: SupportingDocumentRef[];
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

export interface PredictionSeriesPoint {
  period: string;
  kind: 'actual' | 'forecast';
  actualVolume: number | null;
  forecastVolume: number | null;
  lower95: number | null;
  upper95: number | null;
  baselineAvg: number;
  zScore: number;
  isAnomaly: boolean;
}

export interface PredictionAnomaly {
  period: string;
  district: string;
  department: string;
  observedVolume: number;
  expectedVolume: number;
  zScore: number;
  severity: 'critical' | 'elevated';
  summary: string;
}

export interface BacktestFoldMetrics {
  originPeriod: string;
  targetPeriod: string;
  actualValue: number;
  predictedValue: number;
  absError: number;
  pctError: number;
  within95Interval: boolean;
  directionCorrect: boolean;
}

export interface DistrictRiskForecast {
  district: string;
  currentWeeklyAvg: number;
  projectedHorizonTotal: number;
  projectedChangePct: number;
  confidenceScorePct: number;
  riskLevel: 'high' | 'moderate' | 'low';
  primaryDriver: string;
}

export interface PredictionEnginePayload {
  generatedAt: string;
  horizonDays: 14 | 30 | 60;
  appliedFilters: {
    district: string;
    department: string;
  };
  methodology: string;
  forecastDisclaimer: string;
  isDemoData: boolean;
  series: PredictionSeriesPoint[];
  anomalies: PredictionAnomaly[];
  backtestSummary: {
    method: string;
    foldsEvaluated: number;
    mae: number;
    rmse: number;
    mapePct: number;
    directionalAccuracyPct: number;
    intervalCoverage95Pct: number;
  };
  backtestFolds: BacktestFoldMetrics[];
  districtRisks: DistrictRiskForecast[];
}

export interface RealDatasetMeta {
  batchId: string;
  fileName: string;
  sourceName: string;
  uploadDate: string;
  dataPeriod: string;
  validRows: number;
  qualityScorePct: number;
}

export interface EnvironmentStatePayload {
  mode: DataEnvironmentMode;
  activeDataset: RealDatasetMeta | null;
  availableRealDatasets: RealDatasetMeta[];
  lastSwitchedBy: string;
  lastSwitchedAt: string;
}

export type AuthorizedActionCategory =
  | 'Cluster & Root Causes'
  | 'Interventions & Workflow'
  | 'Alerts & Triage'
  | 'Ingestion & Data Quality'
  | 'Users & RBAC'
  | 'System Settings'
  | 'AI Governance'
  | 'Environment & Demo';

export interface AuthorizedPostLogEntry {
  id: string;
  timestamp: string; // ISO string
  url: string;
  endpoint: string;
  category: AuthorizedActionCategory;
  actionSummary: string;
  actorRole: string;
  roleCode: RoleCode;
  userEmail?: string;
  status: 'SUCCESS' | 'DENIED' | 'FAILED';
  httpStatus: number;
  durationMs: number;
  payload: Record<string, unknown>;
  responsePreview?: string;
  errorMessage?: string;
  guardrailNote?: string;
}

