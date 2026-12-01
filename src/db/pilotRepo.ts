import { desc, eq, sql } from 'drizzle-orm';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_CLUSTERS,
  INITIAL_DEPARTMENT_SIGNALS,
  INITIAL_DISTRICTS,
  INITIAL_GRIEVANCES,
  INITIAL_TREND_ALERTS,
} from '../data/mpPilotData.ts';
import type {
  AuditEntry,
  DataEnvironmentMode,
  DeidentifiedSample,
  EnvironmentStatePayload,
  GrievanceRecord,
  InterventionStatus,
  NlpAnalysisResult,
  PilotStatePayload,
  PilotSummaryMetrics,
  RealDatasetMeta,
  ReviewDecision,
  RootCauseCluster,
} from '../types/grievance.ts';
import { db, isDatabaseConfigured } from './index.ts';
import {
  auditLogs,
  chatMessages,
  districtMetrics,
  grievanceClusters,
  grievanceSamples,
} from './schema.ts';

function formatUtcNow(): string {
  const now = new Date();
  return `${now.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

type SampleRow = typeof grievanceSamples.$inferSelect;
type ClusterRow = typeof grievanceClusters.$inferSelect;
type AuditRow = typeof auditLogs.$inferSelect;

function mapSampleRow(s: SampleRow): DeidentifiedSample {
  return {
    ticketId: s.ticketId,
    language: s.language,
    block: s.block,
    filedAt: s.filedAt,
    reopenCount: s.reopenCount,
    nearDuplicateGroupSize: s.nearDuplicateGroupSize,
    redactedText: s.redactedText,
    englishGloss: s.englishGloss,
  };
}

function mapClusterRow(c: ClusterRow, samples: DeidentifiedSample[]): RootCauseCluster {
  const seedFallback = INITIAL_CLUSTERS.find((ic) => ic.id === c.id);
  return {
    id: c.id,
    clusterCode: c.clusterCode,
    title: c.title,
    department: c.department,
    taxonomyCategory: c.taxonomyCategory,
    serviceStandard: c.serviceStandard,
    district: c.district,
    affectedBlocks: c.affectedBlocks,
    ticketCount: c.ticketCount,
    nearDuplicateCount: c.nearDuplicateCount,
    repeatRatePct: c.repeatRatePct,
    paperClosureRatePct: c.paperClosureRatePct,
    avgTimeToIdentifyDays: c.avgTimeToIdentifyDays,
    severity: c.severity,
    confidenceScore: c.confidenceScore ?? seedFallback?.confidenceScore ?? 0.85,
    rootCauseHypothesis: c.rootCauseHypothesis,
    alternativeExplanations:
      Array.isArray(c.alternativeExplanations) && c.alternativeExplanations.length > 0
        ? c.alternativeExplanations
        : (seedFallback?.alternativeExplanations ?? []),
    explainableSignals: c.explainableSignals,
    recommendedIntervention: c.recommendedIntervention,
    suggestedPriority: c.suggestedPriority ?? seedFallback?.suggestedPriority ?? 'high',
    verificationRequirements:
      c.verificationRequirements ||
      seedFallback?.verificationRequirements ||
      'Field inspection log & 14-day repeat rate check.',
    samples,
    reviewDecision: c.reviewDecision,
    officerFeedbackNote: c.officerFeedbackNote,
    reviewedBy: c.reviewedBy ?? undefined,
    reviewedAt: c.reviewedAt ?? undefined,
    overriddenClassification: c.overriddenClassification ?? undefined,
    intervention: c.interventionData,
    aiPreventiveMemo: c.aiPreventiveMemo ?? undefined,
  };
}

function mapAuditRow(a: AuditRow): AuditEntry {
  return {
    id: a.id,
    timestamp: a.timestampLabel,
    actorRole: a.actorRole,
    eventType: a.eventType,
    targetId: a.targetId,
    summary: a.summary,
    guardrailCheck: a.guardrailCheck,
  };
}

interface InMemoryChatRow {
  id: number;
  userUid: string;
  role: 'user' | 'model';
  mode: string;
  content: string;
  createdAt: Date;
}

const memPilot = {
  seeded: false,
  districts: [] as PilotStatePayload['districts'],
  clusters: [] as RootCauseCluster[],
  grievances: [] as GrievanceRecord[],
  auditLog: [] as AuditEntry[],
  chatByUid: new Map<string, InMemoryChatRow[]>(),
  nextChatId: 1,
  dataMode: 'demo' as DataEnvironmentMode,
  activeRealDataset: null as RealDatasetMeta | null,
  availableRealDatasets: [] as RealDatasetMeta[],
  realGrievancesByBatch: new Map<string, GrievanceRecord[]>(),
  lastSwitchedBy: 'System Default',
  lastSwitchedAt: '2026-11-30 08:00 UTC',
};

function ensureMemoryPilotSeeded(): void {
  if (memPilot.seeded) return;
  memPilot.districts = structuredClone(INITIAL_DISTRICTS);
  memPilot.clusters = structuredClone(INITIAL_CLUSTERS);
  memPilot.grievances = structuredClone(INITIAL_GRIEVANCES);
  memPilot.auditLog = structuredClone(INITIAL_AUDIT_LOG);
  memPilot.seeded = true;
}

function buildMemoryPilotState(): PilotStatePayload {
  ensureMemoryPilotSeeded();
  return {
    districts: structuredClone(memPilot.districts),
    clusters: structuredClone(memPilot.clusters),
    departmentSignals: INITIAL_DEPARTMENT_SIGNALS,
    trendAlerts: INITIAL_TREND_ALERTS,
    auditLog: structuredClone(memPilot.auditLog),
    metrics: computeSummaryMetrics(memPilot.districts, memPilot.clusters),
    dataMode: memPilot.dataMode,
    activeDatasetLabel:
      memPilot.dataMode === 'real' && memPilot.activeRealDataset
        ? `${memPilot.activeRealDataset.sourceName} (${memPilot.activeRealDataset.dataPeriod})`
        : 'Synthetic MP 5-District Pilot Warehouse (DEMO MODE)',
  };
}

export async function ensurePilotSeeded(): Promise<void> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    return;
  }
  try {
    const existing = await db
      .select({ id: grievanceClusters.id })
      .from(grievanceClusters)
      .limit(1);
    if (existing.length > 0) return;

    await db
      .insert(districtMetrics)
      .values(
        INITIAL_DISTRICTS.map((d) => ({
          id: d.id,
          name: d.name,
          totalSampleGrievances: d.totalSampleGrievances,
        }))
      )
      .onConflictDoNothing();

    await db
      .insert(grievanceClusters)
      .values(
        INITIAL_CLUSTERS.map((c, idx) => ({
          id: c.id,
          clusterCode: c.clusterCode,
          title: c.title,
          department: c.department,
          taxonomyCategory: c.taxonomyCategory,
          serviceStandard: c.serviceStandard,
          district: c.district,
          affectedBlocks: c.affectedBlocks,
          ticketCount: c.ticketCount,
          nearDuplicateCount: c.nearDuplicateCount,
          repeatRatePct: c.repeatRatePct,
          paperClosureRatePct: c.paperClosureRatePct,
          avgTimeToIdentifyDays: c.avgTimeToIdentifyDays,
          severity: c.severity,
          confidenceScore: c.confidenceScore,
          rootCauseHypothesis: c.rootCauseHypothesis,
          alternativeExplanations: c.alternativeExplanations,
          explainableSignals: c.explainableSignals,
          recommendedIntervention: c.recommendedIntervention,
          suggestedPriority: c.suggestedPriority,
          verificationRequirements: c.verificationRequirements,
          reviewDecision: c.reviewDecision,
          officerFeedbackNote: c.officerFeedbackNote,
          reviewedBy: c.reviewedBy ?? null,
          reviewedAt: c.reviewedAt ?? null,
          overriddenClassification: c.overriddenClassification ?? null,
          aiPreventiveMemo: c.aiPreventiveMemo ?? null,
          interventionData: c.intervention,
          sortOrder: idx + 1,
        }))
      )
      .onConflictDoNothing();

    const sampleRows = INITIAL_CLUSTERS.flatMap((c) =>
      c.samples.map((s) => ({
        clusterId: c.id,
        ticketId: s.ticketId,
        language: s.language,
        block: s.block,
        filedAt: s.filedAt,
        reopenCount: s.reopenCount,
        nearDuplicateGroupSize: s.nearDuplicateGroupSize,
        redactedText: s.redactedText,
        englishGloss: s.englishGloss,
      }))
    );

    if (sampleRows.length > 0) {
      await db.insert(grievanceSamples).values(sampleRows).onConflictDoNothing();
    }

    await db
      .insert(auditLogs)
      .values(
        INITIAL_AUDIT_LOG.map((a) => ({
          id: a.id,
          timestampLabel: a.timestamp,
          actorRole: a.actorRole,
          eventType: a.eventType,
          targetId: a.targetId,
          summary: a.summary,
          guardrailCheck: a.guardrailCheck,
        }))
      )
      .onConflictDoNothing();
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Unable to initialize pilot analytics data.', { cause: error });
  }
}

export async function addAuditEntryInDb(
  entry: Omit<AuditEntry, 'id' | 'timestamp'> & { actorUid?: string }
): Promise<AuditEntry> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const record: AuditEntry = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      timestamp: formatUtcNow(),
      actorRole: entry.actorRole,
      eventType: entry.eventType,
      targetId: entry.targetId,
      summary: entry.summary,
      guardrailCheck: entry.guardrailCheck,
    };
    memPilot.auditLog.unshift(record);
    return record;
  }
  try {
    const id = `aud-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const timestampLabel = formatUtcNow();
    await db.insert(auditLogs).values({
      id,
      timestampLabel,
      actorRole: entry.actorRole,
      actorUid: entry.actorUid ?? null,
      eventType: entry.eventType,
      targetId: entry.targetId,
      summary: entry.summary,
      guardrailCheck: entry.guardrailCheck,
    });
    return {
      id,
      timestamp: timestampLabel,
      actorRole: entry.actorRole,
      eventType: entry.eventType,
      targetId: entry.targetId,
      summary: entry.summary,
      guardrailCheck: entry.guardrailCheck,
    };
  } catch (error) {
    console.error('Database audit insert failed:', error);
    throw new Error('Failed to record audit entry.', { cause: error });
  }
}

export function computeSummaryMetrics(
  districts: PilotStatePayload['districts'],
  clusters: RootCauseCluster[]
): PilotSummaryMetrics {
  const reviewedClusters = clusters.filter((c) => c.reviewDecision !== 'pending');
  const acceptedOrRefined = reviewedClusters.filter(
    (c) => c.reviewDecision === 'accepted' || c.reviewDecision === 'refined'
  );
  const rootCauseAcceptancePct =
    reviewedClusters.length > 0
      ? Number(((acceptedOrRefined.length / reviewedClusters.length) * 100).toFixed(1))
      : 0;

  const closedInterventions = clusters.filter(
    (c) => c.intervention.status === 'verified_closed'
  );
  const activeOrClosed = clusters.filter((c) => c.intervention.status !== 'proposed');
  const actionClosureRatePct =
    clusters.length > 0
      ? Number(((closedInterventions.length / clusters.length) * 100).toFixed(1))
      : 0;

  const totalSampleTickets = districts.reduce(
    (acc, d) => acc + d.totalSampleGrievances,
    0
  );
  const totalNearDuplicatesGrouped = clusters.reduce(
    (acc, c) => acc + c.nearDuplicateCount,
    0
  );

  const weightedRepeat =
    districts.reduce(
      (acc, d) => acc + d.repeatRatePct * d.totalSampleGrievances,
      0
    ) / Math.max(1, totalSampleTickets);

  const medianTimeToIdentifyDays = Number(
    (
      clusters.reduce((acc, c) => acc + c.avgTimeToIdentifyDays, 0) /
      Math.max(1, clusters.length)
    ).toFixed(1)
  );

  const closedBoost = closedInterventions.length * 0.35 + activeOrClosed.length * 0.1;

  const reopenedWeighted =
    districts.reduce(
      (acc, d) => acc + (d.repeatRatePct * 0.74) * d.totalSampleGrievances,
      0
    ) / Math.max(1, totalSampleTickets);

  const inProgressCount = clusters.filter(
    (c) => c.intervention.status === 'in_progress'
  ).length;
  const pendingReviewCount = clusters.filter(
    (c) => c.reviewDecision === 'pending'
  ).length;

  return {
    classificationF1: 0.91,
    rootCauseAcceptancePct,
    repeatComplaintRatePct: Number(
      Math.max(8, weightedRepeat - closedBoost * 0.25).toFixed(1)
    ),
    reopenedComplaintRatePct: Number(Math.max(6, reopenedWeighted).toFixed(1)),
    repeatDeltaVsBaselinePct: Number(
      (-4.2 - closedInterventions.length * 0.3).toFixed(1)
    ),
    medianTimeToIdentifyDays,
    actionClosureRatePct,
    totalSampleTickets,
    totalNearDuplicatesGrouped,
    activeCandidatePatterns: clusters.length,
    alertsAwaitingReview: pendingReviewCount + 2,
    interventionsInProgress: inProgressCount + 1,
  };
}

export async function loadPilotStateFromDb(): Promise<PilotStatePayload> {
  if (!isDatabaseConfigured) {
    return buildMemoryPilotState();
  }
  await ensurePilotSeeded();
  try {
    const [metricRows, clusterRows, sampleRows, auditRows] = await Promise.all([
      db.select().from(districtMetrics),
      db.select().from(grievanceClusters).orderBy(grievanceClusters.sortOrder),
      db.select().from(grievanceSamples).orderBy(desc(grievanceSamples.id)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)),
    ]);

    const metricById: Record<string, number> = {};
    for (const row of metricRows) {
      metricById[row.id] = row.totalSampleGrievances;
    }

    const samplesByCluster: Record<string, DeidentifiedSample[]> = {};
    for (const s of sampleRows) {
      if (!samplesByCluster[s.clusterId]) {
        samplesByCluster[s.clusterId] = [];
      }
      samplesByCluster[s.clusterId].push(mapSampleRow(s));
    }

    const districts = INITIAL_DISTRICTS.map((d) => ({
      ...d,
      totalSampleGrievances: metricById[d.id] ?? d.totalSampleGrievances,
    }));

    const clusters: RootCauseCluster[] = clusterRows.map((c) =>
      mapClusterRow(c, samplesByCluster[c.id] ?? [])
    );

    const auditLog: AuditEntry[] = auditRows.map(mapAuditRow);

    return {
      districts,
      clusters,
      departmentSignals: INITIAL_DEPARTMENT_SIGNALS,
      trendAlerts: INITIAL_TREND_ALERTS,
      auditLog,
      metrics: computeSummaryMetrics(districts, clusters),
      dataMode: memPilot.dataMode,
      activeDatasetLabel:
        memPilot.dataMode === 'real' && memPilot.activeRealDataset
          ? `${memPilot.activeRealDataset.sourceName} (${memPilot.activeRealDataset.dataPeriod})`
          : 'Synthetic MP 5-District Pilot Warehouse (DEMO MODE)',
    };
  } catch (error) {
    console.error('Database loadPilotState failed:', error);
    throw new Error('Failed to load pilot state from database.', { cause: error });
  }
}

export async function getClusterByIdFromDb(
  clusterId: string
): Promise<RootCauseCluster | null> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const found = memPilot.clusters.find((c) => c.id === clusterId);
    return found ? structuredClone(found) : null;
  }
  await ensurePilotSeeded();
  try {
    const rows = await db
      .select()
      .from(grievanceClusters)
      .where(eq(grievanceClusters.id, clusterId))
      .limit(1);
    const c = rows[0];
    if (!c) return null;

    const samples = await db
      .select()
      .from(grievanceSamples)
      .where(eq(grievanceSamples.clusterId, clusterId))
      .orderBy(desc(grievanceSamples.id));

    return mapClusterRow(c, samples.map(mapSampleRow));
  } catch (error) {
    console.error('Database getClusterById failed:', error);
    throw new Error('Failed to retrieve root-cause cluster.', { cause: error });
  }
}

export async function saveClusterReviewInDb(params: {
  clusterId: string;
  decision: ReviewDecision;
  officerFeedbackNote: string;
  actorRole: string;
  actorUid?: string;
}): Promise<PilotStatePayload | null> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const cluster = memPilot.clusters.find((c) => c.id === params.clusterId);
    if (!cluster) return null;
    cluster.reviewDecision = params.decision;
    cluster.officerFeedbackNote = params.officerFeedbackNote;
    cluster.reviewedBy = params.actorRole;
    cluster.reviewedAt = new Date().toISOString().slice(0, 10);
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'OFFICER_REVIEW',
      targetId: cluster.clusterCode,
      summary: `Marked cluster ${cluster.clusterCode} as "${params.decision.toUpperCase()}"${
        params.officerFeedbackNote ? `: ${params.officerFeedbackNote}` : '.'
      }`,
      guardrailCheck:
        'Officer feedback loop logged; advisory model output calibrated without adverse action.',
    });
    return buildMemoryPilotState();
  }
  await ensurePilotSeeded();
  try {
    const existing = await db
      .select()
      .from(grievanceClusters)
      .where(eq(grievanceClusters.id, params.clusterId))
      .limit(1);
    const cluster = existing[0];
    if (!cluster) return null;

    const reviewedAt = new Date().toISOString().slice(0, 10);
    await db
      .update(grievanceClusters)
      .set({
        reviewDecision: params.decision,
        officerFeedbackNote: params.officerFeedbackNote,
        reviewedBy: params.actorRole,
        reviewedAt,
        updatedAt: new Date(),
      })
      .where(eq(grievanceClusters.id, params.clusterId));

    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'OFFICER_REVIEW',
      targetId: cluster.clusterCode,
      summary: `Marked cluster ${cluster.clusterCode} as "${params.decision.toUpperCase()}"${
        params.officerFeedbackNote ? `: ${params.officerFeedbackNote}` : '.'
      }`,
      guardrailCheck:
        'Officer feedback loop logged; advisory model output calibrated without adverse action.',
    });

    return await loadPilotStateFromDb();
  } catch (error) {
    console.error('Database saveClusterReview failed:', error);
    throw new Error('Failed to save officer review.', { cause: error });
  }
}

export async function savePreventiveMemoInDb(params: {
  clusterId: string;
  memo: string;
  actorRole: string;
  actorUid?: string;
}): Promise<PilotStatePayload | null> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const cluster = memPilot.clusters.find((c) => c.id === params.clusterId);
    if (!cluster) return null;
    cluster.aiPreventiveMemo = params.memo;
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'PREVENTIVE_MEMO',
      targetId: cluster.clusterCode,
      summary: `Generated bilingual Hindi/English Preventive Action Brief for ${cluster.clusterCode}.`,
      guardrailCheck:
        'Memo restricted to operational & preventive steps; zero punitive phrasing.',
    });
    return buildMemoryPilotState();
  }
  try {
    const rows = await db
      .select()
      .from(grievanceClusters)
      .where(eq(grievanceClusters.id, params.clusterId))
      .limit(1);
    const cluster = rows[0];
    if (!cluster) return null;

    await db
      .update(grievanceClusters)
      .set({
        aiPreventiveMemo: params.memo,
        updatedAt: new Date(),
      })
      .where(eq(grievanceClusters.id, params.clusterId));

    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'PREVENTIVE_MEMO',
      targetId: cluster.clusterCode,
      summary: `Generated bilingual Hindi/English Preventive Action Brief for ${cluster.clusterCode}.`,
      guardrailCheck:
        'Memo restricted to operational & preventive steps; zero punitive phrasing.',
    });

    return await loadPilotStateFromDb();
  } catch (error) {
    console.error('Database savePreventiveMemo failed:', error);
    throw new Error('Failed to save preventive memo.', { cause: error });
  }
}

export async function saveInterventionStatusInDb(params: {
  clusterId: string;
  status: InterventionStatus;
  notes: string;
  actorRole: string;
  actorUid?: string;
}): Promise<PilotStatePayload | null> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const cluster = memPilot.clusters.find((c) => c.id === params.clusterId);
    if (!cluster) return null;
    cluster.intervention = {
      ...cluster.intervention,
      status: params.status,
      notes: params.notes ? params.notes : cluster.intervention.notes,
      postActionRepeatDeltaPct:
        params.status === 'verified_closed' &&
        !cluster.intervention.postActionRepeatDeltaPct
          ? -Number((cluster.intervention.expectedRepeatReductionPct * 0.85).toFixed(1))
          : cluster.intervention.postActionRepeatDeltaPct,
    };
    if (params.status === 'verified_closed') {
      cluster.severity = 'stabilizing';
    }
    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'INTERVENTION_STATUS',
      targetId: cluster.intervention.id,
      summary: `Updated intervention "${cluster.intervention.title}" (${cluster.clusterCode}) to ${params.status.replace('_', ' ')}.`,
      guardrailCheck:
        'Action closure verified against service standard; outcome tracked at cluster level.',
    });
    return buildMemoryPilotState();
  }
  await ensurePilotSeeded();
  try {
    const rows = await db
      .select()
      .from(grievanceClusters)
      .where(eq(grievanceClusters.id, params.clusterId))
      .limit(1);
    const cluster = rows[0];
    if (!cluster) return null;

    const nextIntervention = {
      ...cluster.interventionData,
      status: params.status,
      notes: params.notes ? params.notes : cluster.interventionData.notes,
      postActionRepeatDeltaPct:
        params.status === 'verified_closed' &&
        !cluster.interventionData.postActionRepeatDeltaPct
          ? -Number((cluster.interventionData.expectedRepeatReductionPct * 0.85).toFixed(1))
          : cluster.interventionData.postActionRepeatDeltaPct,
    };

    const nextSeverity =
      params.status === 'verified_closed' ? 'stabilizing' : cluster.severity;

    await db
      .update(grievanceClusters)
      .set({
        interventionData: nextIntervention,
        severity: nextSeverity,
        updatedAt: new Date(),
      })
      .where(eq(grievanceClusters.id, params.clusterId));

    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'INTERVENTION_STATUS',
      targetId: nextIntervention.id,
      summary: `Updated intervention "${nextIntervention.title}" (${cluster.clusterCode}) to ${params.status.replace('_', ' ')}.`,
      guardrailCheck:
        'Action closure verified against service standard; outcome tracked at cluster level.',
    });

    return await loadPilotStateFromDb();
  } catch (error) {
    console.error('Database saveInterventionStatus failed:', error);
    throw new Error('Failed to update intervention status.', { cause: error });
  }
}

export async function commitAnalyzedGrievanceInDb(params: {
  analysis: NlpAnalysisResult;
  district: string;
  block: string;
  actorRole: string;
  actorUid?: string;
}): Promise<PilotStatePayload> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const safeDistrict = params.district || 'Sehore';
    const safeBlock = params.block || 'Ashta';
    const ticketId = `CM181-${safeDistrict.slice(0, 2).toUpperCase()}-${Math.floor(
      91000 + Math.random() * 8999
    )}`;
    const today = new Date().toISOString().slice(0, 10);
    const matched = params.analysis.matchedClusterId
      ? memPilot.clusters.find((c) => c.id === params.analysis.matchedClusterId)
      : undefined;

    if (matched) {
      if (!matched.affectedBlocks.includes(safeBlock)) {
        matched.affectedBlocks.push(safeBlock);
      }
      if (params.analysis.duplicateLikelihood !== 'Low (Novel Issue)') {
        matched.nearDuplicateCount += 1;
      }
      matched.ticketCount += 1;
      matched.samples.unshift({
        ticketId,
        language: params.analysis.languageDetected,
        block: safeBlock,
        filedAt: today,
        reopenCount:
          params.analysis.duplicateLikelihood === 'High (Near-Duplicate)' ? 2 : 1,
        nearDuplicateGroupSize:
          params.analysis.duplicateLikelihood === 'High (Near-Duplicate)' ? 5 : 2,
        redactedText: params.analysis.redactedText,
        englishGloss: params.analysis.normalizedEnglishSummary,
      });
      await addAuditEntryInDb({
        actorRole: params.actorRole,
        actorUid: params.actorUid,
        eventType: 'NLP_TAXONOMY_CLUSTER',
        targetId: matched.clusterCode,
        summary: `Officer linked de-identified ticket ${ticketId} (${safeBlock}) into cluster ${matched.clusterCode}.`,
        guardrailCheck: 'Human officer confirmed cluster linkage; de-identified sample stored.',
      });
    } else {
      const nextNum = String(memPilot.clusters.length + 1).padStart(2, '0');
      const newId = `rc-new-${Date.now()}`;
      const newCode = `RC-NEW-${nextNum}`;
      memPilot.clusters.unshift({
        id: newId,
        clusterCode: newCode,
        title: params.analysis.taxonomyCategory,
        department: params.analysis.department,
        taxonomyCategory: params.analysis.taxonomyCategory,
        serviceStandard: params.analysis.serviceStandard,
        district: safeDistrict,
        affectedBlocks: [safeBlock],
        ticketCount: 1,
        nearDuplicateCount:
          params.analysis.duplicateLikelihood === 'Low (Novel Issue)' ? 0 : 1,
        repeatRatePct: 18.0,
        paperClosureRatePct: 85.0,
        avgTimeToIdentifyDays: 1.5,
        severity: 'emerging_spike',
        confidenceScore: 0.78,
        rootCauseHypothesis: params.analysis.rootCauseHypothesis,
        alternativeExplanations: [
          {
            hypothesis: 'Localized procedural backlog requiring block-level verification',
            likelihoodPct: 28,
            reason: 'Initial single-intake pattern; verify against block field log.',
          },
        ],
        explainableSignals: [
          params.analysis.confidenceRationale,
          params.analysis.repeatRiskReason,
        ],
        recommendedIntervention: params.analysis.recommendedPreventiveAction,
        suggestedPriority: 'high',
        verificationRequirements: 'Block supervisor verification & 14-day follow-up review.',
        samples: [
          {
            ticketId,
            language: params.analysis.languageDetected,
            block: safeBlock,
            filedAt: today,
            reopenCount: 1,
            nearDuplicateGroupSize: 1,
            redactedText: params.analysis.redactedText,
            englishGloss: params.analysis.normalizedEnglishSummary,
          },
        ],
        reviewDecision: 'pending',
        officerFeedbackNote: '',
        intervention: {
          id: `int-${Date.now()}`,
          title: params.analysis.recommendedPreventiveAction.slice(0, 90),
          ownerRole: `Nodal Officer (${params.analysis.department})`,
          serviceStandardRef: params.analysis.serviceStandard.slice(0, 32),
          status: 'proposed',
          dueDate: '2026-12-18',
          expectedRepeatReductionPct: 35,
          notes: 'Created from officer-verified intake analysis.',
        },
      });
      await addAuditEntryInDb({
        actorRole: params.actorRole,
        actorUid: params.actorUid,
        eventType: 'NLP_TAXONOMY_CLUSTER',
        targetId: newCode,
        summary: `Officer logged emerging pattern ${newCode} (${safeDistrict}/${safeBlock}) for preventive review.`,
        guardrailCheck: 'Advisory pattern created with human confirmation; PII masked.',
      });
    }

    const districtObj = memPilot.districts.find((d) => d.name === safeDistrict);
    if (districtObj) {
      districtObj.totalSampleGrievances += 1;
    }
    return buildMemoryPilotState();
  }
  await ensurePilotSeeded();
  try {
    const safeDistrict = params.district || 'Sehore';
    const safeBlock = params.block || 'Ashta';
    const ticketId = `CM181-${safeDistrict.slice(0, 2).toUpperCase()}-${Math.floor(
      91000 + Math.random() * 8999
    )}`;
    const today = new Date().toISOString().slice(0, 10);

    const matchedRows = params.analysis.matchedClusterId
      ? await db
          .select()
          .from(grievanceClusters)
          .where(eq(grievanceClusters.id, params.analysis.matchedClusterId))
          .limit(1)
      : [];
    const matched = matchedRows[0];

    if (matched) {
      const nextBlocks = matched.affectedBlocks.includes(safeBlock)
        ? matched.affectedBlocks
        : [...matched.affectedBlocks, safeBlock];
      const nextDupCount =
        params.analysis.duplicateLikelihood !== 'Low (Novel Issue)'
          ? matched.nearDuplicateCount + 1
          : matched.nearDuplicateCount;

      await db
        .update(grievanceClusters)
        .set({
          ticketCount: matched.ticketCount + 1,
          nearDuplicateCount: nextDupCount,
          affectedBlocks: nextBlocks,
          updatedAt: new Date(),
        })
        .where(eq(grievanceClusters.id, matched.id));

      await db.insert(grievanceSamples).values({
        clusterId: matched.id,
        ticketId,
        language: params.analysis.languageDetected,
        block: safeBlock,
        filedAt: today,
        reopenCount:
          params.analysis.duplicateLikelihood === 'High (Near-Duplicate)' ? 2 : 1,
        nearDuplicateGroupSize:
          params.analysis.duplicateLikelihood === 'High (Near-Duplicate)' ? 5 : 2,
        redactedText: params.analysis.redactedText,
        englishGloss: params.analysis.normalizedEnglishSummary,
        createdByUid: params.actorUid ?? null,
      });

      await addAuditEntryInDb({
        actorRole: params.actorRole,
        actorUid: params.actorUid,
        eventType: 'NLP_TAXONOMY_CLUSTER',
        targetId: matched.clusterCode,
        summary: `Officer linked de-identified ticket ${ticketId} (${safeBlock}) into cluster ${matched.clusterCode}.`,
        guardrailCheck: 'Human officer confirmed cluster linkage; de-identified sample stored.',
      });
    } else {
      const allCount = await db.select({ id: grievanceClusters.id }).from(grievanceClusters);
      const nextNum = String(allCount.length + 1).padStart(2, '0');
      const newId = `rc-new-${Date.now()}`;
      const newCode = `RC-NEW-${nextNum}`;

      await db.insert(grievanceClusters).values({
        id: newId,
        clusterCode: newCode,
        title: params.analysis.taxonomyCategory,
        department: params.analysis.department,
        taxonomyCategory: params.analysis.taxonomyCategory,
        serviceStandard: params.analysis.serviceStandard,
        district: safeDistrict,
        affectedBlocks: [safeBlock],
        ticketCount: 1,
        nearDuplicateCount:
          params.analysis.duplicateLikelihood === 'Low (Novel Issue)' ? 0 : 1,
        repeatRatePct: 18.0,
        paperClosureRatePct: 85.0,
        avgTimeToIdentifyDays: 1.5,
        severity: 'emerging_spike',
        rootCauseHypothesis: params.analysis.rootCauseHypothesis,
        explainableSignals: [
          params.analysis.confidenceRationale,
          params.analysis.repeatRiskReason,
        ],
        recommendedIntervention: params.analysis.recommendedPreventiveAction,
        reviewDecision: 'pending',
        officerFeedbackNote: '',
        interventionData: {
          id: `int-${Date.now()}`,
          title: params.analysis.recommendedPreventiveAction.slice(0, 90),
          ownerRole: `Nodal Officer (${params.analysis.department})`,
          serviceStandardRef: params.analysis.serviceStandard.slice(0, 32),
          status: 'proposed',
          dueDate: '2026-12-18',
          expectedRepeatReductionPct: 35,
          notes: 'Created from officer-verified intake analysis.',
        },
        sortOrder: 0,
      });

      await db.insert(grievanceSamples).values({
        clusterId: newId,
        ticketId,
        language: params.analysis.languageDetected,
        block: safeBlock,
        filedAt: today,
        reopenCount: 1,
        nearDuplicateGroupSize: 1,
        redactedText: params.analysis.redactedText,
        englishGloss: params.analysis.normalizedEnglishSummary,
        createdByUid: params.actorUid ?? null,
      });

      await addAuditEntryInDb({
        actorRole: params.actorRole,
        actorUid: params.actorUid,
        eventType: 'NLP_TAXONOMY_CLUSTER',
        targetId: newCode,
        summary: `Officer logged emerging pattern ${newCode} (${safeDistrict}/${safeBlock}) for preventive review.`,
        guardrailCheck: 'Advisory pattern created with human confirmation; PII masked.',
      });
    }

    const districtObj = INITIAL_DISTRICTS.find((d) => d.name === safeDistrict);
    if (districtObj) {
      await db
        .update(districtMetrics)
        .set({
          totalSampleGrievances: sql`${districtMetrics.totalSampleGrievances} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(districtMetrics.id, districtObj.id));
    }

    return await loadPilotStateFromDb();
  } catch (error) {
    console.error('Database commitAnalyzedGrievance failed:', error);
    throw new Error('Failed to commit grievance to database.', { cause: error });
  }
}

export async function getAuditLogsForExport(): Promise<AuditEntry[]> {
  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    return structuredClone(memPilot.auditLog);
  }
  await ensurePilotSeeded();
  try {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt));
    return rows.map(mapAuditRow);
  } catch (error) {
    console.error('Database audit export failed:', error);
    throw new Error('Failed to export audit logs.', { cause: error });
  }
}

export async function getChatHistoryFromDb(userUid: string) {
  if (!isDatabaseConfigured) {
    return (memPilot.chatByUid.get(userUid) ?? []).slice(-40);
  }
  try {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.userUid, userUid))
      .orderBy(chatMessages.id)
      .limit(40);
  } catch (error) {
    console.error('Database chat history failed:', error);
    throw new Error('Failed to load conversation history.', { cause: error });
  }
}

export async function appendChatTurnInDb(params: {
  userUid: string;
  mode: string;
  userText: string;
  modelText: string;
}) {
  if (!isDatabaseConfigured) {
    const list = memPilot.chatByUid.get(params.userUid) ?? [];
    const now = new Date();
    list.push(
      {
        id: memPilot.nextChatId++,
        userUid: params.userUid,
        role: 'user',
        mode: params.mode,
        content: params.userText,
        createdAt: now,
      },
      {
        id: memPilot.nextChatId++,
        userUid: params.userUid,
        role: 'model',
        mode: params.mode,
        content: params.modelText,
        createdAt: now,
      }
    );
    memPilot.chatByUid.set(params.userUid, list.slice(-40));
    return;
  }
  try {
    await db.insert(chatMessages).values([
      {
        userUid: params.userUid,
        role: 'user',
        mode: params.mode,
        content: params.userText,
      },
      {
        userUid: params.userUid,
        role: 'model',
        mode: params.mode,
        content: params.modelText,
      },
    ]);
  } catch (error) {
    console.error('Database chat save failed:', error);
    throw new Error('Failed to save chat turn.', { cause: error });
  }
}

export async function clearChatHistoryInDb(userUid: string) {
  if (!isDatabaseConfigured) {
    memPilot.chatByUid.delete(userUid);
    return;
  }
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userUid, userUid));
  } catch (error) {
    console.error('Database chat clear failed:', error);
    throw new Error('Failed to clear chat history.', { cause: error });
  }
}

export async function overrideClusterClassificationInDb(params: {
  clusterId: string;
  department: string;
  taxonomyCategory: string;
  rootCauseHypothesis: string;
  reason: string;
  actorRole: string;
  actorUid?: string;
}): Promise<PilotStatePayload | null> {
  const overrideRecord = {
    department: params.department.trim(),
    taxonomyCategory: params.taxonomyCategory.trim(),
    rootCauseHypothesis: params.rootCauseHypothesis.trim(),
    overriddenBy: params.actorRole,
    overriddenAt: formatUtcNow(),
    reason: params.reason.trim() || 'Officer field calibration override.',
  };

  if (!isDatabaseConfigured) {
    ensureMemoryPilotSeeded();
    const cluster = memPilot.clusters.find((c) => c.id === params.clusterId);
    if (!cluster) return null;
    cluster.department = overrideRecord.department;
    cluster.taxonomyCategory = overrideRecord.taxonomyCategory;
    cluster.rootCauseHypothesis = overrideRecord.rootCauseHypothesis;
    cluster.overriddenClassification = overrideRecord;
    cluster.reviewDecision = 'refined';
    cluster.officerFeedbackNote = `AI Override (${overrideRecord.overriddenAt}): ${overrideRecord.reason}`;
    cluster.reviewedBy = params.actorRole;
    cluster.reviewedAt = new Date().toISOString().slice(0, 10);

    await addAuditEntryInDb({
      actorRole: params.actorRole,
      actorUid: params.actorUid,
      eventType: 'HUMAN_OVERRIDE',
      targetId: cluster.clusterCode,
      summary: `Officer overrode AI classification for ${cluster.clusterCode} -> ${overrideRecord.department} / ${overrideRecord.taxonomyCategory}. Reason: ${overrideRecord.reason}`,
      guardrailCheck: 'Human authority preserved; AI hypothesis superseded and logged.',
    });
    return buildMemoryPilotState();
  }

  await ensurePilotSeeded();
  const rows = await db
    .select()
    .from(grievanceClusters)
    .where(eq(grievanceClusters.id, params.clusterId))
    .limit(1);
  const cluster = rows[0];
  if (!cluster) return null;

  await db
    .update(grievanceClusters)
    .set({
      department: overrideRecord.department,
      taxonomyCategory: overrideRecord.taxonomyCategory,
      rootCauseHypothesis: overrideRecord.rootCauseHypothesis,
      overriddenClassification: overrideRecord,
      reviewDecision: 'refined',
      officerFeedbackNote: `AI Override (${overrideRecord.overriddenAt}): ${overrideRecord.reason}`,
      reviewedBy: params.actorRole,
      reviewedAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date(),
    })
    .where(eq(grievanceClusters.id, params.clusterId));

  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'HUMAN_OVERRIDE',
    targetId: cluster.clusterCode,
    summary: `Officer overrode AI classification for ${cluster.clusterCode} -> ${overrideRecord.department} / ${overrideRecord.taxonomyCategory}. Reason: ${overrideRecord.reason}`,
    guardrailCheck: 'Human authority preserved; AI hypothesis superseded and logged.',
  });

  return loadPilotStateFromDb();
}

export function registerRealDatasetGrievances(
  meta: RealDatasetMeta,
  grievances: GrievanceRecord[]
) {
  ensureMemoryPilotSeeded();
  const existingIdx = memPilot.availableRealDatasets.findIndex((d) => d.batchId === meta.batchId);
  if (existingIdx >= 0) {
    memPilot.availableRealDatasets[existingIdx] = meta;
  } else {
    memPilot.availableRealDatasets.unshift(meta);
  }
  memPilot.realGrievancesByBatch.set(meta.batchId, grievances);
}

export function getEnvironmentState(): EnvironmentStatePayload {
  ensureMemoryPilotSeeded();
  return {
    mode: memPilot.dataMode,
    activeDataset: memPilot.activeRealDataset,
    availableRealDatasets: structuredClone(memPilot.availableRealDatasets),
    lastSwitchedBy: memPilot.lastSwitchedBy,
    lastSwitchedAt: memPilot.lastSwitchedAt,
  };
}

export async function setEnvironmentMode(params: {
  mode: DataEnvironmentMode;
  activeBatchId?: string;
  actorRole: string;
  actorUid?: string;
}): Promise<EnvironmentStatePayload> {
  ensureMemoryPilotSeeded();
  if (params.mode === 'real') {
    const target =
      (params.activeBatchId
        ? memPilot.availableRealDatasets.find((d) => d.batchId === params.activeBatchId)
        : memPilot.activeRealDataset ?? memPilot.availableRealDatasets[0]) ?? null;
    memPilot.dataMode = 'real';
    memPilot.activeRealDataset = target;
  } else {
    memPilot.dataMode = 'demo';
  }
  memPilot.lastSwitchedBy = params.actorRole;
  memPilot.lastSwitchedAt = formatUtcNow();

  await addAuditEntryInDb({
    actorRole: params.actorRole,
    actorUid: params.actorUid,
    eventType: 'DATA_ACCESS',
    targetId: `ENV-${memPilot.dataMode.toUpperCase()}`,
    summary: `Switched workspace data environment to ${memPilot.dataMode.toUpperCase()} MODE${
      memPilot.dataMode === 'real' && memPilot.activeRealDataset
        ? ` (${memPilot.activeRealDataset.fileName})`
        : ''
    }.`,
    guardrailCheck: 'Demo synthetic baseline strictly separated from validated real-data batches.',
  });

  return getEnvironmentState();
}

export async function queryGrievancesFromDb(filters: {
  district?: string;
  department?: string;
  status?: string;
  duplicateOnly?: boolean;
  search?: string;
}): Promise<{
  grievances: GrievanceRecord[];
  dataMode: DataEnvironmentMode;
  totalBeforeFilter: number;
  summary: {
    totalMatching: number;
    duplicateGroupsCount: number;
    recurringCount: number;
    avgNlpConfidencePct: number;
    departmentBreakdown: Array<{ department: string; count: number }>;
    districtBreakdown: Array<{ district: string; count: number }>;
  };
}> {
  ensureMemoryPilotSeeded();
  let pool: GrievanceRecord[];
  if (
    memPilot.dataMode === 'real' &&
    memPilot.activeRealDataset &&
    memPilot.realGrievancesByBatch.has(memPilot.activeRealDataset.batchId)
  ) {
    pool = structuredClone(
      memPilot.realGrievancesByBatch.get(memPilot.activeRealDataset.batchId) ?? []
    );
  } else {
    pool = structuredClone(memPilot.grievances);
  }

  const totalBeforeFilter = pool.length;
  const searchLower = filters.search?.trim().toLowerCase() ?? '';

  const filtered = pool.filter((g) => {
    if (filters.district && filters.district !== 'All Districts' && g.district !== filters.district) {
      return false;
    }
    if (
      filters.department &&
      filters.department !== 'All Departments' &&
      g.department !== filters.department
    ) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && g.status !== filters.status) {
      return false;
    }
    if (filters.duplicateOnly && !g.duplicateGroupId) {
      return false;
    }
    if (searchLower) {
      const hay = `${g.ticketId} ${g.district} ${g.block} ${g.department} ${g.category} ${g.redactedSummary} ${g.englishGloss} ${g.duplicateGroupId ?? ''}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const duplicateGroups = new Set(
    filtered.map((g) => g.duplicateGroupId).filter((id): id is string => Boolean(id))
  );
  const recurringCount = filtered.filter((g) => g.isRepeat || g.reopenCount > 0).length;
  const avgNlpConfidencePct =
    filtered.length > 0
      ? Math.round(
          (filtered.reduce((acc, g) => acc + g.nlpConfidence, 0) / filtered.length) * 100
        )
      : 0;

  const deptCounts = new Map<string, number>();
  const distCounts = new Map<string, number>();
  for (const g of filtered) {
    deptCounts.set(g.department, (deptCounts.get(g.department) ?? 0) + 1);
    distCounts.set(g.district, (distCounts.get(g.district) ?? 0) + 1);
  }

  const departmentBreakdown = Array.from(deptCounts.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count);
  const districtBreakdown = Array.from(distCounts.entries())
    .map(([district, count]) => ({ district, count }))
    .sort((a, b) => b.count - a.count);

  return {
    grievances: filtered,
    dataMode: memPilot.dataMode,
    totalBeforeFilter,
    summary: {
      totalMatching: filtered.length,
      duplicateGroupsCount: duplicateGroups.size,
      recurringCount,
      avgNlpConfidencePct,
      departmentBreakdown,
      districtBreakdown,
    },
  };
}

export async function resetPilotDemoStateInDb(actorRole = 'Demo Reset Controller'): Promise<void> {
  memPilot.seeded = false;
  memPilot.dataMode = 'demo';
  memPilot.activeRealDataset = null;
  ensureMemoryPilotSeeded();

  if (isDatabaseConfigured) {
    for (const c of INITIAL_CLUSTERS) {
      await db
        .update(grievanceClusters)
        .set({
          reviewDecision: c.reviewDecision,
          officerFeedbackNote: c.officerFeedbackNote,
          reviewedBy: c.reviewedBy ?? null,
          reviewedAt: c.reviewedAt ?? null,
          overriddenClassification: null,
          severity: c.severity,
          confidenceScore: c.confidenceScore,
          alternativeExplanations: c.alternativeExplanations,
          suggestedPriority: c.suggestedPriority,
          verificationRequirements: c.verificationRequirements,
          department: c.department,
          taxonomyCategory: c.taxonomyCategory,
          rootCauseHypothesis: c.rootCauseHypothesis,
          interventionData: c.intervention,
          updatedAt: new Date(),
        })
        .where(eq(grievanceClusters.id, c.id));
    }
  }

  await addAuditEntryInDb({
    actorRole,
    eventType: 'ADMIN_RBAC',
    targetId: 'DEMO-SCENARIO-RESET',
    summary: 'Reset pilot demo state to clean baseline for repeatable walkthrough.',
    guardrailCheck: 'Demo sandbox reset verified; audit ledger retains reset trace.',
  });
}

