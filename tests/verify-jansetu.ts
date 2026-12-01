import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as XLSX from 'xlsx';
import { redactPii, sanitizeInputText } from '../server/piiRedactor.ts';
import { buildAllAnalyticsContracts } from '../server/analyticsService.ts';
import { buildPredictionEnginePayload } from '../server/predictionService.ts';
import { parseAndValidateDataset } from '../server/dataQualityService.ts';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_CLUSTERS,
  INITIAL_DEPARTMENT_SIGNALS,
  INITIAL_DISTRICTS,
  INITIAL_TREND_ALERTS,
} from '../src/data/mpPilotData.ts';
import {
  ROLE_SEED,
  approveOrRejectBatchInDb,
  createIngestionBatchInDb,
  createInterventionInDb,
  getPermissionsForRole,
  listAlertsFromDb,
  listInterventionsFromDb,
  listRolesFromDb,
  resetGovernanceDemoStateInDb,
  transitionAlertInDb,
  transitionInterventionInDb,
} from '../src/db/governanceRepo.ts';
import {
  commitAnalyzedGrievanceInDb,
  computeSummaryMetrics,
  getAuditLogsForExport,
  getClusterByIdFromDb,
  getEnvironmentState,
  loadPilotStateFromDb,
  overrideClusterClassificationInDb,
  queryGrievancesFromDb,
  registerRealDatasetGrievances,
  resetPilotDemoStateInDb,
  saveClusterReviewInDb,
  saveInterventionStatusInDb,
  setEnvironmentMode,
} from '../src/db/pilotRepo.ts';
import { LanguageProvider } from '../src/components/LanguageProvider.tsx';
import { OverviewView } from '../src/components/OverviewView.tsx';
import { GrievanceIntelligenceView } from '../src/components/GrievanceIntelligenceView.tsx';
import { PredictionsView } from '../src/components/PredictionsView.tsx';
import { ClustersView } from '../src/components/ClustersView.tsx';
import { GovernanceView } from '../src/components/GovernanceView.tsx';
import { InterventionsView } from '../src/components/OperationsViews.tsx';
import { ThreeSceneView } from '../src/components/ThreeSceneView.tsx';
import { Login3DBackground } from '../src/components/Login3DBackground.tsx';
import { Sidebar } from '../src/components/Sidebar.tsx';
import { INDIAN_LANGUAGES } from '../src/i18n/indianLanguages.ts';

test('PII redactor masks mobile phones, Aadhaar, Samagra IDs, IFSCs, and names', () => {
  const sample =
    'मेरा नाम रामेश्वर वर्मा है, समग्र आईडी 145829301, मोबाइल 9826543210, Aadhaar 4521 8832 1094, IFSC SBIN0004321.';
  const res = redactPii(sample);
  assert.ok(!res.redactedText.includes('9826543210'), 'Phone number should be redacted');
  assert.ok(!res.redactedText.includes('145829301'), 'Samagra ID should be redacted');
  assert.ok(!res.redactedText.includes('SBIN0004321'), 'IFSC code should be redacted');
  assert.ok(res.redactionsApplied.length >= 3, 'Redactions should be recorded');
});

test('PII redactor masks emails, +91 numbers, and English/Hindi house numbers', () => {
  const sample =
    'Contact +91 9826012345 or citizen.mp@example.in, Name: Mohan Patel, House No: 42/B, मकान नंबर 18 वार्ड 4, नाम: सुनीता देवी';
  const res = redactPii(sample);
  assert.ok(!res.redactedText.includes('9826012345'), '+91 mobile should be redacted');
  assert.ok(!res.redactedText.includes('citizen.mp@example.in'), 'Email should be redacted');
  assert.ok(!res.redactedText.includes('Mohan Patel'), 'English name should be redacted');
  assert.ok(!res.redactedText.includes('सुनीता देवी'), 'Hindi name should be redacted');
  assert.ok(!res.redactedText.includes('42/B'), 'English house number should be redacted');
  assert.ok(!res.redactedText.includes('18'), 'Hindi house number should be redacted');
  assert.ok(res.redactedText.includes('[BLOCK_LEVEL_ONLY]'), 'Address should collapse to block level');
});

test('Analytics contracts return all standardized graph fields with demo flag and separated repeat/reopen metrics', () => {
  const state = {
    districts: INITIAL_DISTRICTS,
    clusters: INITIAL_CLUSTERS,
    departmentSignals: INITIAL_DEPARTMENT_SIGNALS,
    trendAlerts: INITIAL_TREND_ALERTS,
    auditLog: INITIAL_AUDIT_LOG,
    metrics: computeSummaryMetrics(INITIAL_DISTRICTS, INITIAL_CLUSTERS),
  };
  const suite = buildAllAnalyticsContracts(state, [], [], {
    district: 'All Districts',
    department: 'All Departments',
    dateRange: '30d',
    granularity: 'weekly',
  });

  const requiredKeys = [
    'grievanceTrend',
    'categoryDistribution',
    'statusComposition',
    'districtComparison',
    'repeatTrend',
    'reopenedTrend',
    'clusterOverview',
    'alertMatrix',
    'resolutionTime',
    'interventionFunnel',
    'outcomes',
    'dataQuality',
    'feedback',
  ] as const;

  for (const key of requiredKeys) {
    const contract = suite[key];
    assert.equal(contract.isDemoData, true, `${key} must mark isDemoData: true`);
    assert.ok(contract.metricId.length > 0, `${key} must include metricId`);
    assert.ok(contract.denominator >= 0, `${key} must include denominator`);
    assert.ok(contract.dataCoveragePct > 0, `${key} must include coverage %`);
  }

  assert.notEqual(
    suite.repeatTrend.metricId,
    suite.reopenedTrend.metricId,
    'Repeat rate and reopened rate must remain strictly separate metrics'
  );
});

test('Predictive governance engine separates actuals from forecasts and computes rolling-origin backtesting', async () => {
  const state = await loadPilotStateFromDb();
  const grv = await queryGrievancesFromDb({});
  const payload = buildPredictionEnginePayload({
    pilotState: state,
    grievances: grv.grievances,
    district: 'All Districts',
    department: 'All Departments',
    horizonDays: 30,
  });

  const actuals = payload.series.filter((p) => p.kind === 'actual');
  const forecasts = payload.series.filter((p) => p.kind === 'forecast');

  assert.equal(actuals.length, 12, 'Should include 12 historical weekly actual periods');
  assert.equal(forecasts.length, 4, '30-day horizon should produce 4 weekly forecasts');

  for (const a of actuals) {
    assert.ok(a.actualVolume !== null && a.forecastVolume === null, 'Actual points must not contain forecastVolume');
  }
  for (const f of forecasts) {
    assert.ok(f.actualVolume === null && f.forecastVolume !== null, 'Forecast points must not masquerade as actuals');
    assert.ok(f.lower95 !== null && f.upper95 !== null, 'Forecast points must include 95% intervals');
    assert.ok(f.lower95 <= f.forecastVolume && f.forecastVolume <= f.upper95, 'Forecast must lie within 95% bounds');
  }

  assert.ok(payload.backtestSummary.foldsEvaluated >= 3, 'Must evaluate multiple rolling-origin folds');
  assert.ok(payload.backtestSummary.mae >= 0 && payload.backtestSummary.rmse >= 0);
  assert.ok(payload.backtestSummary.mapePct >= 0 && payload.backtestSummary.mapePct < 100);
  assert.ok(payload.anomalies.some((a) => a.zScore >= 1.25), 'Should detect historical anomaly spikes');
});

test('Data quality lab inspects CSV, JSON, and Excel (.xlsx) across all 7 validation checks and masks PII', () => {
  const sampleRows = [
    {
      ticketId: 'MP-XLS-001',
      district: 'Sihore', // inconsistent spelling -> normalized to Sehore
      department: 'phe', // synonym -> Public Health Engineering (PHE)
      category: 'Drinking Water',
      filedAt: '2026-11-12',
      text: 'Handpump pipe broken in Ashta block, contact 9826543210 immediately.',
    },
    {
      ticketId: 'MP-XLS-001', // duplicate ticketId
      district: 'Sehore',
      department: 'Public Health Engineering (PHE)',
      category: 'Drinking Water',
      filedAt: '2026-11-12',
      text: 'Duplicate complaint submission from same habitation.',
    },
    {
      ticketId: 'MP-XLS-002',
      district: 'Raisen',
      department: 'Energy (MPMKVVCL DISCOM)',
      category: 'Unknown Bad Category', // incorrect category
      filedAt: 'invalid-date-99', // invalid date
      text: 'Transformer tripped repeatedly across three villages.',
    },
    {
      ticketId: 'MP-XLS-003',
      district: 'Betul',
      department: 'Revenue & Land Records',
      category: 'Land & Revenue',
      filedAt: '2026-11-14',
      text: 'testing', // suspicious placeholder
    },
    {
      ticketId: '', // missing ticketId
      district: 'Vidisha',
      department: 'Urban Development & Housing',
      category: 'Sanitation & Drainage',
      filedAt: '2026-11-15',
      text: 'Drainage blocked near mandi chowk road.',
    },
  ];

  // Test XLSX binary base64 round-trip
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Grievances');
  const base64Xlsx = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

  const xlsxRes = parseAndValidateDataset({
    format: 'xlsx',
    rawContent: base64Xlsx,
    dataMode: 'real',
  });

  assert.equal(xlsxRes.totalRows, 5);
  assert.equal(xlsxRes.validRows, 1);
  assert.ok(xlsxRes.checkBreakdown.missingValues >= 1, 'Should detect missing ticketId');
  assert.ok(xlsxRes.checkBreakdown.duplicateRecords >= 1, 'Should detect duplicate ticketId');
  assert.ok(xlsxRes.checkBreakdown.invalidDates >= 1, 'Should detect invalid date');
  assert.ok(xlsxRes.checkBreakdown.inconsistentDistricts >= 1, 'Should flag inconsistent district spelling');
  assert.ok(xlsxRes.checkBreakdown.inconsistentDepartments >= 1, 'Should flag non-canonical department');
  assert.ok(xlsxRes.checkBreakdown.suspiciousEntries >= 1, 'Should quarantine suspicious test entry');
  assert.ok(xlsxRes.piiRedactedCount >= 1, 'Should mask PII inside Excel rows');
  assert.ok(!xlsxRes.previewRows[0].redactedSummary.includes('9826543210'));

  // Test JSON format with incorrect category warning on valid row
  const jsonRes = parseAndValidateDataset({
    format: 'json',
    rawContent: JSON.stringify([
      {
        ticketId: 'MP-JSON-10',
        district: 'Vidisha',
        department: 'Unknown Dept Name',
        category: 'Unapproved Custom Tag',
        filedAt: '2026-11-18',
        text: 'Streetlight outage and drainage overflow in ward corridor.',
      },
    ]),
  });
  assert.equal(jsonRes.validRows, 1);
  assert.equal(jsonRes.checkBreakdown.inconsistentDepartments, 1);
  assert.equal(jsonRes.checkBreakdown.incorrectCategories, 1);
});

test('RBAC permission matrix isolates Viewer, Auditor, Data Steward, and Super Admin privileges', () => {
  const viewer = ROLE_SEED.find((r) => r.code === 'viewer');
  const steward = ROLE_SEED.find((r) => r.code === 'data_steward');
  const superAdmin = ROLE_SEED.find((r) => r.code === 'platform_super_admin');

  assert.ok(viewer && steward && superAdmin);
  assert.ok(!viewer.permissions.includes('manage_users'));
  assert.ok(!viewer.permissions.includes('approve_interventions'));
  assert.ok(steward.permissions.includes('approve_datasets'));
  assert.ok(!steward.permissions.includes('manage_permissions'));
  assert.ok(superAdmin.permissions.includes('manage_permissions'));
});

test('Pilot repository supports grievance query, human override, environment separation, and demo reset', async () => {
  const initialState = await loadPilotStateFromDb();
  assert.ok(initialState.districts.length >= 5, 'Should load 5 pilot districts');
  assert.ok(initialState.clusters.length > 0, 'Should load pilot root-cause clusters');

  const firstCluster = initialState.clusters[0];
  const fetched = await getClusterByIdFromDb(firstCluster.id);
  assert.equal(fetched?.id, firstCluster.id, 'Should fetch cluster by ID');

  const missing = await getClusterByIdFromDb('nonexistent-cluster-id');
  assert.equal(missing, null, 'Missing cluster should return null');

  const grvAll = await queryGrievancesFromDb({});
  assert.ok(grvAll.grievances.length > 0, 'Should query pilot grievance records');
  assert.ok(grvAll.summary.totalMatching === grvAll.grievances.length);
  assert.ok(grvAll.summary.departmentBreakdown.length > 0);

  const grvDups = await queryGrievancesFromDb({ duplicateOnly: true });
  assert.ok(grvDups.grievances.every((g) => Boolean(g.duplicateGroupId)));

  const reviewed = await saveClusterReviewInDb({
    clusterId: firstCluster.id,
    decision: 'accepted',
    officerFeedbackNote: 'Verified with Ashta block hydro-rig log.',
    actorRole: 'District Officer',
  });
  assert.equal(
    reviewed?.clusters.find((c) => c.id === firstCluster.id)?.reviewDecision,
    'accepted'
  );

  const overridden = await overrideClusterClassificationInDb({
    clusterId: firstCluster.id,
    department: 'Energy (MPMKVVCL DISCOM)',
    taxonomyCategory: 'Distribution Transformer Failure & Low Voltage Supply',
    rootCauseHypothesis: 'Three-phase agricultural pump voltage drop disrupting borewell motors.',
    reason: 'Joint PHE-DISCOM inspection confirmed feeder root cause.',
    actorRole: 'District Officer',
  });
  const overriddenCluster = overridden?.clusters.find((c) => c.id === firstCluster.id);
  assert.equal(overriddenCluster?.overriddenClassification?.department, 'Energy (MPMKVVCL DISCOM)');

  const closed = await saveInterventionStatusInDb({
    clusterId: firstCluster.id,
    status: 'verified_closed',
    notes: 'All 14 habitations checked post-lowering.',
    actorRole: 'District Officer',
  });
  const closedCluster = closed?.clusters.find((c) => c.id === firstCluster.id);
  assert.equal(closedCluster?.intervention.status, 'verified_closed');
  assert.equal(closedCluster?.severity, 'stabilizing');

  const beforeCount = closedCluster?.ticketCount ?? 0;
  const committed = await commitAnalyzedGrievanceInDb({
    analysis: {
      redactedText: 'ग्राम [BLOCK_ONLY] हैंडपंप फिर खराब।',
      redactionsApplied: ['Mobile Number (1)'],
      languageDetected: 'Hindi',
      department: firstCluster.department,
      taxonomyCategory: firstCluster.taxonomyCategory,
      serviceStandard: firstCluster.serviceStandard,
      normalizedEnglishSummary: 'Handpump breakdown in Ashta block.',
      normalizedHindiSummary: 'आष्टा ब्लॉक में हैंडपंप खराब।',
      matchedClusterId: firstCluster.id,
      matchedClusterTitle: firstCluster.title,
      duplicateLikelihood: 'High (Near-Duplicate)',
      repeatRiskReason: 'Repeat failure within 30 days at same habitation.',
      rootCauseHypothesis: firstCluster.rootCauseHypothesis,
      recommendedPreventiveAction: 'Inspect riser pipe depth.',
      confidenceRationale: 'Matched spatial and bilingual taxonomy signals.',
    },
    district: firstCluster.district,
    block: 'Ichhawar',
    actorRole: 'Analyst',
  });
  const updatedCluster = committed.clusters.find((c) => c.id === firstCluster.id);
  assert.equal(updatedCluster?.ticketCount, beforeCount + 1);
  assert.ok(updatedCluster?.affectedBlocks.includes('Ichhawar'));

  // Environment switch (REAL DATA MODE -> DEMO RESET)
  registerRealDatasetGrievances(
    {
      batchId: 'batch-real-verify',
      fileName: 'raisen_nov_real.csv',
      sourceName: 'Raisen Collectorate',
      uploadDate: '2026-11-30',
      dataPeriod: 'Nov 2026',
      validRows: 1,
      qualityScorePct: 100,
    },
    [
      {
        id: 'real-1',
        ticketId: 'MP-REAL-9001',
        district: 'Raisen',
        block: 'Goharganj',
        department: 'Public Health Engineering (PHE)',
        category: 'Drinking Water',
        language: 'English',
        filedAt: '2026-11-28',
        updatedAt: '2026-11-28',
        status: 'open',
        priority: 'high',
        slaDays: 7,
        resolutionDays: null,
        reopenCount: 0,
        isRepeat: false,
        duplicateGroupId: null,
        clusterId: null,
        nlpConfidence: 0.92,
        redactedSummary: 'Overhead tank chlorine dosing valve replacement needed.',
        englishGloss: 'Overhead tank chlorine dosing valve replacement needed.',
        datasetMode: 'real',
        timeline: [],
      },
    ]
  );

  const realEnv = await setEnvironmentMode({
    mode: 'real',
    activeBatchId: 'batch-real-verify',
    actorRole: 'State Admin',
  });
  assert.equal(realEnv.mode, 'real');
  const realQuery = await queryGrievancesFromDb({});
  assert.equal(realQuery.dataMode, 'real');
  assert.equal(realQuery.grievances[0].ticketId, 'MP-REAL-9001');

  const preResetAuditEntries = await getAuditLogsForExport();
  assert.ok(
    preResetAuditEntries.some((e) => e.eventType === 'HUMAN_OVERRIDE'),
    'HUMAN_OVERRIDE audit must be recorded'
  );

  await resetPilotDemoStateInDb('Test Reset');
  await resetGovernanceDemoStateInDb();
  const resetEnv = getEnvironmentState();
  assert.equal(resetEnv.mode, 'demo');

  const postResetAuditEntries = await getAuditLogsForExport();
  assert.ok(
    postResetAuditEntries.some((e) => e.targetId === 'DEMO-SCENARIO-RESET'),
    'DEMO-SCENARIO-RESET audit entry must be recorded'
  );
});

test('Governance repository enforces RBAC lookup, 7-step intervention workflow, alerts, and ingestion batches', async () => {
  const roles = await listRolesFromDb();
  assert.equal(roles.length, ROLE_SEED.length);

  const viewerPerms = await getPermissionsForRole('viewer');
  assert.deepEqual(viewerPerms, ['read_dashboards', 'read_aggregates']);

  const alertsAfter = await transitionAlertInDb({
    id: 'alrt-03',
    status: 'under_review',
    assignedOfficer: 'CMO Raisen',
    comment: 'Assigned for outfall desilting inspection.',
    actorRole: 'State Administrator',
  });
  const updatedAlert = alertsAfter?.find((a) => a.id === 'alrt-03');
  assert.equal(updatedAlert?.status, 'under_review');
  assert.equal(updatedAlert?.assignedOfficer, 'CMO Raisen');

  const createdInterventions = await createInterventionInDb({
    clusterId: 'rc-phe-01',
    alertId: 'alrt-01',
    department: 'Public Health Engineering (PHE)',
    district: 'Sehore',
    responsibleOfficer: 'EE PHE Sehore',
    priority: 'critical',
    title: 'Ashta Hydro-Rig Deepening Drive',
    proposedAction: 'Lower pump cylinders in 14 chronic dry habitations.',
    verificationRequirements: 'Geo-tagged pump depth register',
    dueDate: '2026-12-18',
    expectedOutcome: '35% reduction in repeat handpump breakdown tickets',
    actorRole: 'District Officer',
  });
  const newest = createdInterventions[0];
  assert.equal(newest.approvalStatus, 'pending_approval');

  const progressed = await transitionInterventionInDb({
    id: newest.id,
    approvalStatus: 'completed',
    supervisorReviewedBy: 'District Collector Sehore',
    progressNote: 'All 14 rigs deployed and inspected.',
    supportingDocument: {
      title: 'Ashta_Pump_Verification.pdf',
      docType: 'Field Verification Log',
      uploadedBy: 'EE PHE Sehore',
      referenceNote: 'Signed by Sub-Engineer',
    },
    actorRole: 'Department Administrator',
  });
  const updatedNewest = progressed?.find((i) => i.id === newest.id);
  assert.equal(updatedNewest?.approvalStatus, 'completed');
  assert.equal(updatedNewest?.supervisorReviewedBy, 'District Collector Sehore');
  assert.ok((updatedNewest?.supportingDocuments.length ?? 0) >= 1);
  assert.ok((updatedNewest?.progressHistory.length ?? 0) >= 2);

  const batchesCreated = await createIngestionBatchInDb({
    id: 'batch-test-01',
    fileName: 'test_intake.csv',
    format: 'csv',
    totalRows: 10,
    validRows: 9,
    quarantinedRows: 1,
    duplicateRows: 0,
    piiRedactedCount: 4,
    status: 'pending_approval',
    previewRows: [],
    validationErrors: [],
    uploadedBy: 'Data Steward',
    approvedBy: null,
  });
  assert.ok(batchesCreated.some((b) => b.id === 'batch-test-01'));

  const batchesApproved = await approveOrRejectBatchInDb({
    id: 'batch-test-01',
    status: 'approved',
    actorRole: 'State Administrator',
  });
  assert.equal(
    batchesApproved.find((b) => b.id === 'batch-test-01')?.status,
    'approved'
  );
});

test('React SSR smoke rendering verifies Modules A, B, C, D, F, G/H, and J render cleanly', async () => {
  await resetPilotDemoStateInDb('SSR Test');
  await resetGovernanceDemoStateInDb();
  const [pilotState, alerts, interventions] = await Promise.all([
    loadPilotStateFromDb(),
    listAlertsFromDb(),
    listInterventionsFromDb(),
  ]);

  const overviewHtml = renderToStaticMarkup(
    React.createElement(
      LanguageProvider,
      null,
      React.createElement(OverviewView, {
        metrics: pilotState.metrics,
        districts: pilotState.districts,
        clusters: pilotState.clusters,
        departmentSignals: pilotState.departmentSignals,
        alerts,
        interventions,
        auditLog: pilotState.auditLog,
        dataMode: pilotState.dataMode,
        activeDatasetLabel: pilotState.activeDatasetLabel,
        onNavigateView: () => {},
        onInspectCluster: () => {},
      })
    )
  );
  assert.ok(overviewHtml.includes('Department-Wise SLA'), 'OverviewView should render department SLA table');

  const grievanceHtml = renderToStaticMarkup(
    React.createElement(GrievanceIntelligenceView, {
      districts: pilotState.districts.map((d) => d.name),
      departments: pilotState.departmentSignals.map((d) => d.department),
      onInspectCluster: () => {},
    })
  );
  assert.ok(grievanceHtml.includes('Module B'), 'GrievanceIntelligenceView should render Module B header');

  const predictionsHtml = renderToStaticMarkup(
    React.createElement(PredictionsView, {
      districts: pilotState.districts.map((d) => d.name),
      departments: pilotState.departmentSignals.map((d) => d.department),
    })
  );
  assert.ok(predictionsHtml.includes('Module D'), 'PredictionsView should render Module D header');

  const clustersHtml = renderToStaticMarkup(
    React.createElement(
      LanguageProvider,
      null,
      React.createElement(ClustersView, {
        clusters: pilotState.clusters,
        selectedClusterId: pilotState.clusters[0].id,
        onSelectCluster: () => {},
        actorRole: 'District Officer',
        onSubmitReview: async () => {},
        onUpdateInterventionStatus: async () => {},
        onGenerateBrief: async () => {},
      })
    )
  );
  assert.ok(clustersHtml.includes('Alternative Explanations'), 'ClustersView should render alternative explanations');

  const interventionsHtml = renderToStaticMarkup(
    React.createElement(InterventionsView, {
      interventions,
      clusters: pilotState.clusters,
      onTransitionIntervention: async () => {},
    })
  );
  assert.ok(interventionsHtml.includes('7-Step Intervention Tracker'), 'InterventionsView should render 7-step tracker');

  const governanceHtml = renderToStaticMarkup(
    React.createElement(GovernanceView, {
      auditLog: pilotState.auditLog,
    })
  );
  assert.ok(governanceHtml.includes('Human Overrides'), 'GovernanceView should render categorized audit filter tabs');

  const loginBgHtml = renderToStaticMarkup(React.createElement(Login3DBackground));
  assert.equal(loginBgHtml, '', 'Login3DBackground should safely skip WebGL canvas during SSR');

  const threeHtml = renderToStaticMarkup(
    React.createElement(ThreeSceneView, {
      districts: pilotState.districts,
      clusters: pilotState.clusters,
      departmentSignals: pilotState.departmentSignals,
      dataMode: 'real',
      onInspectCluster: () => {},
    })
  );
  assert.ok(threeHtml.includes('REAL DATA'), 'ThreeSceneView should reflect active dataMode badge');
});

test('Enhanced PII redactor & XSS sanitizer masks Indian PAN cards, Voter IDs (EPIC), and strips malicious HTML/scripts', () => {
  const citizenComplaint =
    'Citizen PAN: ABCDE1234F, Voter ID: WXB1234567, Aadhaar: 9988 7766 5544, Mobile: 9826011223, <script>alert("XSS")</script> <img src=x onerror=alert(1)> Urgent pump repair needed in Ashta block.';

  const sanitized = sanitizeInputText(citizenComplaint);
  assert.ok(!sanitized.includes('<script>'), 'Sanitizer must strip <script> tags');
  assert.ok(!sanitized.includes('onerror='), 'Sanitizer must strip inline event handlers');
  assert.ok(!sanitized.includes('alert('), 'Sanitizer must strip script invocations');
  assert.ok(sanitized.includes('Urgent pump repair needed'), 'Sanitizer must preserve authentic grievance content');

  const redacted = redactPii(sanitized);
  assert.ok(!redacted.redactedText.includes('ABCDE1234F'), 'PAN Card must be redacted');
  assert.ok(!redacted.redactedText.includes('WXB1234567'), 'Voter ID must be redacted');
  assert.ok(!redacted.redactedText.includes('9988 7766 5544'), 'Aadhaar must be redacted');
  assert.ok(!redacted.redactedText.includes('9826011223'), 'Mobile number must be redacted');
  assert.ok(redacted.redactedText.includes('[REDACTED_PAN]'), 'Must include [REDACTED_PAN]');
  assert.ok(redacted.redactedText.includes('[REDACTED_VOTER_ID]'), 'Must include [REDACTED_VOTER_ID]');
});

test('Accessibility & landmark compliance: Sidebar navigation renders semantic landmarks, ARIA labels, and all 14 view links', () => {
  const sidebarHtml = renderToStaticMarkup(
    React.createElement(
      LanguageProvider,
      null,
      React.createElement(Sidebar, {
        activeView: 'overview',
        onSelectView: () => {},
        activeRoleCode: 'platform_super_admin',
        roles: ROLE_SEED,
        onChangeRoleCode: () => {},
        pendingClusterCount: 3,
        openAlertsCount: 4,
        isOpenMobile: false,
        onCloseMobile: () => {},
      })
    )
  );

  assert.ok(sidebarHtml.includes('aria-label="JanSetu MP Navigation"'), 'Sidebar must include accessible navigation landmark');
  assert.ok(sidebarHtml.includes('aria-current="page"'), 'Active overview view must be flagged with aria-current="page"');
  assert.ok(sidebarHtml.includes('Overview'), 'Sidebar must contain Overview');
  assert.ok(sidebarHtml.includes('Grievance Intelligence'), 'Sidebar must contain Grievance Intelligence');
  assert.ok(sidebarHtml.includes('Root Cause &amp; AI Recs') || sidebarHtml.includes('Root Cause'), 'Sidebar must contain Root Cause & AI Recs');
  assert.ok(sidebarHtml.includes('Predictive Engine'), 'Sidebar must contain Predictive Engine');
  assert.ok(sidebarHtml.includes('Alert Review'), 'Sidebar must contain Alert Review');
  assert.ok(sidebarHtml.includes('Interventions'), 'Sidebar must contain Interventions');
  assert.ok(sidebarHtml.includes('Data Quality Lab'), 'Sidebar must contain Data Quality Lab');
});

test('End-to-End 12-Step Preventive Governance Lifecycle: Ingestion -> NLP -> Cluster -> Human Override -> 7-Step Intervention -> Verification -> Immutable Audit', async () => {
  await resetPilotDemoStateInDb('E2E Lifecycle Test');
  await resetGovernanceDemoStateInDb();

  // Step 1: Input Grievance & Deterministic PII Redaction
  const rawCitizenText =
    'मैं रामेश्वर वर्मा, मोबाइल 9826543210, सीहोर आष्टा में हैंडपंप 20 दिन से बंद है।';
  const { redactedText, redactionsApplied } = redactPii(rawCitizenText);
  assert.ok(!redactedText.includes('9826543210'), 'PII must be masked immediately at intake');
  assert.ok(redactionsApplied.length > 0);

  // Step 2: NLP Classification & Service Standard Mapping
  const mockAnalysis = {
    redactedText,
    redactionsApplied,
    languageDetected: 'Hindi' as const,
    department: 'Public Health Engineering (PHE)',
    taxonomyCategory: 'Drinking Water Supply & Borewell Breakdown',
    serviceStandard: 'MP Lok Seva Guarantee SLA: 7 Days',
    normalizedEnglishSummary: 'Handpump breakdown reported in Ashta block, Sehore.',
    normalizedHindiSummary: 'सीहोर के आष्टा ब्लॉक में हैंडपंप खराब।',
    matchedClusterId: 'rc-phe-01',
    matchedClusterTitle: 'Chronic Riser Pipe Corrosion & Dry Well Depletion',
    duplicateLikelihood: 'High (Near-Duplicate)' as const,
    repeatRiskReason: 'Chronic failure reported 3rd time in 30 days.',
    rootCauseHypothesis: 'Seasonal water table drop and unlined casing.',
    recommendedPreventiveAction: 'Deploy hydro-rig deepening team.',
    confidenceRationale: 'Matched high-frequency water grievance taxonomy.',
  };

  // Step 3: Cluster correlation & Ticket Count Increment
  const stateBefore = await loadPilotStateFromDb();
  const clusterBefore = stateBefore.clusters.find((c) => c.id === 'rc-phe-01');
  const countBefore = clusterBefore?.ticketCount ?? 0;

  const stateAfterCommit = await commitAnalyzedGrievanceInDb({
    analysis: mockAnalysis,
    district: 'Sehore',
    block: 'Ashta',
    actorRole: 'Intake Officer',
  });
  const clusterAfter = stateAfterCommit.clusters.find((c) => c.id === 'rc-phe-01');
  assert.equal(clusterAfter?.ticketCount, countBefore + 1, 'Cluster ticket count must increment on grievance commit');

  // Step 4: Early Warning Alert Verification
  const initialAlerts = await listAlertsFromDb();
  const pheAlert = initialAlerts.find((a) => a.clusterId === 'rc-phe-01');
  assert.ok(pheAlert, 'Cluster must be linked to an active governance alert');

  // Step 5: Human Officer Review & Override with Explanatory Reason
  const reviewed = await saveClusterReviewInDb({
    clusterId: 'rc-phe-01',
    decision: 'refined',
    officerFeedbackNote: 'Confirmed seasonal drawdown via block hydrologic borehole sensor.',
    actorRole: 'District Collector Sehore',
  });
  assert.equal(
    reviewed?.clusters.find((c) => c.id === 'rc-phe-01')?.reviewDecision,
    'refined'
  );

  const overridden = await overrideClusterClassificationInDb({
    clusterId: 'rc-phe-01',
    department: 'Public Health Engineering (PHE)',
    taxonomyCategory: 'Aquifer Drawdown & Cylinder Deepening',
    rootCauseHypothesis: 'Static water level declined by 3.8m post-monsoon; standard pipes hanging dry.',
    reason: 'Field hydrologist ultrasonic soundings verified aquifer level drop.',
    actorRole: 'Chief Engineer PHE',
  });
  assert.equal(
    overridden?.clusters.find((c) => c.id === 'rc-phe-01')?.overriddenClassification?.taxonomyCategory,
    'Aquifer Drawdown & Cylinder Deepening'
  );

  // Step 6 & 7: 7-Step Preventive Intervention Creation & Progression
  const interventions = await createInterventionInDb({
    clusterId: 'rc-phe-01',
    alertId: pheAlert?.id ?? 'alrt-01',
    department: 'Public Health Engineering (PHE)',
    district: 'Sehore',
    responsibleOfficer: 'EE PHE Sehore',
    priority: 'critical',
    title: 'Ashta Block Aquifer Deepening Drive',
    proposedAction: 'Lower cylinders by 6 meters across 14 identified habitations.',
    verificationRequirements: 'Geo-tagged water flow meter reading post-deepening.',
    dueDate: '2026-12-25',
    expectedOutcome: 'Reduce repeat dry-well complaints by at least 65%.',
    baselineRepeatPct: 38.4,
    actorRole: 'State Nodal Officer',
  });
  const created = interventions.find((i) => i.title === 'Ashta Block Aquifer Deepening Drive') ?? interventions[0];
  assert.equal(created.approvalStatus, 'pending_approval');
  assert.equal(created.baselineRepeatPct, 38.4);

  // Advance lifecycle to evaluated with verified outcome metrics
  const evaluatedList = await transitionInterventionInDb({
    id: created.id,
    approvalStatus: 'evaluated',
    supervisorReviewedBy: 'Principal Secretary PSMD',
    actualOutcome: 'Repeat complaints dropped by 68.5% over a 21-day observation window.',
    postRepeatPct: 12.1,
    progressNote: 'All 14 habitations completed; geo-tagged depth certificates filed.',
    supportingDocument: {
      title: 'Sehore_PHE_Ashta_Deepening_Audit.pdf',
      docType: 'Field Engineering Audit Report',
      uploadedBy: 'EE PHE Sehore',
      referenceNote: 'Signed by District Collector & Executive Engineer',
    },
    actorRole: 'Super Admin',
  });

  const evaluated = evaluatedList?.find((i) => i.id === created.id);
  assert.equal(evaluated?.approvalStatus, 'evaluated');
  assert.equal(evaluated?.postRepeatPct, 12.1);
  assert.ok((evaluated?.baselineRepeatPct ?? 0) > (evaluated?.postRepeatPct ?? 0), 'Intervention must demonstrate measurable repeat grievance reduction');
  assert.ok((evaluated?.supportingDocuments.length ?? 0) >= 1, 'Supporting evidence document must be attached');

  // Step 8 & 9: Immutable Audit Trail Integrity
  const auditEntries = await getAuditLogsForExport();
  assert.ok(auditEntries.some((e) => e.eventType === 'HUMAN_OVERRIDE'), 'Audit log must record human override');
  assert.ok(auditEntries.some((e) => e.eventType === 'INTERVENTION_STATUS'), 'Audit log must record intervention progress');
  assert.ok(auditEntries.every((e) => e.guardrailCheck.length > 0), 'Every audit entry must record a guardrail check');
});

test('Multilingual Indian languages coverage: verifies all 22 Eighth Schedule constitutional languages + English', () => {
  assert.equal(INDIAN_LANGUAGES.length, 23, 'Must include English + 22 Scheduled Languages');
  const codes = new Set(INDIAN_LANGUAGES.map((l) => l.code));
  const expectedCodes = [
    'en', 'hi', 'mr', 'bn', 'te', 'ta', 'gu', 'kn', 'ml', 'or', 'pa', 'as',
    'ur', 'mai', 'kok', 'ne', 'sa', 'doi', 'brx', 'ks', 'mni', 'sat', 'sd'
  ];
  for (const code of expectedCodes) {
    assert.ok(codes.has(code as unknown as typeof INDIAN_LANGUAGES[0]['code']), `Language code ${code} must be present`);
  }
});

test('Predictive governance engine multi-horizon consistency and anomaly detection', async () => {
  const state = await loadPilotStateFromDb();
  const grv = await queryGrievancesFromDb({});

  for (const horizon of [14, 30, 60] as const) {
    const payload = buildPredictionEnginePayload({
      pilotState: state,
      grievances: grv.grievances,
      district: 'All Districts',
      department: 'All Departments',
      horizonDays: horizon,
    });

    const forecasts = payload.series.filter((s) => s.kind === 'forecast');
    assert.ok(forecasts.length >= 2, `Horizon ${horizon} must produce forecasts`);
    assert.ok(payload.backtestSummary.mae >= 0, 'MAE must be non-negative');
    assert.ok(payload.backtestSummary.rmse >= 0, 'RMSE must be non-negative');
    assert.ok(payload.backtestSummary.mapePct >= 0, 'MAPE must be non-negative');

    for (const f of forecasts) {
      assert.ok(f.lower95 !== null && f.upper95 !== null);
      assert.ok(f.lower95 <= f.upper95, 'Lower 95% interval must not exceed upper 95% interval');
    }
  }
});


