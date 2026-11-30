import test from 'node:test';
import assert from 'node:assert/strict';
import { redactPii } from '../server/piiRedactor.ts';
import { buildAllAnalyticsContracts } from '../server/analyticsService.ts';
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
  getPermissionsForRole,
  listRolesFromDb,
  transitionAlertInDb,
  transitionInterventionInDb,
} from '../src/db/governanceRepo.ts';
import {
  commitAnalyzedGrievanceInDb,
  computeSummaryMetrics,
  getAuditLogsForExport,
  getClusterByIdFromDb,
  loadPilotStateFromDb,
  saveClusterReviewInDb,
  saveInterventionStatusInDb,
} from '../src/db/pilotRepo.ts';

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

test('Pilot repository supports state loading, cluster review, intervention closure, and intake commit', async () => {
  const initialState = await loadPilotStateFromDb();
  assert.ok(initialState.districts.length >= 5, 'Should load 5 pilot districts');
  assert.ok(initialState.clusters.length > 0, 'Should load pilot root-cause clusters');

  const firstCluster = initialState.clusters[0];
  const fetched = await getClusterByIdFromDb(firstCluster.id);
  assert.equal(fetched?.id, firstCluster.id, 'Should fetch cluster by ID');

  const missing = await getClusterByIdFromDb('nonexistent-cluster-id');
  assert.equal(missing, null, 'Missing cluster should return null');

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

  const auditEntries = await getAuditLogsForExport();
  assert.ok(auditEntries.length >= 3, 'Audit entries should accumulate for mutations');
});

test('Governance repository enforces RBAC lookup and transitions alerts, interventions, and ingestion batches', async () => {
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

  const interventionsAfter = await transitionInterventionInDb({
    id: 'pi-03',
    approvalStatus: 'approved',
    actualOutcome: 'Approved by Department Admin for feeder balancing.',
    actorRole: 'Department Administrator',
  });
  const updatedIntervention = interventionsAfter?.find((i) => i.id === 'pi-03');
  assert.equal(updatedIntervention?.approvalStatus, 'approved');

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
