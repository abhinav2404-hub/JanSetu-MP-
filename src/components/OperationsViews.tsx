import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import type {
  AlertLifecycleStatus,
  AnalyticsContract,
  GovernanceAlertRecord,
  InterventionLifecycleStatus,
  InterventionMilestone,
  PreventiveInterventionRecord,
} from '../types/grievance';
import { ChartCardFrame, exportRowsCsv } from './AnalyticsCharts';
import { OutcomeAfterArt, OutcomeBeforeArt } from './CivicBrandArt';

const ALERT_STATUSES: AlertLifecycleStatus[] = [
  'new',
  'triaged',
  'assigned',
  'under_review',
  'action_recommended',
  'monitoring',
  'closed_validated',
  'closed_not_actionable',
];

const INTERVENTION_STATUSES: InterventionLifecycleStatus[] = [
  'proposed',
  'pending_approval',
  'approved',
  'in_progress',
  'completed',
  'evaluated',
  'rejected',
  'cancelled',
];

export const AlertsView: React.FC<{
  alerts: GovernanceAlertRecord[];
  matrixContract?: AnalyticsContract<
    Array<{
      id: string;
      alertCode: string;
      title: string;
      potentialImpact: string;
      impactScore: number;
      confidenceScore: number;
      volume: number;
      status: string;
      assignedOfficer: string;
    }>
  >;
  onTransitionAlert: (params: {
    id: string;
    status: AlertLifecycleStatus;
    assignedOfficer?: string;
    comment: string;
  }) => Promise<void>;
  onInspectCluster: (clusterId: string) => void;
}> = ({ alerts, matrixContract, onTransitionAlert, onInspectCluster }) => {
  const [selectedId, setSelectedId] = useState(alerts[0]?.id ?? '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [comment, setComment] = useState('');
  const [officerDraft, setOfficerDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = alerts.filter((a) => statusFilter === 'all' || a.status === statusFilter);
  const active = filtered.find((a) => a.id === selectedId) ?? filtered[0] ?? alerts[0];

  const handleTransition = async (nextStatus: AlertLifecycleStatus) => {
    if (!active) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onTransitionAlert({
        id: active.id,
        status: nextStatus,
        assignedOfficer: officerDraft.trim() || undefined,
        comment: comment.trim() || `Transitioned to ${nextStatus.replace(/_/g, ' ')}`,
      });
      setComment('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update alert.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Graph 8: Impact vs Evidence Confidence Matrix */}
      <ChartCardFrame
        contract={matrixContract}
        tableHeaders={['Alert Code', 'Title', 'Impact', 'Evidence Conf %', 'Volume', 'Status', 'Officer']}
        tableRows={alerts.map((a) => [
          a.alertCode,
          a.title,
          a.potentialImpact.toUpperCase(),
          `${Math.round(a.confidenceScore * 100)}%`,
          a.affectedVolume,
          a.status.replace(/_/g, ' '),
          a.assignedOfficer,
        ])}
        onExportCsv={() =>
          exportRowsCsv(
            'jansetu_alert_priority_matrix.csv',
            ['Alert Code', 'Title', 'Impact', 'Confidence %', 'Volume', 'Status', 'Assigned Officer'],
            alerts.map((a) => [
              a.alertCode,
              a.title,
              a.potentialImpact,
              Math.round(a.confidenceScore * 100),
              a.affectedVolume,
              a.status,
              a.assignedOfficer,
            ])
          )
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <svg viewBox="0 0 420 210" className="h-52 w-full rounded border border-slate-100 bg-[#F4F7FA] dark:border-slate-800 dark:bg-slate-900/70">
            <line x1="48" y1="180" x2="395" y2="180" stroke="#94a3b8" />
            <line x1="48" y1="20" x2="48" y2="180" stroke="#94a3b8" />
            <line x1="220" y1="20" x2="220" y2="180" stroke="#cbd5e1" strokeDasharray="3 3" />
            <line x1="48" y1="100" x2="395" y2="100" stroke="#cbd5e1" strokeDasharray="3 3" />
            <text x="220" y="198" textAnchor="middle" className="fill-[#667987] text-[10px]">
              Evidence Confidence (%) — Separate from Severity
            </text>
            <text x="16" y="100" textAnchor="middle" transform="rotate(-90 16 100)" className="fill-[#667987] text-[10px]">
              Potential Impact
            </text>
            {alerts.map((a) => {
              const cx = 48 + a.confidenceScore * 320;
              const cy = a.potentialImpact === 'high' ? 45 : a.potentialImpact === 'medium' ? 105 : 155;
              const fill = a.potentialImpact === 'high' ? '#B54747' : a.potentialImpact === 'medium' ? '#D99A2B' : '#176B87';
              return (
                <g key={a.id} onClick={() => setSelectedId(a.id)} className="cursor-pointer">
                  <circle cx={cx} cy={cy} r={Math.max(8, Math.min(18, a.affectedVolume / 12))} fill={fill} fillOpacity={0.82} stroke="#fff" strokeWidth="1.5" />
                  <text x={cx} y={cy + 3} textAnchor="middle" className="pointer-events-none fill-white font-mono text-[8px] font-semibold">
                    {a.alertCode.replace('ALT-', '')}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="space-y-2 text-xs text-[#667987] dark:text-slate-400">
            <p className="font-semibold text-[#153653] dark:text-slate-200">
              Severity and Evidence Confidence Kept Independent
            </p>
            <p>
              High potential impact indicates citizen service disruption scope, while confidence reflects evidence coverage across de-identified records. Officers may request more evidence before recommending action.
            </p>
            <div className="pt-2 space-y-1.5">
              {alerts.map((a) => (
                <div key={a.id} className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span>{a.alertCode} ({a.potentialImpact})</span>
                  <span>Conf {Math.round(a.confidenceScore * 100)}% · Cov {a.evidenceCoveragePct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ChartCardFrame>

      {/* Alert Queue & Review Workbench */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="space-y-3.5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0F353A] dark:text-slate-100">
              Alert Lifecycle Queue ({filtered.length})
            </h3>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#DDD7C8] bg-white px-2.5 py-1 text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
            >
              <option value="all">All Statuses</option>
              {ALERT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          {filtered.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedId(a.id)}
              className={`w-full rounded-2xl border p-4 text-left transition-all ${
                active?.id === a.id
                  ? 'border-[#1B6B46] bg-gradient-to-br from-emerald-50/90 to-white shadow-sm dark:border-emerald-400 dark:from-emerald-950/35 dark:to-[#0D2126]'
                  : 'civic-card hover:border-[#C5BFB0]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-[#5A6E72] dark:text-slate-400">
                <span>{a.alertCode} · {a.district}</span>
                <span className="uppercase">{a.status.replace(/_/g, ' ')}</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#0F353A] dark:text-slate-100">
                {a.title}
              </div>
              <div className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
                {a.department} · {a.affectedVolume} affected
              </div>
            </button>
          ))}
        </div>

        {active && (
          <div className="civic-card space-y-5 rounded-2xl p-6 sm:p-7 lg:col-span-7">
            {errorMsg && (
              <div className="rounded border border-[#B54747]/40 bg-red-50 px-3 py-2 text-xs text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-[#667987] dark:text-slate-400">
                <span className="font-mono">{active.alertCode} · Due {active.dueDate}</span>
                <button
                  type="button"
                  onClick={() => onInspectCluster(active.clusterId)}
                  className="font-medium text-[#176B87] hover:underline dark:text-sky-400"
                >
                  Open Root Cause Evidence
                </button>
              </div>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-[#153653] dark:text-slate-100">
                {active.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#263746] dark:text-slate-300">
                {active.description}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-[#667987] dark:text-slate-400">Impact: </span>
                  <span className="font-semibold uppercase text-[#B54747]">{active.potentialImpact}</span>
                </div>
                <div>
                  <span className="text-[#667987] dark:text-slate-400">Confidence: </span>
                  <span className="font-semibold">{Math.round(active.confidenceScore * 100)}%</span>
                </div>
                <div>
                  <span className="text-[#667987] dark:text-slate-400">Assigned: </span>
                  <span className="font-sans">{active.assignedOfficer}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={officerDraft}
                  onChange={(e) => setOfficerDraft(e.target.value)}
                  placeholder="Reassign officer (optional)..."
                  className="rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add review comment for audit log..."
                  className="rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {ALERT_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleTransition(st)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      active.status === st
                        ? 'border-[#0F353A] bg-[#0F353A] text-white dark:border-[#1B6B46] dark:bg-[#1B6B46]'
                        : 'border-[#DDD7C8] bg-white text-[#142A2E] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200'
                    }`}
                  >
                    {busy ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : null}
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="text-xs font-semibold text-[#153653] dark:text-slate-200">
                Alert Review History
              </div>
              <div className="mt-2 space-y-2">
                {active.reviewHistory.map((h, i) => (
                  <div key={i} className="rounded bg-[#F4F7FA] p-2.5 text-xs dark:bg-slate-900">
                    <div className="flex justify-between font-mono text-[11px] text-[#667987] dark:text-slate-400">
                      <span>{h.actor} · {h.action}</span>
                      <span>{h.timestamp}</span>
                    </div>
                    <p className="mt-1 text-[#263746] dark:text-slate-300">{h.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const InterventionsView: React.FC<{
  interventions: PreventiveInterventionRecord[];
  funnelContract?: AnalyticsContract<Array<{ stage: string; count: number }>>;
  onTransitionIntervention: (params: {
    id: string;
    approvalStatus?: InterventionLifecycleStatus;
    milestones?: InterventionMilestone[];
    actualOutcome?: string;
  }) => Promise<void>;
}> = ({ interventions, funnelContract, onTransitionIntervention }) => {
  const [selectedId, setSelectedId] = useState(interventions[0]?.id ?? '');
  const [outcomeNote, setOutcomeNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const active = interventions.find((i) => i.id === selectedId) ?? interventions[0];
  const funnelSeries = funnelContract?.series ?? [];
  const maxFunnel = Math.max(1, ...funnelSeries.map((f) => f.count));

  const toggleMilestone = async (mId: string) => {
    if (!active) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = active.milestones.map((m) =>
        m.id === mId ? { ...m, completed: !m.completed } : m
      );
      await onTransitionIntervention({ id: active.id, milestones: updated });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update milestones.');
    } finally {
      setBusy(false);
    }
  };

  const changeApproval = async (status: InterventionLifecycleStatus) => {
    if (!active) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onTransitionIntervention({
        id: active.id,
        approvalStatus: status,
        actualOutcome: outcomeNote.trim() || undefined,
      });
      setOutcomeNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action denied or failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Graph 12: Intervention Progress Funnel */}
      <ChartCardFrame
        contract={funnelContract}
        tableHeaders={['Stage', 'Count']}
        tableRows={funnelSeries.map((f) => [f.stage, f.count])}
      >
        <div className="space-y-2.5">
          {funnelSeries.map((stage) => (
            <div key={stage.stage} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#142A2E] dark:text-slate-200">
                  {stage.stage}
                </span>
                <span className="font-mono tabular-nums text-[#5A6E72] dark:text-slate-400">
                  {stage.count}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#EFECE3] dark:bg-[#1E3B42]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0F353A] to-[#1B6B46]"
                  style={{ width: `${(stage.count / maxFunnel) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartCardFrame>

      {/* Intervention Registry & Approval Controls */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="space-y-3.5 lg:col-span-5">
          {interventions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full rounded-2xl border p-4 text-left transition-all ${
                active?.id === item.id
                  ? 'border-[#1B6B46] bg-gradient-to-br from-emerald-50/90 to-white shadow-sm dark:border-emerald-400 dark:from-emerald-950/35 dark:to-[#0D2126]'
                  : 'civic-card hover:border-[#C5BFB0]'
              }`}
            >
              <div className="flex justify-between font-mono text-[11px] text-[#5A6E72] dark:text-slate-400">
                <span>{item.interventionCode} · {item.district}</span>
                <span className="uppercase">{item.approvalStatus.replace(/_/g, ' ')}</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#0F353A] dark:text-slate-100">
                {item.title}
              </div>
              <div className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
                Owner: {item.responsibleOfficer}
              </div>
            </button>
          ))}
        </div>

        {active && (
          <div className="civic-card space-y-5 rounded-2xl p-6 sm:p-7 lg:col-span-7">
            {errorMsg && (
              <div className="rounded border border-[#B54747]/40 bg-red-50 px-3 py-2 text-xs text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="text-xs font-mono text-[#667987] dark:text-slate-400">
                {active.interventionCode} · Start {active.startDate} · Due {active.dueDate}
              </div>
              <h3 className="mt-1 font-display text-lg font-semibold text-[#153653] dark:text-slate-100">
                {active.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#263746] dark:text-slate-300">
                {active.proposedAction}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#153653] dark:text-slate-200">
                Execution Milestones
              </h4>
              <div className="mt-2 space-y-2">
                {active.milestones.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={m.completed}
                        disabled={busy}
                        onChange={() => void toggleMilestone(m.id)}
                        className="h-4 w-4 accent-[#287A59]"
                      />
                      <span className={m.completed ? 'line-through text-[#667987]' : 'text-[#263746] dark:text-slate-200'}>
                        {m.title}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#667987]">{m.dueDate}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="text-xs font-semibold text-[#153653] dark:text-slate-200">
                Authorised Human Approval &amp; Lifecycle Controls
              </div>
              <input
                type="text"
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="Update observed implementation outcome..."
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              />
              <div className="flex flex-wrap gap-2">
                {INTERVENTION_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() => void changeApproval(st)}
                    className={`rounded border px-2.5 py-1.5 text-xs font-medium capitalize ${
                      active.approvalStatus === st
                        ? 'border-[#287A59] bg-[#287A59] text-white'
                        : 'border-slate-300 bg-white text-[#263746] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const OutcomesView: React.FC<{
  interventions: PreventiveInterventionRecord[];
  outcomesContract?: AnalyticsContract<
    Array<{
      interventionCode: string;
      title: string;
      department: string;
      approvalStatus: string;
      baselineRepeatPct: number;
      postRepeatPct: number;
      baselineReopenPct: number;
      postReopenPct: number;
      baselineResolutionDays: number;
      postResolutionDays: number;
    }>
  >;
  onOpenReports?: () => void;
}> = ({ interventions, outcomesContract, onOpenReports }) => {
  const leadIntervention = interventions[0];
  return (
    <div className="space-y-8">
      {/* Visual Before / After Outcome Summary Card */}
      <section className="civic-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold text-[#0F353A] dark:text-white">
            Outcome Review
          </h2>
          {onOpenReports && (
            <button
              type="button"
              onClick={onOpenReports}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0F353A] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-teal-200"
            >
              <span>View Report</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#1B6B46] dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Intervention pilot review recorded — {leadIntervention?.title ?? 'Preventive maintenance cycle'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 items-center gap-4 md:grid-cols-11">
          <div className="flex items-center gap-3.5 rounded-xl border border-[#E5E0D5] bg-[#FAF8F3] p-4 dark:border-[#1E3B42] dark:bg-[#0D2126] md:col-span-5">
            <img
              src="/images/outcome_before.png"
              alt="Drainage issue before intervention"
              className="h-16 w-20 shrink-0 rounded-lg object-cover shadow-xs border border-amber-300/40"
            />
            <div>
              <div className="text-xs font-bold text-[#0F353A] dark:text-white">Before</div>
              <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
                Recurring drainage &amp; road overflow reported across {leadIntervention?.district ?? 'pilot blocks'} (
                {leadIntervention?.baselineRepeatPct ?? 26}% repeat rate)
              </p>
            </div>
          </div>

          <div className="hidden justify-center text-[#5A6E72] md:flex md:col-span-1">
            <ArrowRight className="h-5 w-5" />
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-800/50 dark:bg-emerald-950/20 md:col-span-5">
            <img
              src="/images/outcome_after.png"
              alt="Drainage issue resolved and area restored"
              className="h-16 w-20 shrink-0 rounded-lg object-cover shadow-xs border border-emerald-400/40"
            />
            <div>
              <div className="text-xs font-bold text-[#1B6B46] dark:text-emerald-300">After</div>
              <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
                Sub-surface culvert cleared &amp; roadway paved (
                {leadIntervention?.postRepeatPct ?? 17}% post-action repeat)
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="civic-callout-warm flex items-start gap-3 rounded-2xl p-4 text-xs text-[#142A2E] dark:text-slate-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D9823B]" />
        <div>
          <span className="font-bold text-[#0F353A] dark:text-teal-100">
            Non-Causality Evaluation Notice:
          </span>{' '}
          Before-and-after comparisons summarize observational shifts in repeat rate, reopen rate, and resolution time on synthetic demo records. They do not establish strict statistical causality without a formal controlled trial.
        </div>
      </div>

      {/* Graph 13: Paired Before & After Comparison */}
      <ChartCardFrame
        contract={outcomesContract}
        tableHeaders={[
          'Intervention',
          'Baseline Repeat %',
          'Post Repeat %',
          'Baseline Reopen %',
          'Post Reopen %',
          'Baseline Days',
          'Post Days',
        ]}
        tableRows={interventions.map((i) => [
          i.interventionCode,
          `${i.baselineRepeatPct}%`,
          `${i.postRepeatPct}%`,
          `${i.baselineReopenPct}%`,
          `${i.postReopenPct}%`,
          i.baselineResolutionDays,
          i.postResolutionDays,
        ])}
        onExportCsv={() =>
          exportRowsCsv(
            'jansetu_outcome_tracking.csv',
            ['Code', 'Title', 'BaselineRepeat%', 'PostRepeat%', 'BaselineReopen%', 'PostReopen%', 'BaselineDays', 'PostDays'],
            interventions.map((i) => [
              i.interventionCode,
              i.title,
              i.baselineRepeatPct,
              i.postRepeatPct,
              i.baselineReopenPct,
              i.postReopenPct,
              i.baselineResolutionDays,
              i.postResolutionDays,
            ])
          )
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {interventions.map((i) => {
            const relChange =
              i.baselineRepeatPct > 0
                ? (((i.postRepeatPct - i.baselineRepeatPct) / i.baselineRepeatPct) * 100).toFixed(1)
                : '0.0';
            return (
              <div
                key={i.id}
                className="rounded border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#667987] dark:text-slate-400">
                    {i.interventionCode} · {i.department}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#287A59] dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {relChange}% relative
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-[#153653] dark:text-slate-100">
                  {i.title}
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between font-mono text-[11px] tabular-nums">
                      <span>Repeat Rate (Base vs Post)</span>
                      <span>
                        {i.baselineRepeatPct}% → {i.postRepeatPct}%
                      </span>
                    </div>
                    <div className="mt-1 space-y-1">
                      <div className="h-2 rounded-xs bg-slate-300" style={{ width: `${i.baselineRepeatPct * 2.4}%` }} />
                      <div className="h-2 rounded-xs bg-[#287A59]" style={{ width: `${i.postRepeatPct * 2.4}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[11px] tabular-nums">
                      <span>Reopened Rate (Base vs Post)</span>
                      <span>
                        {i.baselineReopenPct}% → {i.postReopenPct}%
                      </span>
                    </div>
                    <div className="mt-1 space-y-1">
                      <div className="h-2 rounded-xs bg-slate-300" style={{ width: `${i.baselineReopenPct * 2.4}%` }} />
                      <div className="h-2 rounded-xs bg-[#176B87]" style={{ width: `${i.postReopenPct * 2.4}%` }} />
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-[#667987] dark:text-slate-400">
                  {i.actualOutcome}
                </p>
              </div>
            );
          })}
        </div>
      </ChartCardFrame>
    </div>
  );
};
