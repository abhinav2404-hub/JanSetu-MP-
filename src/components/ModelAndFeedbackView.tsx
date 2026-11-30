import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AiModelRecord, AnalyticsContract } from '../types/grievance';
import { ChartCardFrame, exportRowsCsv } from './AnalyticsCharts';
import { AiCircuitVisual } from './CivicBrandArt';

interface ModelAndFeedbackViewProps {
  models: AiModelRecord[];
  feedbackContract?: AnalyticsContract<{
    summary: Array<{ decision: string; count: number }>;
    reasons: Array<{ reason: string; count: number }>;
  }>;
  onUpdateModel: (params: {
    id: string;
    approvalStatus?: 'approved' | 'shadow' | 'rolled_back';
    externalProcessingEnabled?: boolean;
  }) => Promise<void>;
  onExploreClusters?: () => void;
}

const INSIGHT_TABS = {
  insights: {
    heading: 'Key Findings',
    bullets: [
      'Recurring clusters in Municipal & PHE water supply correlate with 24%+ 30-day repeat filings.',
      'Rising near-duplicate volume detected across Sehore, Bhopal, and Raisen blocks.',
      'High priority preventive scope: Infrastructure & Utilities pipeline audits.',
    ],
  },
  predictions: {
    heading: '30-Day Shadow-Mode Outlook',
    bullets: [
      'Pre-monsoon drainage maintenance can reduce repeat drain-overflow clusters by ~18–26% (illustrative estimate).',
      'DTR load-balancing audits flagged 3 substations before peak summer surge.',
      'Predictions require officer review before any field allocation.',
    ],
  },
  recommendations: {
    heading: 'Recommended Preventive Actions',
    bullets: [
      'Dispatch preventive valve & leak testing crews to Ashta & Sehore clusters.',
      'Mandate photo-verified field closure checklists for repeat transformer issues.',
      'Consolidate near-duplicate tickets under single root-cause work orders.',
    ],
  },
} as const;

export const ModelAndFeedbackView: React.FC<ModelAndFeedbackViewProps> = ({
  models,
  feedbackContract,
  onUpdateModel,
  onExploreClusters,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [insightTab, setInsightTab] = useState<'insights' | 'predictions' | 'recommendations'>('insights');

  const summary = feedbackContract?.series.summary ?? [];
  const reasons = feedbackContract?.series.reasons ?? [];
  const maxSummary = Math.max(1, ...summary.map((s) => s.count));

  const handleModelAction = async (params: {
    id: string;
    approvalStatus?: 'approved' | 'shadow' | 'rolled_back';
    externalProcessingEnabled?: boolean;
  }) => {
    setBusyId(params.id);
    setErrorMsg(null);
    try {
      await onUpdateModel(params);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Model governance update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const activeInsight = INSIGHT_TABS[insightTab];

  return (
    <div className="space-y-8">
      {/* AI Insights Tabbed Spotlight Panel */}
      <section className="civic-card rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] pb-4 dark:border-[#1E3B42]">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0F353A] dark:text-white">
              AI Insights
            </h2>
            <p className="text-xs text-[#5A6E72] dark:text-slate-400">
              Explainable multilingual NLP synthesis · Human oversight required
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#EFECE3] p-1 text-xs font-semibold dark:bg-[#0A181B]">
            {(
              [
                { id: 'insights', label: 'Insights' },
                { id: 'predictions', label: 'Predictions' },
                { id: 'recommendations', label: 'Recommendations' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInsightTab(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 transition-all ${
                  insightTab === tab.id
                    ? 'bg-white text-[#0F353A] shadow-xs dark:bg-[#1B6B46] dark:text-white'
                    : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="relative flex min-h-[210px] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#123B40] via-[#0D2E32] to-[#081F23] p-6 text-white lg:col-span-5">
            <AiCircuitVisual className="h-44 w-full" />
            <div className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-teal-100 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#E4A86E]" />
              <span>De-identified Inference Only</span>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white/80 p-5 dark:border-[#1E3B42] dark:bg-[#0A181B]/70 lg:col-span-7">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
                {activeInsight.heading}
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#142A2E] dark:text-slate-300">
                {activeInsight.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1B6B46]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {onExploreClusters && (
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={onExploreClusters}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7C8] bg-white px-4 py-2 text-xs font-bold text-[#0F353A] shadow-2xs transition-colors hover:bg-[#F7F5EE] hover:text-[#1B6B46] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                >
                  <span>Explore Full Analysis</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="civic-callout-warm flex items-start gap-3 rounded-2xl p-4 text-xs text-[#142A2E] dark:text-slate-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D9823B]" />
        <div>
          <span className="font-semibold text-[#0F353A] dark:text-white">
            AI Transparency &amp; Human Oversight Guardrail:
          </span>{' '}
          All language and audio models operate on de-identified grievance text only and stay in free-tier bounded execution. Model confidence never triggers automated sanctions or ticket auto-closure, and external processing can be gated or rolled back immediately.
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#B54747]/40 bg-red-50 px-4 py-3 text-xs font-medium text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Model Governance Registry Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#153653] dark:text-slate-100">
            Registered AI Models &amp; Approval Registry ({models.length})
          </h2>
          <span className="font-mono text-xs text-[#667987] dark:text-slate-400">
            Checksummed &amp; Audit-Logged
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {models.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121D2D]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#153653] dark:text-sky-300">
                    <Bot className="h-3.5 w-3.5" />
                    {m.modelName} · {m.version}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                      m.approvalStatus === 'approved'
                        ? 'bg-emerald-50 text-[#287A59] dark:bg-emerald-950/50 dark:text-emerald-300'
                        : m.approvalStatus === 'shadow'
                          ? 'bg-amber-50 text-[#D99A2B] dark:bg-amber-950/50 dark:text-amber-300'
                          : 'bg-red-50 text-[#B54747] dark:bg-red-950/50 dark:text-rose-300'
                    }`}
                  >
                    {m.approvalStatus.replace('_', ' ')}
                  </span>
                </div>

                <div className="mt-2 font-mono text-[11px] text-[#667987] dark:text-slate-400">
                  Checksum: {m.checksum} · Last Run: {m.lastRunAt}
                </div>

                <div className="mt-3 space-y-1.5 text-xs">
                  <p className="text-[#263746] dark:text-slate-200">
                    <span className="font-semibold text-[#153653] dark:text-white">
                      Intended Use:{' '}
                    </span>
                    {m.intendedUse}
                  </p>
                  <p className="text-[#667987] dark:text-slate-400">
                    <span className="font-semibold text-[#263746] dark:text-slate-300">
                      Limitations:{' '}
                    </span>
                    {m.limitations}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded border border-slate-100 bg-[#F4F7FA] p-3 font-mono text-xs tabular-nums dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <div className="text-[10px] text-[#667987] dark:text-slate-400">Eval F1</div>
                    <div className="font-semibold text-[#153653] dark:text-white">
                      {m.evaluationMetrics.evalF1 !== undefined
                        ? m.evaluationMetrics.evalF1.toFixed(2)
                        : 'N/A (STT)'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#667987] dark:text-slate-400">Latency</div>
                    <div className="font-semibold text-[#153653] dark:text-white">
                      {m.evaluationMetrics.latencyMs} ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#667987] dark:text-slate-400">
                      PII Leaks
                    </div>
                    <div className="font-semibold text-[#287A59] dark:text-emerald-400">
                      {m.evaluationMetrics.piiLeakageIncidents}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#263746] dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={m.externalProcessingEnabled}
                    disabled={busyId === m.id}
                    onChange={() =>
                      void handleModelAction({
                        id: m.id,
                        externalProcessingEnabled: !m.externalProcessingEnabled,
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#176B87]"
                  />
                  <span>External AI Enabled</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() =>
                      void handleModelAction({ id: m.id, approvalStatus: 'approved' })
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#287A59]/40 px-2.5 py-1 text-xs font-medium text-[#287A59] hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() =>
                      void handleModelAction({ id: m.id, approvalStatus: 'rolled_back' })
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#B54747]/40 px-2.5 py-1 text-xs font-medium text-[#B54747] hover:bg-red-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-red-950/30"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Rollback
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Graph 15: Officer Feedback on AI Hypotheses */}
      <ChartCardFrame
        contract={feedbackContract}
        tableHeaders={['Review Category', 'Count']}
        tableRows={summary.map((s) => [s.decision, s.count])}
        onExportCsv={() =>
          exportRowsCsv(
            'jansetu_officer_feedback.csv',
            ['Decision Category', 'Count'],
            summary.map((s) => [s.decision, s.count])
          )
        }
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#153653] dark:text-slate-200">
              Officer Verification Decisions (Usefulness ≠ Statistical Accuracy)
            </div>
            {summary.map((row) => (
              <div key={row.decision} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#263746] dark:text-slate-300">{row.decision}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#153653] dark:text-white">
                    {row.count}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-[#176B87]"
                    style={{ width: `${(row.count / maxSummary) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#153653] dark:text-slate-200">
              Top Recorded Officer Refinement &amp; Verification Reasons
            </div>
            <div className="divide-y divide-slate-200 rounded border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {reasons.map((r) => (
                <div
                  key={r.reason}
                  className="flex items-center justify-between px-3 py-2 text-xs"
                >
                  <span className="text-[#263746] dark:text-slate-300">{r.reason}</span>
                  <span className="font-mono font-semibold text-[#176B87] tabular-nums dark:text-sky-400">
                    {r.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ChartCardFrame>
    </div>
  );
};
