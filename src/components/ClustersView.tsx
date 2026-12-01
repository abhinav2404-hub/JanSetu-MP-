import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  Languages,
  Loader2,
  Search,
  Send,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type {
  AnalyticsContract,
  InterventionStatus,
  PriorityLevel,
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
  onOverrideClassification?: (
    clusterId: string,
    payload: {
      department: string;
      taxonomyCategory: string;
      rootCauseHypothesis: string;
      reason: string;
    }
  ) => Promise<void>;
  onCreateInterventionFromCluster?: (payload: {
    clusterId: string;
    department: string;
    district: string;
    responsibleOfficer: string;
    priority: PriorityLevel;
    title: string;
    proposedAction: string;
    verificationRequirements: string;
    expectedOutcome: string;
  }) => Promise<void>;
}

const ReviewStateText: React.FC<{ decision: ReviewDecision }> = ({ decision }) => {
  const styles: Record<ReviewDecision, string> = {
    pending: 'text-[#B45309] dark:text-amber-300',
    accepted: 'text-[#15803D] dark:text-emerald-300',
    refined: 'text-[#0B2545] dark:text-sky-300',
    rejected: 'text-[#B91C1C] dark:text-rose-400',
  };
  const labels: Record<ReviewDecision, string> = {
    pending: 'Pending Review',
    accepted: 'Accepted',
    refined: 'Refined',
    rejected: 'Rejected',
  };
  return <span className={`font-bold ${styles[decision]}`}>{labels[decision]}</span>;
};

const InterventionStateText: React.FC<{ status: InterventionStatus }> = ({ status }) => {
  const styles: Record<InterventionStatus, string> = {
    proposed: 'text-[#475569] dark:text-slate-400',
    in_progress: 'text-[#B45309] dark:text-amber-300',
    verified_closed: 'text-[#15803D] dark:text-emerald-300',
  };
  const labels: Record<InterventionStatus, string> = {
    proposed: 'Proposed',
    in_progress: 'In Progress',
    verified_closed: 'Verified Closed',
  };
  return <span className={`font-bold ${styles[status]}`}>{labels[status]}</span>;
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
  onOverrideClassification,
  onCreateInterventionFromCluster,
}) => {
  const { language, translateDynamicText } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewDecision>('all');

  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [interventionNoteDraft, setInterventionNoteDraft] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [translatedHypothesis, setTranslatedHypothesis] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);

  // Officer AI Classification Override Form
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [overrideDept, setOverrideDept] = useState('');
  const [overrideCategory, setOverrideCategory] = useState('');
  const [overrideHypothesis, setOverrideHypothesis] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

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

  useEffect(() => {
    setFeedbackDraft('');
    setInterventionNoteDraft('');
    setShowOverrideForm(false);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [activeCluster?.id]);

  const signalContributions = useMemo(() => {
    if (!activeCluster) return [];
    const baseWeights = [42, 31, 18, 9];
    return activeCluster.explainableSignals.map((sig, i) => ({
      signal: sig,
      weightPct:
        baseWeights[i] ??
        Math.max(5, Math.round(100 / Math.max(1, activeCluster.explainableSignals.length))),
    }));
  }, [activeCluster]);

  const handleReview = async (decision: ReviewDecision) => {
    if (!activeCluster) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyAction(`review-${decision}`);
    try {
      await onSubmitReview(
        activeCluster.id,
        decision,
        feedbackDraft || activeCluster.officerFeedbackNote
      );
      setFeedbackDraft('');
      setSuccessMsg(`Cluster ${activeCluster.clusterCode} marked as ${decision}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save officer review.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenOverride = () => {
    if (!activeCluster) return;
    setOverrideDept(activeCluster.department);
    setOverrideCategory(activeCluster.taxonomyCategory);
    setOverrideHypothesis(activeCluster.rootCauseHypothesis);
    setOverrideReason('');
    setShowOverrideForm((v) => !v);
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCluster || !onOverrideClassification) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyAction('override');
    try {
      await onOverrideClassification(activeCluster.id, {
        department: overrideDept,
        taxonomyCategory: overrideCategory,
        rootCauseHypothesis: overrideHypothesis,
        reason: overrideReason,
      });
      setShowOverrideForm(false);
      setSuccessMsg(
        `Human override recorded for ${activeCluster.clusterCode} and logged in Audit Ledger.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save AI override.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendToActionCenter = async () => {
    if (!activeCluster || !onCreateInterventionFromCluster) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyAction('create-intervention');
    try {
      await onCreateInterventionFromCluster({
        clusterId: activeCluster.id,
        department: activeCluster.department,
        district: activeCluster.district,
        responsibleOfficer: `${activeCluster.intervention.ownerRole} (${activeCluster.district})`,
        priority: activeCluster.suggestedPriority,
        title: activeCluster.intervention.title,
        proposedAction: activeCluster.recommendedIntervention,
        verificationRequirements: activeCluster.verificationRequirements,
        expectedOutcome: `Reduce 30-day repeat grievances by ~${activeCluster.intervention.expectedRepeatReductionPct}% in ${activeCluster.affectedBlocks.join(', ')}.`,
      });
      setSuccessMsg(
        `Preventive recommendation dispatched to Government Action Center (${activeCluster.department}).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to dispatch intervention to Action Center.'
      );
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
    setErrorMsg(null);
    setTranslatingId(activeCluster.id);
    try {
      const translated = await translateDynamicText(
        `${activeCluster.title}\n\n${activeCluster.rootCauseHypothesis}\n\nRecommended Action: ${activeCluster.recommendedIntervention}`
      );
      setTranslatedHypothesis((prev) => ({ ...prev, [activeCluster.id]: translated }));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to translate cluster summary.'
      );
    } finally {
      setTranslatingId(null);
    }
  };

  const clusterOverviewSeries = clusterOverviewContract?.series ?? [];

  return (
    <div className="space-y-8">
      {/* Emerging Issue Clusters Bubble Overview */}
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
      <div className="civic-toolbar-glass flex flex-col gap-3 rounded-xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#475569]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cluster, block, root cause..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by Department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 self-start rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-1 dark:border-[#1D3250] dark:bg-[#091322] lg:self-auto">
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
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                reviewFilter === tab.id
                  ? 'bg-[#0B2545] text-white dark:bg-[#D97706]'
                  : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredClusters.length === 0 ? (
        <div className="civic-card rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-[#0B2545] dark:text-slate-100">
            No root-cause clusters match the current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setDepartmentFilter('all');
              setReviewFilter('all');
            }}
            className="mt-4 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#FAF8F3]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Master Cluster List */}
          <div className="space-y-3 lg:col-span-4">
            {filteredClusters.map((cluster) => {
              const isSelected = activeCluster?.id === cluster.id;
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => {
                    onSelectCluster(cluster.id);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setShowOverrideForm(false);
                  }}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-l-4 border-[#0B2545] bg-white shadow-sm dark:border-[#D97706] dark:bg-[#13253F]'
                      : 'civic-card hover:border-[#0B2545]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
                    <span className="font-mono font-bold text-[#0B2545] dark:text-amber-300">
                      {cluster.clusterCode}
                    </span>
                    <ReviewStateText decision={cluster.reviewDecision} />
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-[#0B2545] dark:text-slate-100">
                    {cluster.title}
                  </div>
                  <div className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                    {cluster.district} · {cluster.affectedBlocks.join(', ')}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E2DDD2] pt-2.5 font-mono text-[11px] text-[#475569] tabular-nums dark:border-[#1D3250] dark:text-slate-400">
                    <span>{cluster.ticketCount} tickets</span>
                    <span>{Math.round(cluster.confidenceScore * 100)}% conf.</span>
                    <span className="font-bold text-[#B91C1C] dark:text-rose-400">
                      {cluster.repeatRatePct}% reopen
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detail Workbench: Modules C & F */}
          {activeCluster && (
            <div className="civic-card space-y-6 rounded-xl p-6 sm:p-7 lg:col-span-8">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-[#B91C1C] dark:bg-red-950/30 dark:text-rose-300"
                >
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#15803D] dark:bg-emerald-950/30 dark:text-emerald-300">
                  {successMsg}
                </div>
              )}

              {/* Header */}
              <div className="border-b border-[#E2DDD2] pb-5 dark:border-[#1D3250]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#0B2545] dark:text-amber-300">
                      {activeCluster.clusterCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                      {activeCluster.department}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeCluster.district} ({activeCluster.affectedBlocks.join(', ')})
                    </span>
                  </div>

                  <span className="font-mono text-xs font-bold text-[#15803D] dark:text-emerald-300">
                    AI Confidence: {Math.round(activeCluster.confidenceScore * 100)}%
                  </span>
                </div>

                <h2 className="mt-2 font-display text-xl font-extrabold text-[#0B2545] dark:text-white">
                  {activeCluster.title}
                </h2>
                <p className="mt-1 text-xs font-medium text-[#475569] dark:text-slate-400">
                  Taxonomy: {activeCluster.taxonomyCategory} · Service Standard:{' '}
                  {activeCluster.serviceStandard}
                </p>

                {activeCluster.overriddenClassification && (
                  <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <span className="font-bold">Officer Override Applied</span> by{' '}
                    {activeCluster.overriddenClassification.overriddenBy} · Reason:{' '}
                    {activeCluster.overriddenClassification.reason}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#E2DDD2] pt-4 dark:border-[#1D3250] sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-[#475569] dark:text-slate-400">
                      Cluster Tickets
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#0B2545] tabular-nums dark:text-white">
                      {activeCluster.ticketCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#475569] dark:text-slate-400">
                      Near-Duplicates
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#0B2545] tabular-nums dark:text-white">
                      {activeCluster.nearDuplicateCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#475569] dark:text-slate-400">
                      30-Day Reopen Rate
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#B91C1C] tabular-nums dark:text-rose-400">
                      {activeCluster.repeatRatePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#475569] dark:text-slate-400">
                      Paper SLA Closure
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#0F172A] tabular-nums dark:text-slate-200">
                      {activeCluster.paperClosureRatePct}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Root Cause Hypothesis, Evidence Signals & Alternative Explanations */}
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0B2545] dark:text-slate-100">
                      Module C · Root-Cause Hypothesis &amp; Supporting Evidence
                    </h3>
                    <div className="flex items-center gap-2">
                      {onOverrideClassification && (
                        <button
                          type="button"
                          onClick={handleOpenOverride}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D97706]/50 bg-amber-50 px-3 py-1.5 text-xs font-bold text-[#B45309] hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Override AI Classification</span>
                        </button>
                      )}
                      {language.code !== 'en' && (
                        <button
                          type="button"
                          disabled={translatingId === activeCluster.id}
                          onClick={() => void handleTranslateCluster()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-[#EFECE3] disabled:opacity-60"
                        >
                          {translatingId === activeCluster.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Languages className="h-3.5 w-3.5 text-[#15803D]" />
                          )}
                          <span>Translate to {language.nativeName}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#0F172A] dark:text-slate-200">
                    {activeCluster.rootCauseHypothesis}
                  </p>
                  {translatedHypothesis[activeCluster.id] && (
                    <div className="civic-callout-warm mt-3 rounded-lg p-3.5 text-xs leading-relaxed text-[#0F172A] dark:text-slate-200">
                      <div className="mb-1 text-[11px] font-bold text-[#15803D] dark:text-emerald-300">
                        {language.nativeName} ({language.englishName})
                      </div>
                      <div className="whitespace-pre-wrap">
                        {translatedHypothesis[activeCluster.id]}
                      </div>
                    </div>
                  )}
                </div>

                {/* Officer Override Form */}
                {showOverrideForm && (
                  <form
                    onSubmit={handleSaveOverride}
                    className="space-y-3 rounded-xl border border-[#D97706]/50 bg-[#FAF8F3] p-4 dark:border-amber-700/60 dark:bg-[#13253F]"
                  >
                    <div className="text-xs font-bold text-[#0B2545] dark:text-amber-300">
                      Human Classification &amp; Root-Cause Override (Audited as HUMAN_OVERRIDE)
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Responsible Department
                        </label>
                        <input
                          type="text"
                          required
                          value={overrideDept}
                          onChange={(e) => setOverrideDept(e.target.value)}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          Taxonomy Category
                        </label>
                        <input
                          type="text"
                          required
                          value={overrideCategory}
                          onChange={(e) => setOverrideCategory(e.target.value)}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">
                        Corrected Root-Cause Hypothesis
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={overrideHypothesis}
                        onChange={(e) => setOverrideHypothesis(e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">
                        Officer Override Justification
                      </label>
                      <input
                        type="text"
                        required
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="e.g., Field inspection showed supply timing rather than pump failure..."
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowOverrideForm(false)}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busyAction === 'override'}
                        className="rounded-lg bg-[#0B2545] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#13315C] disabled:opacity-50"
                      >
                        {busyAction === 'override' ? 'Saving...' : 'Commit Override'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Signal Contribution Breakdown */}
                <div className="rounded-xl border border-[#E2DDD2] bg-[#FAF8F3] p-4 dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#475569] dark:text-slate-400">
                    <span>EVIDENCE SIGNAL CONTRIBUTION</span>
                    <span className="font-mono text-[#B45309] dark:text-amber-300">
                      AI CONFIDENCE: {Math.round(activeCluster.confidenceScore * 100)}%
                    </span>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {signalContributions.map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-start justify-between gap-3 text-xs">
                          <span className="text-[#0F172A] dark:text-slate-200">
                            <span className="mr-1.5 font-mono text-[#64748B]">0{idx + 1}.</span>
                            {item.signal}
                          </span>
                          <span className="shrink-0 font-mono font-bold text-[#0B2545] tabular-nums dark:text-amber-300">
                            {item.weightPct}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded bg-[#E2DDD2] dark:bg-[#1D3250]">
                          <div
                            className="h-full bg-[#0B2545] dark:bg-[#D97706]"
                            style={{ width: `${Math.min(100, item.weightPct * 1.8)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Alternative Explanations */}
                {activeCluster.alternativeExplanations &&
                  activeCluster.alternativeExplanations.length > 0 && (
                    <div className="rounded-xl border border-[#E2DDD2] bg-white p-4 dark:border-[#1D3250] dark:bg-[#0F1D32]">
                      <div className="text-[11px] font-bold tracking-wider text-[#0B2545] uppercase dark:text-amber-300">
                        Alternative Explanations Evaluated (Competing Hypotheses)
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                        {activeCluster.alternativeExplanations.map((alt, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 text-xs dark:border-[#1D3250] dark:bg-[#091322]"
                          >
                            <div className="flex items-center justify-between gap-2 font-bold text-[#0B2545] dark:text-white">
                              <span>{alt.hypothesis}</span>
                              <span className="font-mono text-[#B45309] tabular-nums dark:text-amber-300">
                                {alt.likelihoodPct}%
                              </span>
                            </div>
                            <p className="mt-1 leading-relaxed text-[#475569] dark:text-slate-400">
                              {alt.reason}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {/* Module F: Structured AI Recommendation Center */}
              <div className="rounded-xl border-2 border-[#0B2545]/25 bg-[#FAF8F3] p-5 dark:border-[#243C61] dark:bg-[#091322]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
                  <div>
                    <div className="font-mono text-[10px] font-bold text-[#B45309] uppercase dark:text-amber-300">
                      Module F · AI Preventive Recommendation Specification
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[#0B2545] dark:text-white">
                      {activeCluster.intervention.title}
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold uppercase ${
                      activeCluster.suggestedPriority === 'critical'
                        ? 'text-[#B91C1C]'
                        : activeCluster.suggestedPriority === 'high'
                          ? 'text-[#B45309]'
                          : 'text-[#0B2545] dark:text-sky-300'
                    }`}
                  >
                    Priority: {activeCluster.suggestedPriority}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-bold text-[#475569] dark:text-slate-400">
                      Responsible Department
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#0B2545] dark:text-white">
                      {activeCluster.department} ({activeCluster.intervention.ownerRole})
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold text-[#475569] dark:text-slate-400">
                      Expected Outcome
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#15803D] dark:text-emerald-300">
                      Estimated -{activeCluster.intervention.expectedRepeatReductionPct}% 30-day repeat complaints
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-bold text-[#475569] dark:text-slate-400">
                      Recommended Preventive Action
                    </dt>
                    <dd className="mt-0.5 leading-relaxed text-[#0F172A] dark:text-slate-200">
                      {activeCluster.recommendedIntervention}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-bold text-[#475569] dark:text-slate-400">
                      Verification Requirements (Before Closure Sign-Off)
                    </dt>
                    <dd className="mt-0.5 leading-relaxed text-[#0F172A] dark:text-slate-200">
                      {activeCluster.verificationRequirements}
                    </dd>
                  </div>
                </dl>

                {onCreateInterventionFromCluster && (
                  <div className="mt-4 flex justify-end border-t border-[#E2DDD2] pt-3 dark:border-[#1D3250]">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleSendToActionCenter()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-[#13315C] disabled:opacity-50 dark:bg-[#15803D]"
                    >
                      {busyAction === 'create-intervention' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>Approve &amp; Assign to Government Action Center</span>
                    </button>
                  </div>
                )}
              </div>

              {/* De-identified Bilingual Evidence */}
              <div className="border-t border-[#E2DDD2] pt-5 dark:border-[#1D3250]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#0B2545] dark:text-slate-100">
                    De-Identified Grievance Evidence (Hindi / English)
                  </h3>
                  <span className="text-xs text-[#475569] dark:text-slate-400">
                    PII masked prior to review
                  </span>
                </div>

                <div className="mt-3 divide-y divide-[#E2DDD2] rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] dark:divide-[#1D3250] dark:border-[#1D3250] dark:bg-[#091322]">
                  {activeCluster.samples.map((sample) => (
                    <div key={sample.ticketId} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
                        <span className="font-mono font-bold text-[#0B2545] dark:text-slate-200">
                          {sample.ticketId} · {sample.block} · {sample.language}
                        </span>
                        <span className="font-mono tabular-nums">
                          Reopened {sample.reopenCount}x · Group of{' '}
                          {sample.nearDuplicateGroupSize} near-dups · {sample.filedAt}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                        {sample.redactedText}
                      </p>
                      <p className="mt-1.5 text-xs italic text-[#475569] dark:text-slate-400">
                        English summary: {sample.englishGloss}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Officer Verification & Feedback Loop */}
              <div className="border-t border-[#E2DDD2] pt-5 dark:border-[#1D3250]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0B2545] dark:text-slate-100">
                    Officer Root-Cause Verification &amp; Feedback Loop
                  </h3>
                  <div className="text-xs text-[#475569] dark:text-slate-400">
                    Current status:{' '}
                    <ReviewStateText decision={activeCluster.reviewDecision} />
                    {activeCluster.reviewedBy && (
                      <span> · {activeCluster.reviewedBy}</span>
                    )}
                  </div>
                </div>

                {activeCluster.officerFeedbackNote && (
                  <p className="mt-2 rounded-lg bg-[#FAF8F3] px-3.5 py-2.5 text-xs text-[#0F172A] dark:bg-[#091322] dark:text-slate-300">
                    <span className="font-bold text-[#0B2545] dark:text-white">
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
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-100"
                  />

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleReview('accepted')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-bold text-[#0B2545] transition-colors hover:bg-[#FAF8F3] disabled:opacity-60 dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200 whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-[#B91C1C] transition-colors hover:bg-red-50 disabled:opacity-60 dark:bg-[#091322] dark:text-rose-400 whitespace-nowrap"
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
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#0B2545]/30 bg-[#FAF8F3] px-4 py-2 text-xs font-bold text-[#0B2545] transition-colors hover:bg-[#EFECE3] disabled:opacity-60 dark:border-amber-400/40 dark:bg-[#13253F] dark:text-amber-300 whitespace-nowrap"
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
                  <div className="mt-4 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-4 dark:border-[#1D3250] dark:bg-[#091322]">
                    <div className="text-xs font-bold text-[#0B2545] dark:text-slate-100">
                      Advisory Bilingual Preventive Action Brief
                    </div>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#0F172A] dark:text-slate-300">
                      {activeCluster.aiPreventiveMemo}
                    </pre>
                  </div>
                )}
              </div>

              {/* Quick Cluster-Level Intervention Status */}
              <div className="border-t border-[#E2DDD2] pt-5 dark:border-[#1D3250]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0B2545] dark:text-slate-100">
                    Cluster Quick Status Update
                  </h3>
                  <InterventionStateText status={activeCluster.intervention.status} />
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
                    className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-100"
                  />

                  <div className="flex items-center gap-1 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-1 shrink-0 dark:border-[#1D3250] dark:bg-[#091322]">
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
                        className={`rounded px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          activeCluster.intervention.status === st.id
                            ? 'bg-[#0B2545] text-white dark:bg-[#D97706]'
                            : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-400 dark:hover:text-white'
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
