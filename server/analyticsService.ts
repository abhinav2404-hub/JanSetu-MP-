import type {
  AnalyticsContract,
  GovernanceAlertRecord,
  PilotStatePayload,
  PreventiveInterventionRecord,
} from '../src/types/grievance.ts';

export interface AnalyticsFilterQuery {
  district?: string;
  department?: string;
  category?: string;
  dateRange?: string;
  granularity?: 'daily' | 'weekly' | 'monthly';
}

function buildContract<T>(params: {
  metricId: string;
  metricName: string;
  unit: string;
  definitionVersion?: string;
  granularity?: 'daily' | 'weekly' | 'monthly' | 'snapshot';
  series: T;
  numerator: number;
  denominator: number;
  filters: AnalyticsFilterQuery;
  dataCoveragePct?: number;
  limitations: string;
  isDemoData?: boolean;
  dataSource?: string;
}): AnalyticsContract<T> {
  return {
    metricId: params.metricId,
    metricName: params.metricName,
    unit: params.unit,
    definitionVersion: params.definitionVersion ?? 'JANSETU-METRIC-v2.1',
    periodStart: params.filters.dateRange === '90d' ? '2026-09-01' : '2026-10-30',
    periodEnd: '2026-11-30',
    granularity: params.granularity ?? 'weekly',
    series: params.series,
    numerator: params.numerator,
    denominator: params.denominator,
    appliedFilters: {
      district: params.filters.district || 'All Districts',
      department: params.filters.department || 'All Departments',
      category: params.filters.category || 'All Categories',
      dateRange: params.filters.dateRange || '30d',
    },
    dataSource:
      params.dataSource || 'JanSetu MP Synthetic Pilot Warehouse (Illustrative Demo Schema)',
    lastRefresh: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
    dataCoveragePct: params.dataCoveragePct ?? 96.4,
    privacySuppression: 'Block/District aggregation enforced (k >= 5). PII masked prior to warehouse load.',
    limitations: params.limitations,
    isDemoData: params.isDemoData ?? true,
  };
}

function scaleFactor(filters: AnalyticsFilterQuery): number {
  let factor = 1.0;
  if (filters.district && filters.district !== 'All Districts') factor *= 0.24;
  if (filters.department && filters.department !== 'All Departments') factor *= 0.22;
  if (filters.dateRange === '90d') factor *= 2.4;
  if (filters.dateRange === '14d') factor *= 0.48;
  return Math.max(0.08, factor);
}

export function buildAllAnalyticsContracts(
  pilotState: PilotStatePayload,
  alerts: GovernanceAlertRecord[],
  interventions: PreventiveInterventionRecord[],
  filters: AnalyticsFilterQuery
) {
  const isDemo = pilotState.dataMode !== 'real';
  const activeSource =
    pilotState.activeDatasetLabel ||
    'JanSetu MP Synthetic Pilot Warehouse (Illustrative Demo Schema)';
  const scale = scaleFactor(filters);
  const filteredClusters = pilotState.clusters.filter((c) => {
    if (filters.district && filters.district !== 'All Districts' && c.district !== filters.district) {
      return false;
    }
    if (
      filters.department &&
      filters.department !== 'All Departments' &&
      c.department !== filters.department
    ) {
      return false;
    }
    return true;
  });

  // Graph 1: Grievance Volume Trend (Daily / Weekly / Monthly)
  const gran = filters.granularity || 'weekly';
  const labels =
    gran === 'daily'
      ? ['Nov 17', 'Nov 19', 'Nov 21', 'Nov 23', 'Nov 25', 'Nov 27', 'Nov 29']
      : gran === 'monthly'
        ? ['Jul', 'Aug', 'Sep', 'Oct', 'Nov']
        : ['W1 Oct', 'W2 Oct', 'W3 Oct', 'W4 Oct', 'W1 Nov', 'W2 Nov', 'W3 Nov', 'W4 Nov'];

  const baseIncoming =
    gran === 'daily'
      ? [184, 198, 212, 245, 294, 226, 210]
      : gran === 'monthly'
        ? [1180, 1290, 1410, 1520, 1495]
        : [680, 710, 745, 820, 910, 845, 790, 755];

  const volumeSeries = labels.map((label, idx) => {
    const incoming = Math.round(baseIncoming[idx] * scale);
    const resolved = Math.round(incoming * (0.83 + (idx % 3) * 0.03));
    const prevPeriod = Math.round(incoming * (0.91 + (idx % 2) * 0.05));
    const rollingAvg = Math.round(
      baseIncoming
        .slice(Math.max(0, idx - 2), idx + 1)
        .reduce((a, b) => a + b, 0) /
        Math.min(3, idx + 1) *
        scale
    );
    return {
      period: label,
      incoming,
      resolved,
      prevPeriod,
      rollingAvg,
      isSpike: idx === Math.floor(labels.length * 0.65),
    };
  });

  const totalIncoming = volumeSeries.reduce((s, r) => s + r.incoming, 0);
  const totalResolved = volumeSeries.reduce((s, r) => s + r.resolved, 0);

  // Graph 2: Category Distribution
  const categoryCounts = [
    { category: 'Drinking Water & Handpump', count: Math.round(1240 * scale) },
    { category: 'Transformer & 11kV Supply', count: Math.round(1390 * scale) },
    { category: 'Land Mutation & Samagra e-KYC', count: Math.round(1120 * scale) },
    { category: 'PDS Ration & PoS Auth', count: Math.round(760 * scale) },
    { category: 'Municipal Drain Desilting', count: Math.round(740 * scale) },
    { category: 'Social Security DBT Pension', count: Math.round(690 * scale) },
    { category: 'Other / Unclassified', count: Math.round(410 * scale) },
  ].sort((a, b) => b.count - a.count);

  const catTotal = Math.max(
    1,
    categoryCounts.reduce((s, c) => s + c.count, 0)
  );
  const categorySeries = categoryCounts.map((c) => ({
    ...c,
    sharePct: Number(((c.count / catTotal) * 100).toFixed(1)),
  }));

  // Graph 3: Status Composition
  const statusSeries = pilotState.departmentSignals
    .filter(
      (d) =>
        !filters.department ||
        filters.department === 'All Departments' ||
        d.department === filters.department
    )
    .map((d) => {
      const total = Math.round(d.sampleTickets * (filters.district && filters.district !== 'All Districts' ? 0.25 : 1));
      const reopened = Math.round((total * d.thirtyDayReopenRatePct) / 100);
      const open = Math.round(total * 0.08);
      const inProgress = Math.round(total * 0.11);
      const resolved = Math.round(total * 0.34);
      const closed = Math.max(0, total - reopened - open - inProgress - resolved);
      return {
        department: d.shortName,
        open,
        inProgress,
        resolved,
        closed,
        reopened,
        total,
      };
    });

  // Graph 4: District Comparison (Normalized per 10k service users)
  const populationMap: Record<string, number> = {
    Sehore: 131.1,
    Vidisha: 145.9,
    Raisen: 133.1,
    Narmadapuram: 124.1,
    Betul: 157.5,
  };
  const districtCompRaw = pilotState.districts
    .map((d) => {
      const denom10k = populationMap[d.name] ?? 130;
      const normalizedRate = Number((d.totalSampleGrievances / denom10k).toFixed(1));
      return {
        district: d.name,
        rawCount: d.totalSampleGrievances,
        normalizedPer10k: normalizedRate,
        repeatRatePct: d.repeatRatePct,
        coveragePct: 95.8,
      };
    })
    .sort((a, b) => b.normalizedPer10k - a.normalizedPer10k);
  const medianNorm =
    districtCompRaw[Math.floor(districtCompRaw.length / 2)]?.normalizedPer10k ?? 9.2;

  // Graph 5 & Graph 6: Repeat Trend vs Reopened Trend (Kept Strictly Separate!)
  const repeatTrendSeries = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'].map(
    (w, i) => {
      const denom = Math.round((680 + i * 25) * scale);
      const ratePct = Number((22.8 - i * 0.65).toFixed(1));
      const count = Math.round((denom * ratePct) / 100);
      return { period: w, count, ratePct, denominator: denom, windowDays: 30 };
    }
  );

  const reopenedTrendSeries = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'].map(
    (w, i) => {
      const denom = Math.round((620 + i * 20) * scale);
      const ratePct = Number((17.4 - i * 0.45).toFixed(1));
      const count = Math.round((denom * ratePct) / 100);
      return { period: w, count, ratePct, denominator: denom };
    }
  );

  // Graph 7: Emerging Issue Clusters
  const clusterSeries = filteredClusters.map((c, idx) => ({
    id: c.id,
    clusterCode: c.clusterCode,
    title: c.title,
    department: c.department,
    district: c.district,
    volume: c.ticketCount,
    growthRatePct: Number((18 + ((idx * 13) % 34)).toFixed(1)),
    recurrenceRatePct: c.repeatRatePct,
    affectedDistrictCount: Math.max(1, c.affectedBlocks.length),
    firstDetected: '2026-10-14',
    lastDetected: '2026-11-28',
    confidenceScore: Number((0.78 + ((idx * 5) % 18) / 100).toFixed(2)),
    reviewStatus: c.reviewDecision,
  }));

  // Graph 8: Alert Priority Matrix
  const alertMatrixSeries = alerts
    .filter(
      (a) =>
        (!filters.district || filters.district === 'All Districts' || a.district === filters.district) &&
        (!filters.department ||
          filters.department === 'All Departments' ||
          a.department === filters.department)
    )
    .map((a) => ({
      id: a.id,
      alertCode: a.alertCode,
      title: a.title,
      potentialImpact: a.potentialImpact,
      impactScore: a.potentialImpact === 'high' ? 88 : a.potentialImpact === 'medium' ? 58 : 30,
      confidenceScore: Math.round(a.confidenceScore * 100),
      volume: a.affectedVolume,
      status: a.status,
      assignedOfficer: a.assignedOfficer,
    }));

  // Graph 11: Resolution Time Percentile Box Plot
  const resolutionTimeSeries = [
    { department: 'Energy', p25: 1.8, median: 4.2, p75: 7.4, p90: 12.1, samples: 1390, benchmarkDays: 3 },
    { department: 'PHE Water', p25: 3.1, median: 6.8, p75: 10.9, p90: 16.4, samples: 1240, benchmarkDays: 7 },
    { department: 'Revenue', p25: 8.5, median: 16.4, p75: 25.0, p90: 36.2, samples: 1120, benchmarkDays: 30 },
    { department: 'Urban Dev', p25: 1.5, median: 3.6, p75: 6.2, p90: 9.8, samples: 740, benchmarkDays: 2 },
    { department: 'Food / PDS', p25: 2.0, median: 4.5, p75: 7.1, p90: 11.2, samples: 760, benchmarkDays: 5 },
  ];

  // Graph 12: Intervention Funnel
  const totalCandidates = filteredClusters.length + 4;
  const analystReviewed = filteredClusters.filter((c) => c.reviewDecision !== 'pending').length + 3;
  const officerAccepted = filteredClusters.filter((c) => c.reviewDecision === 'accepted' || c.reviewDecision === 'refined').length + 1;
  const actionAssigned = interventions.length;
  const actionCompleted = interventions.filter((i) => i.approvalStatus === 'completed' || i.approvalStatus === 'evaluated').length;
  const outcomeEvaluated = interventions.filter((i) => i.approvalStatus === 'evaluated').length;

  const interventionFunnelSeries = [
    { stage: 'Candidate signal', count: totalCandidates },
    { stage: 'Analyst reviewed', count: analystReviewed },
    { stage: 'Officer accepted', count: officerAccepted },
    { stage: 'Action assigned', count: actionAssigned },
    { stage: 'Action completed', count: actionCompleted },
    { stage: 'Outcome evaluated', count: outcomeEvaluated },
  ];

  // Graph 13: Before & After Outcomes
  const outcomeSeries = interventions.map((i) => ({
    interventionCode: i.interventionCode,
    title: i.title,
    department: i.department,
    approvalStatus: i.approvalStatus,
    baselineRepeatPct: i.baselineRepeatPct,
    postRepeatPct: i.postRepeatPct,
    baselineReopenPct: i.baselineReopenPct,
    postReopenPct: i.postReopenPct,
    baselineResolutionDays: i.baselineResolutionDays,
    postResolutionDays: i.postResolutionDays,
  }));

  // Graph 14: Data Quality
  const dataQualitySeries = [
    { metric: 'Category completeness', scorePct: 97.4, targetPct: 95 },
    { metric: 'District completeness', scorePct: 99.1, targetPct: 98 },
    { metric: 'Department completeness', scorePct: 98.6, targetPct: 98 },
    { metric: 'Date validity', scorePct: 96.2, targetPct: 95 },
    { metric: 'Status completeness', scorePct: 98.9, targetPct: 97 },
    { metric: 'Data freshness (<24h)', scorePct: 94.0, targetPct: 90 },
    { metric: 'PII redaction checks', scorePct: 100.0, targetPct: 100 },
  ];

  // Graph 15: Officer Feedback Breakdown
  const acceptedCount = pilotState.clusters.filter((c) => c.reviewDecision === 'accepted').length;
  const modifiedCount = pilotState.clusters.filter((c) => c.reviewDecision === 'refined').length;
  const rejectedCount = pilotState.clusters.filter((c) => c.reviewDecision === 'rejected').length;
  const pendingCount = pilotState.clusters.filter((c) => c.reviewDecision === 'pending').length;

  const feedbackSeries = {
    summary: [
      { decision: 'Accepted AI suggestions', count: acceptedCount },
      { decision: 'Modified suggestions', count: modifiedCount },
      { decision: 'Rejected suggestions', count: rejectedCount },
      { decision: 'Pending reviews', count: pendingCount },
    ],
    reasons: [
      { reason: 'Field verification confirmed infrastructure bottleneck', count: 3 },
      { reason: 'Refined block scope or departmental sub-unit', count: 2 },
      { reason: 'Seasonal irrigation spike adjusted by officer', count: 1 },
    ],
  };

  return {
    grievanceTrend: buildContract({
      metricId: 'M-VOL-01',
      metricName: 'Grievance Volume Trend',
      unit: 'grievances',
      granularity: gran,
      series: volumeSeries,
      numerator: totalIncoming,
      denominator: totalResolved,
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Illustrative synthetic shadow-mode volume series; spikes marked for analyst inspection.',
    }),
    categoryDistribution: buildContract({
      metricId: 'M-CAT-02',
      metricName: 'Category Distribution',
      unit: 'grievances',
      granularity: 'snapshot',
      series: categorySeries,
      numerator: catTotal,
      denominator: catTotal,
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Taxonomy mapping uses illustrative Lok Seva benchmark groups.',
    }),
    statusComposition: buildContract({
      metricId: 'M-STS-03',
      metricName: 'Status Composition by Department',
      unit: 'grievances',
      granularity: 'snapshot',
      series: statusSeries,
      numerator: statusSeries.reduce((s, r) => s + r.total, 0),
      denominator: Math.max(1, statusSeries.reduce((s, r) => s + r.total, 0)),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Paper closure vs reopened status shown side-by-side in synthetic pilot records.',
    }),
    districtComparison: buildContract({
      metricId: 'M-DST-04',
      metricName: 'District Comparison (Normalized Rate)',
      unit: 'per 10,000 service population',
      granularity: 'snapshot',
      series: { districts: districtCompRaw, stateMedianPer10k: medianNorm },
      numerator: districtCompRaw.reduce((s, d) => s + d.rawCount, 0),
      denominator: 6917000,
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Normalized using illustrative census denominator; raw counts differ across districts.',
    }),
    repeatTrend: buildContract({
      metricId: 'M-RPT-05',
      metricName: 'Repeat Grievance Trend (30-Day Matching Window)',
      unit: '% repeat grievances',
      granularity: 'weekly',
      series: repeatTrendSeries,
      numerator: repeatTrendSeries.reduce((s, r) => s + r.count, 0),
      denominator: Math.max(1, repeatTrendSeries.reduce((s, r) => s + r.denominator, 0)),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Measures similar issue filings within 30 days; kept separate from ticket reopen rate.',
    }),
    reopenedTrend: buildContract({
      metricId: 'M-ROP-06',
      metricName: 'Reopened Grievance Trend',
      unit: '% reopened tickets',
      granularity: 'weekly',
      series: reopenedTrendSeries,
      numerator: reopenedTrendSeries.reduce((s, r) => s + r.count, 0),
      denominator: Math.max(1, reopenedTrendSeries.reduce((s, r) => s + r.denominator, 0)),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Measures formal ticket reopenings post-closure separately from new repeat filings.',
    }),
    clusterOverview: buildContract({
      metricId: 'M-CLS-07',
      metricName: 'Emerging Issue Clusters',
      unit: 'clusters',
      granularity: 'snapshot',
      series: clusterSeries,
      numerator: clusterSeries.length,
      denominator: Math.max(1, pilotState.clusters.length),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'AI confidence reflects cluster cohesion heuristics and requires officer verification.',
    }),
    alertMatrix: buildContract({
      metricId: 'M-ALT-08',
      metricName: 'Alert Priority Matrix',
      unit: 'score (0-100)',
      granularity: 'snapshot',
      series: alertMatrixSeries,
      numerator: alertMatrixSeries.length,
      denominator: Math.max(1, alerts.length),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Potential impact and evidence confidence are evaluated independently.',
    }),
    resolutionTime: buildContract({
      metricId: 'M-RES-11',
      metricName: 'Resolution Time Distribution (Percentiles)',
      unit: 'days',
      granularity: 'snapshot',
      series: resolutionTimeSeries,
      numerator: resolutionTimeSeries.reduce((s, r) => s + r.samples, 0),
      denominator: resolutionTimeSeries.reduce((s, r) => s + r.samples, 0),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Benchmark SLAs shown are illustrative development baselines only.',
    }),
    interventionFunnel: buildContract({
      metricId: 'M-INT-12',
      metricName: 'Preventive Intervention Progress Funnel',
      unit: 'items',
      granularity: 'snapshot',
      series: interventionFunnelSeries,
      numerator: outcomeEvaluated,
      denominator: Math.max(1, totalCandidates),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Tracks human-approved governance stages without automated enforcement.',
    }),
    outcomes: buildContract({
      metricId: 'M-OUT-13',
      metricName: 'Before and After Intervention Comparison',
      unit: '% / days',
      granularity: 'snapshot',
      series: outcomeSeries,
      numerator: outcomeEvaluated,
      denominator: Math.max(1, interventions.length),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Observational before/after metrics only — never infer strict causality without controlled evaluation.',
    }),
    dataQuality: buildContract({
      metricId: 'M-DQT-14',
      metricName: 'Data Completeness & Redaction Quality',
      unit: '%',
      granularity: 'snapshot',
      series: dataQualitySeries,
      numerator: 98,
      denominator: 100,
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Covers staged & approved synthetic pilot datasets.',
    }),
    feedback: buildContract({
      metricId: 'M-FBK-15',
      metricName: 'Officer Feedback on AI Hypotheses',
      unit: 'reviews',
      granularity: 'snapshot',
      series: feedbackSeries,
      numerator: acceptedCount + modifiedCount,
      denominator: Math.max(1, pilotState.clusters.length),
      filters,
      isDemoData: isDemo,
      dataSource: activeSource,
      limitations: 'Officer acceptance measures operational usefulness, NOT statistical model accuracy.',
    }),
  };
}
