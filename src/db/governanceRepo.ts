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
  RoleCode,
  RoleDefinition,
  TaxonomyCategoryRecord,
} from '../types/grievance.ts';
import { db } from './index.ts';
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

export const ROLE_SEED: RoleDefinition[] = [
  {
    code: 'platform_super_admin',
    name: 'Platform Super Admin',
    description: 'Full platform governance, RBAC administration, AI model approval, and security controls.',
    requiresMfa: true,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'read_redacted_evidence',
      'upload_datasets',
      'approve_datasets',
      'review_patterns',
      'review_alerts',
      'assign_interventions',
      'approve_interventions',
      'export_reports',
      'manage_users',
      'manage_permissions',
      'read_audit_logs',
      'manage_ai_models',
    ],
  },
  {
    code: 'state_admin',
    name: 'State Administrator',
    description: 'Cross-district oversight across Madhya Pradesh pilot corridor, approvals, and state reporting.',
    requiresMfa: true,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'read_redacted_evidence',
      'approve_datasets',
      'review_patterns',
      'review_alerts',
      'assign_interventions',
      'approve_interventions',
      'export_reports',
      'manage_users',
      'read_audit_logs',
    ],
  },
  {
    code: 'department_admin',
    name: 'Department Administrator',
    description: 'Line department nodal administration, taxonomy alignment, and intervention approval.',
    requiresMfa: true,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'read_redacted_evidence',
      'review_patterns',
      'review_alerts',
      'assign_interventions',
      'approve_interventions',
      'export_reports',
      'read_audit_logs',
    ],
  },
  {
    code: 'district_officer',
    name: 'District Officer',
    description: 'District Collector / SDM / Block review of root causes, alert assignments, and field execution.',
    requiresMfa: true,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'read_redacted_evidence',
      'review_patterns',
      'review_alerts',
      'assign_interventions',
      'export_reports',
    ],
  },
  {
    code: 'analyst',
    name: 'Analyst',
    description: 'Pattern exploration, statistical analytics, root-cause evidence triage, and report drafting.',
    requiresMfa: false,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'read_redacted_evidence',
      'review_patterns',
      'review_alerts',
      'export_reports',
    ],
  },
  {
    code: 'auditor',
    name: 'Auditor',
    description: 'Read-only oversight of audit logs, PII compliance checks, AI model cards, and exports.',
    requiresMfa: true,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'export_reports',
      'read_audit_logs',
    ],
  },
  {
    code: 'data_steward',
    name: 'Data Steward',
    description: 'Batch CSV/JSON dataset upload, schema mapping, PII redaction verification, and data quality.',
    requiresMfa: true,
    permissions: [
      'read_dashboards',
      'read_aggregates',
      'upload_datasets',
      'approve_datasets',
    ],
  },
  {
    code: 'viewer',
    name: 'Viewer',
    description: 'Read-only aggregate dashboard access without access to redacted evidence or mutations.',
    requiresMfa: false,
    permissions: ['read_dashboards', 'read_aggregates'],
  },
];

const ACCOUNTS_SEED = [
  {
    id: 'usr-01',
    email: 'abhinavmishra0701@gmail.com',
    fullName: 'Abhinav Mishra (Pilot Admin)',
    roleCode: 'platform_super_admin' as RoleCode,
    departmentScope: 'All Departments',
    districtScope: 'All 5 Pilot Districts',
    status: 'active' as const,
    mfaEnabled: true,
    failedAttempts: 0,
    lastLoginAt: '2026-11-30 07:35 UTC',
    invitedBy: 'System Bootstrap',
  },
  {
    id: 'usr-02',
    email: 'nodal.psmd@demo.jansetu.in',
    fullName: 'Dr. R. K. Verma',
    roleCode: 'state_admin' as RoleCode,
    departmentScope: 'Public Service Management Dept',
    districtScope: 'All 5 Pilot Districts',
    status: 'active' as const,
    mfaEnabled: true,
    failedAttempts: 0,
    lastLoginAt: '2026-11-29 14:10 UTC',
    invitedBy: 'abhinavmishra0701@gmail.com',
  },
  {
    id: 'usr-03',
    email: 'ee.phe.sehore@demo.jansetu.in',
    fullName: 'Er. Meenakshi Tiwari',
    roleCode: 'district_officer' as RoleCode,
    departmentScope: 'Public Health Engineering (PHE)',
    districtScope: 'Sehore',
    status: 'active' as const,
    mfaEnabled: true,
    failedAttempts: 0,
    lastLoginAt: '2026-11-28 11:05 UTC',
    invitedBy: 'nodal.psmd@demo.jansetu.in',
  },
  {
    id: 'usr-04',
    email: 'steward.data@demo.jansetu.in',
    fullName: 'S. P. Kulkarni',
    roleCode: 'data_steward' as RoleCode,
    departmentScope: 'All Departments',
    districtScope: 'All 5 Pilot Districts',
    status: 'active' as const,
    mfaEnabled: true,
    failedAttempts: 0,
    lastLoginAt: '2026-11-27 09:45 UTC',
    invitedBy: 'abhinavmishra0701@gmail.com',
  },
  {
    id: 'usr-05',
    email: 'audit.cag@demo.jansetu.in',
    fullName: 'N. Chatterjee',
    roleCode: 'auditor' as RoleCode,
    departmentScope: 'All Departments',
    districtScope: 'All 5 Pilot Districts',
    status: 'invited' as const,
    mfaEnabled: true,
    failedAttempts: 0,
    lastLoginAt: 'Pending Activation',
    invitedBy: 'abhinavmishra0701@gmail.com',
  },
];

const TAXONOMY_SEED: TaxonomyCategoryRecord[] = [
  {
    id: 'tax-01',
    code: 'PHE-WATER-01',
    department: 'Public Health Engineering (PHE)',
    categoryName: 'Rural Drinking Water / Handpump & Nal Jal Maintenance',
    serviceStandard: 'Illustrative Benchmark SLA — 7 Working Days (Verify with Dept)',
    slaDays: 7,
    version: 'v2.1',
    active: true,
  },
  {
    id: 'tax-02',
    code: 'REV-MUT-02',
    department: 'Revenue & Land Records',
    categoryName: 'Land Mutation (Namantaran) & Farmer Registry Seeding',
    serviceStandard: 'Illustrative Benchmark SLA — 30 Working Days (Verify with Dept)',
    slaDays: 30,
    version: 'v2.1',
    active: true,
  },
  {
    id: 'tax-03',
    code: 'ENG-DTR-03',
    department: 'Energy (MPMKVVCL DISCOM)',
    categoryName: 'Distribution Transformer Failure & Low Voltage Supply',
    serviceStandard: 'Illustrative Benchmark SLA — 3 Days Fair Weather (Verify with Dept)',
    slaDays: 3,
    version: 'v2.1',
    active: true,
  },
  {
    id: 'tax-04',
    code: 'SOC-DBT-04',
    department: 'Social Justice & Empowerment',
    categoryName: 'Old Age / Widow / Divyang Pension Disbursement',
    serviceStandard: 'Illustrative Benchmark SLA — Monthly Cycle (Verify with Dept)',
    slaDays: 10,
    version: 'v2.1',
    active: true,
  },
  {
    id: 'tax-05',
    code: 'URB-DRN-05',
    department: 'Urban Development & Housing',
    categoryName: 'Municipal Sanitation / Drainage Desilting',
    serviceStandard: 'Illustrative Benchmark SLA — 2 Days (Verify with Dept)',
    slaDays: 2,
    version: 'v2.1',
    active: true,
  },
  {
    id: 'tax-06',
    code: 'FCS-PDS-06',
    department: 'Food & Civil Supplies',
    categoryName: 'PDS Ration Distribution & e-KYC Authentication',
    serviceStandard: 'Illustrative Benchmark SLA — 5 Days (Verify with Dept)',
    slaDays: 5,
    version: 'v2.1',
    active: true,
  },
  {
    id: 'tax-07',
    code: 'RDP-WAG-07',
    department: 'Rural Development & Panchayat',
    categoryName: 'Wage Payment Delay & Gram Panchayat Works',
    serviceStandard: 'Illustrative Benchmark SLA — 15 Days (Verify with Dept)',
    slaDays: 15,
    version: 'v2.1',
    active: true,
  },
];

const BATCHES_SEED: IngestionBatchRecord[] = [
  {
    id: 'batch-2026-1128',
    fileName: 'synthetic_demo_sehore_raisen_nov26.csv',
    format: 'csv',
    totalRows: 120,
    validRows: 114,
    quarantinedRows: 4,
    duplicateRows: 2,
    piiRedactedCount: 39,
    status: 'approved',
    previewRows: [
      {
        ticketId: 'DEMO-SH-1041',
        district: 'Sehore',
        department: 'Public Health Engineering (PHE)',
        filedAt: '2026-11-26',
        redactedSummary: 'ग्राम [BLOCK_ONLY] हैंडपंप मरम्मत के 2 दिन बाद फिर बंद। संपर्क [REDACTED_PHONE]।',
      },
      {
        ticketId: 'DEMO-RS-1042',
        district: 'Raisen',
        department: 'Energy (MPMKVVCL DISCOM)',
        filedAt: '2026-11-26',
        redactedSummary: '11kV feeder voltage sag during irrigation peak; fuse replaced twice.',
      },
    ],
    validationErrors: [
      { row: 18, field: 'filedAt', message: 'Invalid ISO date format (quarantined).' },
      { row: 47, field: 'district', message: 'Unknown block mapping outside pilot corridor.' },
    ],
    uploadedBy: 'S. P. Kulkarni (Data Steward)',
    approvedBy: 'Dr. R. K. Verma (State Admin)',
    createdAt: '2026-11-28 08:30 UTC',
  },
];

const ALERTS_SEED: GovernanceAlertRecord[] = [
  {
    id: 'alrt-01',
    alertCode: 'ALT-ENG-001',
    clusterId: 'rc-eng-03',
    title: '11kV Feeder #4 DTR Repeat Trips (+48% WoW Synthetic Signal)',
    description: '16 near-duplicate tickets & 19h median reopen gap after fuse-patch closure in Bareli & Multai.',
    department: 'Energy (MPMKVVCL DISCOM)',
    district: 'Raisen',
    category: 'Distribution Transformer Failure & Low Voltage Supply',
    potentialImpact: 'high',
    confidenceScore: 0.89,
    evidenceCoveragePct: 92,
    affectedVolume: 212,
    status: 'action_recommended',
    assignedOfficer: 'Superintending Engineer — DISCOM',
    dueDate: '2026-12-06',
    reviewHistory: [
      {
        timestamp: '2026-11-28 09:20 UTC',
        actor: 'Analytics Engine',
        action: 'CREATED',
        comment: 'Triggered by 48% week-over-week repeat spike on Bareli agricultural feeder.',
      },
      {
        timestamp: '2026-11-28 11:10 UTC',
        actor: 'State Administrator',
        action: 'ASSIGNED',
        comment: 'Assigned to DISCOM O&M wing for preventive load balancing review.',
      },
    ],
  },
  {
    id: 'alrt-02',
    alertCode: 'ALT-PHE-002',
    clusterId: 'rc-phe-01',
    title: 'Ashta 14-Habitation Handpump Reopen Loop',
    description: '31.5% 30-day reopen rate despite 93.4% paper closure; probable GI riser pipe corrosion.',
    department: 'Public Health Engineering (PHE)',
    district: 'Sehore',
    category: 'Rural Drinking Water / Handpump & Nal Jal Maintenance',
    potentialImpact: 'high',
    confidenceScore: 0.93,
    evidenceCoveragePct: 95,
    affectedVolume: 184,
    status: 'monitoring',
    assignedOfficer: 'Executive Engineer — PHE Sehore',
    dueDate: '2026-12-10',
    reviewHistory: [
      {
        timestamp: '2026-11-24 10:00 UTC',
        actor: 'Executive Engineer — PHE Sehore',
        action: 'ACCEPTED',
        comment: 'Hydro-rig batch lowering schedule confirmed for 14 habitations.',
      },
    ],
  },
  {
    id: 'alrt-03',
    alertCode: 'ALT-URB-003',
    clusterId: 'rc-urb-05',
    title: 'Shared Highway Outfall Backflow Across 3 Wards',
    description: '41 near-duplicate drainage complaints clustered within 1.4 km peri-urban corridor.',
    department: 'Urban Development & Housing',
    district: 'Raisen',
    category: 'Municipal Sanitation / Drainage Desilting',
    potentialImpact: 'medium',
    confidenceScore: 0.81,
    evidenceCoveragePct: 86,
    affectedVolume: 94,
    status: 'new',
    assignedOfficer: 'Unassigned',
    dueDate: '2026-12-04',
    reviewHistory: [
      {
        timestamp: '2026-11-26 17:20 UTC',
        actor: 'Analytics Engine',
        action: 'CREATED',
        comment: 'Spatial clustering detected repeat greywater backflow complaints.',
      },
    ],
  },
  {
    id: 'alrt-04',
    alertCode: 'ALT-SOC-004',
    clusterId: 'rc-soc-04',
    title: 'Pension DBT Rejections Following Bank IFSC Merger',
    description: '74% of non-credit cases trace to 3 merged cooperative/regional bank IFSC series.',
    department: 'Social Justice & Empowerment',
    district: 'Betul',
    category: 'Old Age / Widow / Divyang Pension Disbursement',
    potentialImpact: 'high',
    confidenceScore: 0.87,
    evidenceCoveragePct: 88,
    affectedVolume: 118,
    status: 'under_review',
    assignedOfficer: 'District Social Justice Officer — Betul',
    dueDate: '2026-12-08',
    reviewHistory: [
      {
        timestamp: '2026-11-20 12:15 UTC',
        actor: 'District Officer',
        action: 'UNDER_REVIEW',
        comment: 'Cross-checking LDM NPCI mapper exception file.',
      },
    ],
  },
];

const INTERVENTIONS_SEED: PreventiveInterventionRecord[] = [
  {
    id: 'pi-01',
    interventionCode: 'INT-PHE-2026-01',
    clusterId: 'rc-phe-01',
    alertId: 'alrt-02',
    department: 'Public Health Engineering (PHE)',
    district: 'Sehore',
    responsibleOfficer: 'Sub-Divisional Officer (PHE Ashta)',
    title: 'Batch Riser-Pipe Extension & Cylinder Overhaul Drive',
    proposedAction: 'Mobilize hydro-rig across 14 flagged habitations for +6m riser pipe extension and photo-verified 15-day discharge audit.',
    approvalStatus: 'in_progress',
    startDate: '2026-11-24',
    dueDate: '2026-12-10',
    milestones: [
      { id: 'm1', title: 'Site inspection & water-table drawdown log', completed: true, dueDate: '2026-11-26' },
      { id: 'm2', title: 'Hydro-rig lowering in 14 habitations (9/14 complete)', completed: false, dueDate: '2026-12-05' },
      { id: 'm3', title: '15-day post-repair discharge verification', completed: false, dueDate: '2026-12-10' },
    ],
    expectedOutcome: 'Target 50–58% reduction in 30-day handpump repeat filings (illustrative goal).',
    actualOutcome: 'Monitoring in progress (9/14 sites lowered).',
    baselineRepeatPct: 31.5,
    postRepeatPct: 19.2,
    baselineReopenPct: 26.8,
    postReopenPct: 14.5,
    baselineResolutionDays: 9.4,
    postResolutionDays: 5.8,
  },
  {
    id: 'pi-02',
    interventionCode: 'INT-REV-2026-02',
    clusterId: 'rc-rev-02',
    alertId: 'alrt-02',
    department: 'Revenue & Land Records',
    district: 'Sehore',
    responsibleOfficer: 'Tehsildar & Janpad CEO (Bhairunda / Sironj)',
    title: 'Joint Tehsil–Panchayat Phonetic e-KYC Correction Camps',
    proposedAction: 'Hold Saturday joint Patwari + CSC camps to resolve Samagra-Aadhaar Hindi/English transliteration mismatches.',
    approvalStatus: 'evaluated',
    startDate: '2026-11-12',
    dueDate: '2026-11-28',
    milestones: [
      { id: 'm1', title: 'Export phonetic mismatch queue by halka', completed: true, dueDate: '2026-11-15' },
      { id: 'm2', title: 'Conduct 2 Saturday joint camps (318 resolved)', completed: true, dueDate: '2026-11-23' },
      { id: 'm3', title: '14-day observational follow-up review', completed: true, dueDate: '2026-11-28' },
    ],
    expectedOutcome: 'Reduce repeat mutation & PM-KISAN filings from phonetic mismatch.',
    actualOutcome: '14-day observational repeat rate shifted from 26.9% to 15.8% (-41.2% relative). Non-causal pilot observation.',
    baselineRepeatPct: 26.9,
    postRepeatPct: 15.8,
    baselineReopenPct: 22.1,
    postReopenPct: 11.4,
    baselineResolutionDays: 18.2,
    postResolutionDays: 10.6,
  },
  {
    id: 'pi-03',
    interventionCode: 'INT-ENG-2026-03',
    clusterId: 'rc-eng-03',
    alertId: 'alrt-01',
    department: 'Energy (MPMKVVCL DISCOM)',
    district: 'Raisen',
    responsibleOfficer: 'Superintending Engineer (O&M Raisen)',
    title: '11kV Feeder Load-Balancing & 63kVA DTR Pre-Staging',
    proposedAction: 'Audit evening irrigation pump load and pre-stage 2 spare 63kVA transformers at Bareli sub-store.',
    approvalStatus: 'pending_approval',
    startDate: '2026-12-01',
    dueDate: '2026-12-15',
    milestones: [
      { id: 'm1', title: 'Department Admin approval of store allocation', completed: false, dueDate: '2026-12-03' },
      { id: 'm2', title: 'Phase balancing across 6 feeder nodes', completed: false, dueDate: '2026-12-09' },
    ],
    expectedOutcome: 'Prevent recurring transformer burnouts and 19h reopen loops.',
    actualOutcome: 'Awaiting authorised Department Administrator approval.',
    baselineRepeatPct: 28.8,
    postRepeatPct: 28.8,
    baselineReopenPct: 25.4,
    postReopenPct: 25.4,
    baselineResolutionDays: 6.2,
    postResolutionDays: 6.2,
  },
  {
    id: 'pi-04',
    interventionCode: 'INT-FCS-2026-04',
    clusterId: 'rc-fcs-06',
    alertId: 'alrt-04',
    department: 'Food & Civil Supplies',
    district: 'Vidisha',
    responsibleOfficer: 'Junior Supply Officer — Ganj Basoda',
    title: 'FPS RD-Service Firmware Update & Nominee Fallback Audit',
    proposedAction: 'Patch RD-service SIMs across 11 FPS outlets and activate iris/nominee fallback for elderly beneficiaries.',
    approvalStatus: 'completed',
    startDate: '2026-11-16',
    dueDate: '2026-11-27',
    milestones: [
      { id: 'm1', title: 'Audit 11 FPS PoS firmware versions', completed: true, dueDate: '2026-11-20' },
      { id: 'm2', title: 'Deploy SIM/APN & nominee fallback training', completed: true, dueDate: '2026-11-27' },
    ],
    expectedOutcome: 'Eliminate morning peak biometric denials.',
    actualOutcome: 'Completed across 11 outlets; December cycle under observation.',
    baselineRepeatPct: 19.4,
    postRepeatPct: 10.1,
    baselineReopenPct: 16.0,
    postReopenPct: 8.2,
    baselineResolutionDays: 7.5,
    postResolutionDays: 3.9,
  },
];

const MODELS_SEED: AiModelRecord[] = [
  {
    id: 'mdl-nlp-classifier',
    modelName: 'JanSetu-Bilingual-Classifier (gemini-4-hydrogen)',
    version: '2.4.0-pilot',
    checksum: 'sha256:9f84b2c1e77d0a3418f',
    intendedUse: 'Advisory Hindi/English/Hinglish grievance taxonomy mapping & root-cause synthesis on de-identified text.',
    limitations: 'Trained/prompted on synthetic pilot categories; must never trigger punitive action or operate on unredacted PII.',
    evaluationMetrics: { evalF1: 0.91, latencyMs: 740, piiLeakageIncidents: 0 },
    approvalStatus: 'approved',
    externalProcessingEnabled: false,
    lastRunAt: '2026-11-30 07:20 UTC',
  },
  {
    id: 'mdl-fast-triage',
    modelName: 'JanSetu-Fast-Advisor (gemini-3.1-flash-lite)',
    version: '1.8.2-pilot',
    checksum: 'sha256:3c71a904f22e8bc19a2',
    intendedUse: 'Low-latency officer Q&A and rapid cluster summarization.',
    limitations: 'Lower reasoning depth for multi-factor root cause synthesis; use Deep Thinking mode for complex reviews.',
    evaluationMetrics: { evalF1: 0.87, latencyMs: 390, piiLeakageIncidents: 0 },
    approvalStatus: 'approved',
    externalProcessingEnabled: false,
    lastRunAt: '2026-11-30 07:10 UTC',
  },
  {
    id: 'mdl-stt-intake',
    modelName: 'JanSetu-Consented-STT (gemini-3.5-transcribe)',
    version: '1.2.0-pilot',
    checksum: 'sha256:6b2e5519d80c4ef20c1',
    intendedUse: 'Explicitly consented citizen voice transcription with immediate server-side PII redaction and zero audio storage.',
    limitations: 'Background noise in rural call centres may lower Devanagari proper-noun fidelity; officer verification mandatory.',
    evaluationMetrics: { latencyMs: 1120, piiLeakageIncidents: 0 },
    approvalStatus: 'approved',
    externalProcessingEnabled: false,
    lastRunAt: '2026-11-29 16:40 UTC',
  },
];

const EXPORTS_SEED: ExportJobRecord[] = [
  {
    id: 'exp-2026-1129-01',
    reportType: 'District-wise Preventive Intelligence Summary',
    format: 'CSV',
    filtersSummary: 'All 5 Pilot Districts · Last 30 Days · Illustrative Demo Dataset',
    requestedBy: 'Dr. R. K. Verma (State Administrator)',
    status: 'ready',
    expiresAt: '2026-12-07 23:59 UTC',
    createdAt: '2026-11-29 15:20 UTC',
  },
  {
    id: 'exp-2026-1128-02',
    reportType: 'Audit & PII Redaction Compliance Ledger',
    format: 'CSV',
    filtersSummary: 'All Event Types · Audit Trail Export',
    requestedBy: 'N. Chatterjee (Auditor)',
    status: 'ready',
    expiresAt: '2026-12-06 23:59 UTC',
    createdAt: '2026-11-28 10:45 UTC',
  },
];

let governanceSeeded = false;

export async function ensureGovernanceSeeded(): Promise<void> {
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
        .values([
          {
            key: 'privacy_and_retention',
            value: {
              kAnonymityThreshold: 5,
              retentionDays: 180,
              exportExpiryDays: 7,
              enforceMandatoryPiiMasking: true,
              externalAiProcessingOptIn: false,
            },
            updatedBy: 'Platform Super Admin',
          },
          {
            key: 'demo_mode',
            value: {
              illustrativeDemoBanner: true,
              pilotDistrictCount: 5,
              shadowModeActive: true,
            },
            updatedBy: 'Platform Super Admin',
          },
        ])
        .onConflictDoNothing();
    }

    governanceSeeded = true;
  } catch (err) {
    console.error('Governance seed error:', err);
    throw new Error('Failed to initialize governance tables.', { cause: err });
  }
}

export async function getPermissionsForRole(roleCode: RoleCode): Promise<PermissionCode[]> {
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(rbacRoles)
    .where(eq(rbacRoles.code, roleCode))
    .limit(1);
  return rows[0]?.permissions ?? ['read_dashboards', 'read_aggregates'];
}

export async function listRolesFromDb(): Promise<RoleDefinition[]> {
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
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(ingestionBatches)
    .orderBy(desc(ingestionBatches.createdAt));
  return rows.map((b) => ({
    id: b.id,
    fileName: b.fileName,
    format: b.format,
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

export async function createIngestionBatchInDb(
  batch: Omit<IngestionBatchRecord, 'createdAt'>,
  actorUid?: string
) {
  await ensureGovernanceSeeded();
  await db.insert(ingestionBatches).values(batch);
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
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(preventiveInterventions)
    .orderBy(preventiveInterventions.interventionCode);
  return rows.map((i) => ({
    id: i.id,
    interventionCode: i.interventionCode,
    clusterId: i.clusterId,
    alertId: i.alertId,
    department: i.department,
    district: i.district,
    responsibleOfficer: i.responsibleOfficer,
    title: i.title,
    proposedAction: i.proposedAction,
    approvalStatus: i.approvalStatus,
    startDate: i.startDate,
    dueDate: i.dueDate,
    milestones: i.milestones,
    expectedOutcome: i.expectedOutcome,
    actualOutcome: i.actualOutcome,
    baselineRepeatPct: i.baselineRepeatPct,
    postRepeatPct: i.postRepeatPct,
    baselineReopenPct: i.baselineReopenPct,
    postReopenPct: i.postReopenPct,
    baselineResolutionDays: i.baselineResolutionDays,
    postResolutionDays: i.postResolutionDays,
  }));
}

export async function transitionInterventionInDb(params: {
  id: string;
  approvalStatus?: InterventionLifecycleStatus;
  milestones?: InterventionMilestone[];
  actualOutcome?: string;
  actorRole: string;
  actorUid?: string;
}) {
  await ensureGovernanceSeeded();
  const rows = await db
    .select()
    .from(preventiveInterventions)
    .where(eq(preventiveInterventions.id, params.id))
    .limit(1);
  const current = rows[0];
  if (!current) return null;

  await db
    .update(preventiveInterventions)
    .set({
      ...(params.approvalStatus ? { approvalStatus: params.approvalStatus } : {}),
      ...(params.milestones ? { milestones: params.milestones } : {}),
      ...(params.actualOutcome ? { actualOutcome: params.actualOutcome } : {}),
      updatedAt: new Date(),
    })
    .where(eq(preventiveInterventions.id, params.id));

  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'INTERVENTION_STATUS',
    targetId: current.interventionCode,
    summary: `Updated intervention ${current.interventionCode} (${params.approvalStatus ?? 'milestones updated'}).`,
    guardrailCheck: 'Human officer approval verified; observational outcome separated from causal claim.',
  });

  return listInterventionsFromDb();
}

export async function listModelsFromDb(): Promise<AiModelRecord[]> {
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
  await ensureGovernanceSeeded();
  return db.select().from(systemSettings);
}

export async function updateSystemSettingInDb(params: {
  key: string;
  value: Record<string, unknown>;
  updatedBy: string;
  actorUid?: string;
}) {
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
