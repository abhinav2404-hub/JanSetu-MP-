import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Languages,
  Loader2,
  Search,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type {
  AnalyticsContract,
  InterventionStatus,
  ReviewDecision,
  RootCauseCluster,
} from '../types/grievance';
import {
  ChartCardFrame,
  ClusterBubbleChart,
  exportRowsCsv,
} from './AnalyticsCharts';
import { useLanguage } from './LanguageProvider';

interface ClustersViewProps {
  clusters: RootCauseCluster[];
  selectedClusterId: string;
  onSelectCluster: (id: string) => void;
  actorRole: string;
  clusterOverviewContract?: AnalyticsContract<
    Array<{
      id: string;
      clusterCode: string;
      title: string;
      department: string;
      district: string;
      volume: number;
      growthRatePct: number;
      recurrenceRatePct: number;
      affectedDistrictCount: number;
      firstDetected: string;
      lastDetected: string;
      confidenceScore: number;
      reviewStatus: string;
    }>
  >;
  onSubmitReview: (
    clusterId: string,
    decision: ReviewDecision,
    note: string
  ) => Promise<void>;
  onUpdateInterventionStatus: (
    clusterId: string,
    status: InterventionStatus,
    notes: string
  ) => Promise<void>;
  onGenerateBrief: (clusterId: string, note: string) => Promise<void>;
}

const ReviewStateText: React.FC<{ decision: ReviewDecision }> = ({ decision }) => {
  const styles: Record<ReviewDecision, string> = {
    pending: 'text-[#D99A2B] dark:text-amber-400',
    accepted: 'text-[#287A59] dark:text-emerald-400',
    refined: 'text-[#176B87] dark:text-sky-400',
    rejected: 'text-[#B54747] dark:text-rose-400',
  };
  const labels: Record<ReviewDecision, string> = {
    pending: 'Pending Review',
    accepted: 'Accepted',
    refined: 'Refined',
    rejected: 'Rejected',
  };
  return <span className={`font-medium ${styles[decision]}`}>{labels[decision]}</span>;
};

const InterventionStateText: React.FC<{ status: InterventionStatus }> = ({ status }) => {
  const styles: Record<InterventionStatus, string> = {
    proposed: 'text-[#667987] dark:text-slate-400',
    in_progress: 'text-[#176B87] dark:text-sky-400',
    verified_closed: 'text-[#287A59] dark:text-emerald-400',
  };
  const labels: Record<InterventionStatus, string> = {
    proposed: 'Proposed',
    in_progress: 'In Progress',
    verified_closed: 'Verified Closed',
  };
  return <span className={`font-semibold ${styles[status]}`}>{labels[status]}</span>;
};

export const ClustersView: React.FC<ClustersViewProps> = ({
  clusters,
  selectedClusterId,
  onSelectCluster,
  actorRole,
  clusterOverviewContract,
  onSubmitReview,
  onUpdateInterventionStatus,
  onGenerateBrief,
}) => {
  const { language, translateDynamicText } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewDecision>('all');

  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [interventionNoteDraft, setInterventionNoteDraft] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [translatedHypothesis, setTranslatedHypothesis] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);

  const departments = useMemo(
    () => Array.from(new Set(clusters.map((c) => c.department))),
    [clusters]
  );

  const filteredClusters = useMemo(() => {
    return clusters.filter((c) => {
      if (departmentFilter !== 'all' && c.department !== departmentFilter) {
        return false;
      }
      if (reviewFilter !== 'all' && c.reviewDecision !== reviewFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          c.title.toLowerCase().includes(q) ||
          c.clusterCode.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.affectedBlocks.some((b) => b.toLowerCase().includes(q)) ||
          c.rootCauseHypothesis.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [clusters, departmentFilter, reviewFilter, searchQuery]);

  const activeCluster =
    filteredClusters.find((c) => c.id === selectedClusterId) ??
    filteredClusters[0] ??
    clusters[0];

  const signalContributions = useMemo(() => {
    if (!activeCluster) return [];
    const baseWeights = [42, 31, 18, 9];
    return activeCluster.explainableSignals.map((sig, i) => ({
      signal: sig,
      weightPct: baseWeights[i] ?? Math.max(5, Math.round(100 / Math.max(1, activeCluster.explainableSignals.length))),
    }));
  }, [activeCluster]);

  const handleReview = async (decision: ReviewDecision) => {
    if (!activeCluster) return;
    setErrorMsg(null);
    setBusyAction(`review-${decision}`);
    try {
      await onSubmitReview(
        activeCluster.id,
        decision,
        feedbackDraft || activeCluster.officerFeedbackNote
      );
      setFeedbackDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save officer review.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleInterventionStatus = async (status: InterventionStatus) => {
    if (!activeCluster) return;
    setErrorMsg(null);
    setBusyAction(`int-${status}`);
    try {
      await onUpdateInterventionStatus(
        activeCluster.id,
        status,
        interventionNoteDraft || activeCluster.intervention.notes
      );
      setInterventionNoteDraft('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update intervention status.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateBrief = async () => {
    if (!activeCluster) return;
    setErrorMsg(null);
    setBusyAction('brief');
    try {
      await onGenerateBrief(
        activeCluster.id,
        feedbackDraft || activeCluster.officerFeedbackNote
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to generate preventive brief.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleTranslateCluster = async () => {
    if (!activeCluster) return;
    setTranslatingId(activeCluster.id);
    try {
      const translated = await translateDynamicText(
        `${activeCluster.title}\n\n${activeCluster.rootCauseHypothesis}\n\nRecommended Action: ${activeCluster.recommendedIntervention}`
      );
      setTranslatedHypothesis((prev) => ({ ...prev, [activeCluster.id]: translated }));
    } finally {
      setTranslatingId(null);
    }
  };

  const clusterOverviewSeries = clusterOverviewContract?.series ?? [];

  return (
    <div className="space-y-8">
      {/* Graph 7: Emerging Issue Clusters Bubble Overview */}
      {clusterOverviewContract && (
        <ChartCardFrame
          contract={clusterOverviewContract}
          empty={clusterOverviewSeries.length === 0}
          onExportCsv={() =>
            exportRowsCsv(
              'jansetu_emerging_clusters.csv',
              [
                'Cluster Code',
                'Title',
                'Department',
                'District',
                'Volume',
                'Growth %',
                'Recurrence %',
                'Confidence',
                'Review Status',
              ],
              clusterOverviewSeries.map((c) => [
                c.clusterCode,
                c.title,
                c.department,
                c.district,
                c.volume,
                c.growthRatePct,
                c.recurrenceRatePct,
                `${Math.round(c.confidenceScore * 100)}%`,
                c.reviewStatus,
              ])
            )
          }
          tableHeaders={[
            'Code',
            'Cluster Title',
            'Department',
            'Volume',
            'Growth %',
            'Recurrence %',
            'Confidence',
            'Status',
          ]}
          tableRows={clusterOverviewSeries.map((c) => [
            c.clusterCode,
            c.title,
            c.department,
            c.volume,
            `+${c.growthRatePct}%`,
            `${c.recurrenceRatePct}%`,
            `${Math.round(c.confidenceScore * 100)}%`,
            c.reviewStatus,
          ])}
        >
          <ClusterBubbleChart
            series={clusterOverviewSeries}
            onSelectCluster={(id) => onSelectCluster(id)}
          />
        </ChartCardFrame>
      )}

      {/* Filter Toolbar */}
      <div className="civic-toolbar-glass flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A6E72]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cluster, block, root cause..."
              className="w-full rounded-xl border border-[#DDD7C8] bg-white py-2 pr-3 pl-9 text-sm text-[#142A2E] placeholder:text-slate-400 focus:border-[#1B6B46] focus:outline-none focus:ring-2 focus:ring-[#1B6B46]/20 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by Department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-sm text-[#142A2E] focus:border-[#1B6B46] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        {/* Interactive Segmented Control for Review State */}
        <div className="flex items-center gap-1 self-start rounded-xl bg-[#EFECE3] p-1 dark:bg-[#0D2126] lg:self-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'accepted', label: 'Accepted' },
              { id: 'refined', label: 'Refined' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReviewFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                reviewFilter === tab.id
                  ? 'bg-white text-[#0F353A] shadow-xs dark:bg-[#1B6B46] dark:text-white'
                  : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredClusters.length === 0 ? (
        <div className="civic-card rounded-2xl p-10 text-center">
          <p className="text-sm font-semibold text-[#0F353A] dark:text-slate-100">
            No root-cause clusters match the current filters.
          </p>
          <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
            Reset the department or review status filter to inspect active pilot clusters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setDepartmentFilter('all');
              setReviewFilter('all');
            }}
            className="mt-4 rounded-xl border border-[#DDD7C8] bg-white px-4 py-2 text-xs font-semibold text-[#142A2E] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Master Cluster List */}
          <div className="space-y-3.5 lg:col-span-4">
            {filteredClusters.map((cluster) => {
              const isSelected = activeCluster?.id === cluster.id;
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => {
                    onSelectCluster(cluster.id);
                    setErrorMsg(null);
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-[#1B6B46] bg-gradient-to-br from-emerald-50/90 to-white shadow-sm dark:border-emerald-400 dark:from-emerald-950/35 dark:to-[#0D2126]'
                      : 'civic-card hover:border-[#C5BFB0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5A6E72] dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#0F353A] dark:text-slate-200">
                      {cluster.clusterCode}
                    </span>
                    <ReviewStateText decision={cluster.reviewDecision} />
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-[#0F353A] dark:text-slate-100">
                    {cluster.title}
                  </div>
                  <div className="mt-1.5 text-xs text-[#5A6E72] dark:text-slate-400">
                    {cluster.district} · {cluster.affectedBlocks.join(', ')}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#EAE5D8] pt-2.5 font-mono text-xs text-[#5A6E72] tabular-nums dark:border-[#1E3B42] dark:text-slate-400">
                    <span>{cluster.ticketCount} tickets</span>
                    <span>{cluster.nearDuplicateCount} near-dups</span>
                    <span className="font-semibold text-[#B54747] dark:text-rose-400">
                      {cluster.repeatRatePct}% reopen
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detail Workbench */}
          {activeCluster && (
            <div className="civic-card space-y-6 rounded-2xl p-6 sm:p-7 lg:col-span-8">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md border border-[#B54747]/40 bg-red-50 px-4 py-3 text-xs font-medium text-[#B54747] dark:bg-red-950/30 dark:text-rose-300"
                >
                  {errorMsg}
                </div>
              )}

              {/* Header */}
              <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#667987] dark:text-slate-400">
                  <span className="font-mono font-semibold text-[#153653] dark:text-sky-300">
                    {activeCluster.clusterCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeCluster.department}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeCluster.district} ({activeCluster.affectedBlocks.join(', ')})
                  </span>
                </div>

                <h2 className="mt-2 font-display text-xl font-semibold text-[#153653] dark:text-white">
                  {activeCluster.title}
                </h2>
                <p className="mt-1.5 text-xs font-medium text-[#667987] dark:text-slate-400">
                  Service Standard: {activeCluster.serviceStandard}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-[#667987] dark:text-slate-400">
                      Cluster Tickets
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-[#153653] tabular-nums dark:text-white">
                      {activeCluster.ticketCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#667987] dark:text-slate-400">
                      Near-Duplicates
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-[#153653] tabular-nums dark:text-white">
                      {activeCluster.nearDuplicateCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#667987] dark:text-slate-400">
                      30-Day Reopen Rate
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-[#D99A2B] tabular-nums">
                      {activeCluster.repeatRatePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#667987] dark:text-slate-400">
                      Paper SLA Closure
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-[#263746] tabular-nums dark:text-slate-200">
                      {activeCluster.paperClosureRatePct}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Graph 9: Root Cause Evidence Contribution Bars + Hypothesis */}
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F353A] dark:text-slate-100">
                      Explainable Root-Cause Hypothesis &amp; Signal Evidence (Graph 9)
                    </h3>
                    {language.code !== 'en' && (
                      <button
                        type="button"
                        disabled={translatingId === activeCluster.id}
                        onClick={() => void handleTranslateCluster()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#0F353A] transition-colors hover:bg-[#EFECE3] disabled:opacity-60 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-teal-200"
                      >
                        {translatingId === activeCluster.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Languages className="h-3.5 w-3.5 text-[#1B6B46]" />
                        )}
                        <span>Translate to {language.nativeName}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#142A2E] dark:text-slate-300">
                    {activeCluster.rootCauseHypothesis}
                  </p>
                  {translatedHypothesis[activeCluster.id] && (
                    <div className="civic-callout-warm mt-3 rounded-xl p-3.5 text-xs leading-relaxed text-[#142A2E] dark:text-slate-200">
                      <div className="mb-1 text-[11px] font-bold text-[#1B6B46] dark:text-emerald-300">
                        {language.nativeName} ({language.englishName})
                      </div>
                      <div className="whitespace-pre-wrap">
                        {translatedHypothesis[activeCluster.id]}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#E5E0D5] bg-[#FAF8F3] p-4 dark:border-[#1E3B42] dark:bg-[#0D2126]/80">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#5A6E72] dark:text-slate-400">
                    <span>RELATIVE SIGNAL CONTRIBUTION BREAKDOWN (EXPLAINABILITY)</span>
                    <span className="font-mono text-[#D9823B]">ILLUSTRATIVE HEURISTIC WEIGHTS</span>
                  </div>
                  <div className="mt-3 space-y-3">
                    {signalContributions.map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-start justify-between gap-3 text-xs">
                          <span className="text-[#142A2E] dark:text-slate-200">
                            <span className="mr-1.5 font-mono text-[#5A6E72]">0{idx + 1}.</span>
                            {item.signal}
                          </span>
                          <span className="shrink-0 font-mono font-semibold text-[#1B6B46] tabular-nums dark:text-emerald-400">
                            {item.weightPct}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E0D5] dark:bg-[#1E3B42]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0F353A] to-[#1B6B46] dark:from-teal-500 dark:to-emerald-400"
                            style={{ width: `${Math.min(100, item.weightPct * 1.8)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* De-identified Bilingual Evidence */}
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#153653] dark:text-slate-100">
                    De-Identified Grievance Evidence (Hindi / English)
                  </h3>
                  <span className="text-xs text-[#667987] dark:text-slate-400">
                    PII masked prior to review
                  </span>
                </div>

                <div className="mt-3 divide-y divide-slate-200 rounded-md border border-slate-200 bg-[#F4F7FA] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/60">
                  {activeCluster.samples.map((sample) => (
                    <div key={sample.ticketId} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#667987] dark:text-slate-400">
                        <span className="font-mono font-medium text-[#153653] dark:text-slate-200">
                          {sample.ticketId} · {sample.block} · {sample.language}
                        </span>
                        <span className="font-mono tabular-nums">
                          Reopened {sample.reopenCount}x · Group of{' '}
                          {sample.nearDuplicateGroupSize} near-dups · {sample.filedAt}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#263746] dark:text-slate-100">
                        {sample.redactedText}
                      </p>
                      <p className="mt-1.5 text-xs italic text-[#667987] dark:text-slate-400">
                        English summary: {sample.englishGloss}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Officer Feedback Loop */}
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#153653] dark:text-slate-100">
                    Officer Root-Cause Verification &amp; Feedback Loop
                  </h3>
                  <div className="text-xs text-[#667987] dark:text-slate-400">
                    Current status:{' '}
                    <ReviewStateText decision={activeCluster.reviewDecision} />
                    {activeCluster.reviewedBy && (
                      <span> · {activeCluster.reviewedBy}</span>
                    )}
                  </div>
                </div>

                {activeCluster.officerFeedbackNote && (
                  <p className="mt-2 rounded-md bg-[#F4F7FA] px-3.5 py-2.5 text-xs text-[#263746] dark:bg-slate-900 dark:text-slate-300">
                    <span className="font-medium text-[#153653] dark:text-white">
                      Recorded Officer Note:
                    </span>{' '}
                    {activeCluster.officerFeedbackNote}
                  </p>
                )}

                <div className="mt-3 space-y-3">
                  <textarea
                    rows={2}
                    value={feedbackDraft}
                    onChange={(e) => setFeedbackDraft(e.target.value)}
                    placeholder={`Add operational verification or refinement notes as ${actorRole}...`}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#263746] placeholder:text-slate-400 focus:border-[#176B87] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleReview('accepted')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6B46] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#145338] disabled:opacity-60 whitespace-nowrap"
                    >
                      {busyAction === 'review-accepted' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>Accept Root Cause</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleReview('refined')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2 text-xs font-semibold text-[#142A2E] transition-colors hover:bg-[#F7F5EE] disabled:opacity-60 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200 whitespace-nowrap"
                    >
                      {busyAction === 'review-refined' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      )}
                      <span>Refine Hypothesis</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleReview('rejected')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#B54747]/40 bg-white px-3.5 py-2 text-xs font-semibold text-[#B54747] transition-colors hover:bg-red-50 disabled:opacity-60 dark:bg-[#0D2126] dark:text-rose-400 whitespace-nowrap"
                    >
                      {busyAction === 'review-rejected' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      <span>Reject Cluster</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleGenerateBrief}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#0F353A]/30 bg-[#0F353A]/8 px-4 py-2 text-xs font-semibold text-[#0F353A] transition-colors hover:bg-[#0F353A]/15 disabled:opacity-60 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200 whitespace-nowrap"
                    >
                      {busyAction === 'brief' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      <span>Draft Bilingual Action Brief</span>
                    </button>
                  </div>
                </div>

                {activeCluster.aiPreventiveMemo && (
                  <div className="mt-4 rounded-md border border-slate-200 bg-[#F4F7FA] p-4 dark:border-slate-700 dark:bg-slate-900">
                    <div className="text-xs font-semibold text-[#153653] dark:text-slate-100">
                      Advisory Bilingual Preventive Action Brief
                    </div>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#263746] dark:text-slate-300">
                      {activeCluster.aiPreventiveMemo}
                    </pre>
                  </div>
                )}
              </div>

              {/* Preventive Intervention Action Closure Tracker */}
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#153653] dark:text-slate-100">
                    Preventive Intervention &amp; Action Closure
                  </h3>
                  <InterventionStateText status={activeCluster.intervention.status} />
                </div>

                <p className="mt-2 text-sm font-medium text-[#263746] dark:text-slate-200">
                  {activeCluster.intervention.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#667987] dark:text-slate-400">
                  {activeCluster.recommendedIntervention}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#667987] dark:text-slate-400">
                  <span>Owner: {activeCluster.intervention.ownerRole}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    Ref: {activeCluster.intervention.serviceStandardRef}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Target Due: {activeCluster.intervention.dueDate}
                  </span>
                  {activeCluster.intervention.postActionRepeatDeltaPct !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-medium text-[#287A59] tabular-nums dark:text-emerald-400">
                        Observed Repeat Delta:{' '}
                        {activeCluster.intervention.postActionRepeatDeltaPct}%
                      </span>
                    </>
                  )}
                </div>

                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={interventionNoteDraft}
                    onChange={(e) => setInterventionNoteDraft(e.target.value)}
                    placeholder={
                      activeCluster.intervention.notes ||
                      'Update field execution progress note...'
                    }
                    className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#263746] placeholder:text-slate-400 focus:border-[#176B87] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />

                  <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 shrink-0 dark:bg-slate-900">
                    {(
                      [
                        { id: 'proposed', label: 'Proposed' },
                        { id: 'in_progress', label: 'In Progress' },
                        { id: 'verified_closed', label: 'Verified Closed' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleInterventionStatus(st.id)}
                        className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          activeCluster.intervention.status === st.id
                            ? 'bg-white text-[#153653] shadow-xs dark:bg-slate-800 dark:text-white'
                            : 'text-[#667987] hover:text-[#153653] dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
