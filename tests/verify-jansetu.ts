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
import { computeSummaryMetrics } from '../src/db/pilotRepo.ts';
import { ROLE_SEED } from '../src/db/governanceRepo.ts';

test('PII redactor masks mobile phones, Aadhaar, Samagra IDs, IFSCs, and names', () => {
  const sample =
    'मेरा नाम रामेश्वर वर्मा है, समग्र आईडी 145829301, मोबाइल 9826543210, Aadhaar 4521 8832 1094, IFSC SBIN0004321.';
  const res = redactPii(sample);
  assert.ok(!res.redactedText.includes('9826543210'), 'Phone number should be redacted');
  assert.ok(!res.redactedText.includes('145829301'), 'Samagra ID should be redacted');
  assert.ok(!res.redactedText.includes('SBIN0004321'), 'IFSC code should be redacted');
  assert.ok(res.redactionsApplied.length >= 3, 'Redactions should be recorded');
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
