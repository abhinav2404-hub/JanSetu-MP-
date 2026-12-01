import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  DataEnvironmentMode,
  EnvironmentStatePayload,
  ViewId,
} from '../types/grievance';

interface WalkthroughStep {
  step: number;
  title: string;
  targetView: ViewId;
  targetClusterId?: string;
  summary: string;
  whatToVerify: string;
}

const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    step: 1,
    title: '1. Spike Detected in Predictive Engine',
    targetView: 'predictions',
    summary:
      'JanSetu MP monitors weekly grievance volume using damped-trend Holt smoothing and z-score anomaly detection, isolating statistical surge weeks from historical baselines.',
    whatToVerify:
      'Inspect the solid navy historical line vs dashed saffron 30-day forecast, 95% confidence band, and real rolling-origin historical backtest MAE/RMSE/MAPE metrics.',
  },
  {
    step: 2,
    title: '2. Similar & Duplicate Complaints Grouped',
    targetView: 'grievances',
    summary:
      'Multilingual grievances from Hindi, Hinglish, and English channels are scrubbed for PII and clustered into duplicate complaint chains (e.g., DUP-SEH-104 in Sehore/Ashta).',
    whatToVerify:
      'Toggle the "Dups" filter and click any ticket row to inspect its NLP confidence score and full chronological grievance lifecycle timeline.',
  },
  {
    step: 3,
    title: '3. Systemic Root Cause Identified',
    targetView: 'clusters',
    targetClusterId: 'rc-phe-01',
    summary:
      'Instead of closing individual handpump complaints on paper, JanSetu surfaces the underlying systemic root cause: depleted groundwater requiring 20ft cylinder extension.',
    whatToVerify:
      'Inspect cluster RC-PHE-01 in Root Cause & AI Recs and review the paper SLA closure vs 30-day reopen gap.',
  },
  {
    step: 4,
    title: '4. Supporting Evidence & Alternative Explanations',
    targetView: 'clusters',
    targetClusterId: 'rc-phe-01',
    summary:
      'Every root-cause finding shows explicit AI confidence %, weighted signal contributions, de-identified Hindi/English evidence, and competing alternative hypotheses.',
    whatToVerify:
      'Check the Alternative Explanations cards and click "Override AI Classification" to verify officers can correct AI hypotheses with full HUMAN_OVERRIDE audit logging.',
  },
  {
    step: 5,
    title: '5. Structured AI Preventive Recommendation',
    targetView: 'clusters',
    targetClusterId: 'rc-phe-01',
    summary:
      'Module F packages each problem with responsible department, suggested priority, preventive action plan, expected repeat reduction, and field verification requirements.',
    whatToVerify:
      'Review the Module F Recommendation Specification panel and click "Approve & Assign to Government Action Center".',
  },
  {
    step: 6,
    title: '6. Human Officer Approval & Queue Review',
    targetView: 'alerts',
    summary:
      'Zero automated punishment or auto-closure: District Collectors, Department Admins, and Nodal Officers review evidence and authorize action through RBAC-enforced endpoints.',
    whatToVerify:
      'Inspect the Alert Priority Matrix (Impact vs Confidence kept separate) and Alert Review History.',
  },
  {
    step: 7,
    title: '7. 7-Step Intervention Tracker & Verification',
    targetView: 'interventions',
    summary:
      'Approved preventive measures move through all 7 accountability stages with milestones, timestamped progress history, supporting documents, and supervisor completion sign-off.',
    whatToVerify:
      'Check the 7-Step Action Center stepper bar, attach a supporting document, and inspect milestone completion tracking.',
  },
  {
    step: 8,
    title: '8. Before/After Outcomes & Immutable Audit',
    targetView: 'outcomes',
    summary:
      'Measured post-intervention repeat rates and resolution days are compared honestly against pre-action baselines, while every event is logged in the Audit Ledger.',
    whatToVerify:
      'Compare Baseline vs Post-Action Repeat % in Outcomes, then open Audit & Privacy (Module J) to filter Human Overrides and Data Access logs.',
  },
];

export const JudgeGuidedDemoModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigate: (view: ViewId, clusterId?: string) => void;
}> = ({ open, onClose, onNavigate }) => {
  const [stepIndex, setStepIndex] = useState(0);
  if (!open) return null;

  const activeStep = WALKTHROUGH_STEPS[stepIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-demo-title"
    >
      <div className="civic-card w-full max-w-2xl overflow-hidden rounded-xl shadow-2xl">
        <div className="gov-tricolor-strip h-1 w-full" />
        <div className="flex items-center justify-between border-b border-[#E2DDD2] bg-[#0B2545] px-6 py-4 text-white dark:border-[#1D3250]">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-[#F59E0B]" />
            <div>
              <h2 id="guided-demo-title" className="font-display text-base font-bold">
                JanSetu MP · Judge-Ready Preventive Governance Walkthrough
              </h2>
              <p className="text-[11px] text-slate-300">
                Step {activeStep.step} of {WALKTHROUGH_STEPS.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided demo modal"
            className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex gap-1.5">
            {WALKTHROUGH_STEPS.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Jump to walkthrough step ${s.step}`}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  idx === stepIndex
                    ? 'bg-[#D97706]'
                    : idx < stepIndex
                      ? 'bg-[#15803D]'
                      : 'bg-[#E2DDD2] dark:bg-[#1D3250]'
                }`}
              />
            ))}
          </div>

          <div className="mt-5">
            <h3 className="font-display text-lg font-extrabold text-[#0B2545] dark:text-white">
              {activeStep.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#334155] dark:text-slate-300">
              {activeStep.summary}
            </p>

            <div className="mt-4 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-4 text-xs dark:border-[#1D3250] dark:bg-[#091322]">
              <div className="font-bold text-[#0B2545] dark:text-amber-300">
                What to inspect on screen:
              </div>
              <p className="mt-1 text-[#475569] dark:text-slate-300">
                {activeStep.whatToVerify}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DDD2] pt-4 dark:border-[#1D3250]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] disabled:opacity-40 dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={stepIndex === WALKTHROUGH_STEPS.length - 1}
                onClick={() =>
                  setStepIndex((i) => Math.min(WALKTHROUGH_STEPS.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] disabled:opacity-40 dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
              >
                <span>Next Step</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onNavigate(activeStep.targetView, activeStep.targetClusterId);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-[#13315C] dark:bg-[#15803D]"
            >
              <span>Open This Module Live</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const EnvironmentControlModal: React.FC<{
  open: boolean;
  environmentState: EnvironmentStatePayload | null;
  onClose: () => void;
  onSwitchMode: (mode: DataEnvironmentMode, batchId?: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenDataLab: () => void;
}> = ({
  open,
  environmentState,
  onClose,
  onSwitchMode,
  onResetDemo,
  onOpenDataLab,
}) => {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState(
    environmentState?.availableRealDatasets[0]?.batchId ?? ''
  );

  const availableReal = environmentState?.availableRealDatasets ?? [];

  useEffect(() => {
    if (availableReal.length === 0) {
      setSelectedBatchId('');
      return;
    }
    if (!selectedBatchId || !availableReal.some((d) => d.batchId === selectedBatchId)) {
      setSelectedBatchId(
        environmentState?.activeDataset?.batchId ?? availableReal[0].batchId
      );
    }
  }, [availableReal, environmentState?.activeDataset?.batchId, open, selectedBatchId]);

  if (!open) return null;

  const mode = environmentState?.mode ?? 'demo';

  const handleModeSwitch = async (nextMode: DataEnvironmentMode) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      if (nextMode === 'real' && !selectedBatchId) {
        throw new Error('Select or upload an approved real dataset batch first.');
      }
      await onSwitchMode(nextMode, nextMode === 'real' ? selectedBatchId : undefined);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to switch data environment.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onResetDemo();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset demo scenario.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="env-control-title"
    >
      <div className="civic-card w-full max-w-xl overflow-hidden rounded-xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2DDD2] bg-[#0B2545] px-6 py-4 text-white dark:border-[#1D3250]">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#F59E0B]" />
            <h2 id="env-control-title" className="font-display text-base font-bold">
              Data Environment Separation (DEMO MODE vs REAL DATA)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close environment modal"
            className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`rounded-xl border p-4 ${
                mode === 'demo'
                  ? 'border-[#D97706] bg-amber-50/70 dark:bg-amber-950/30'
                  : 'border-[#E2DDD2] bg-white dark:border-[#1D3250] dark:bg-[#091322]'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-[#0B2545] dark:text-white">
                <span>DEMO MODE</span>
                {mode === 'demo' && <CheckCircle2 className="h-4 w-4 text-[#D97706]" />}
              </div>
              <p className="mt-1 text-[#475569] dark:text-slate-300">
                Uses curated, clearly labeled synthetic Madhya Pradesh pilot records for judge demonstrations.
              </p>
              <button
                type="button"
                disabled={busy || mode === 'demo'}
                onClick={() => void handleModeSwitch('demo')}
                className="mt-3 w-full rounded-lg border border-[#D97706] bg-white py-1.5 font-bold text-[#B45309] hover:bg-amber-50 disabled:opacity-50"
              >
                {mode === 'demo' ? 'Active Environment' : 'Switch to Demo Mode'}
              </button>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                mode === 'real'
                  ? 'border-[#15803D] bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'border-[#E2DDD2] bg-white dark:border-[#1D3250] dark:bg-[#091322]'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-[#0B2545] dark:text-white">
                <span>REAL DATA MODE</span>
                {mode === 'real' && <ShieldCheck className="h-4 w-4 text-[#15803D]" />}
              </div>
              <p className="mt-1 text-[#475569] dark:text-slate-300">
                Displays only validated CSV / Excel / JSON batches approved in the Data Quality Lab with source metadata.
              </p>
              {availableReal.length > 0 ? (
                <div className="mt-2 space-y-2">
                  <select
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-[11px]"
                  >
                    {availableReal.map((ds) => (
                      <option key={ds.batchId} value={ds.batchId}>
                        {ds.sourceName} ({ds.validRows} rows · {ds.qualityScorePct}%)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy || mode === 'real'}
                    onClick={() => void handleModeSwitch('real')}
                    className="w-full rounded-lg bg-[#15803D] py-1.5 font-bold text-white hover:bg-[#166534] disabled:opacity-50"
                  >
                    {mode === 'real' ? 'Active Environment' : 'Activate Real Data'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDataLab();
                  }}
                  className="mt-3 w-full rounded-lg border border-[#15803D] bg-white py-1.5 font-bold text-[#15803D] hover:bg-emerald-50"
                >
                  Upload &amp; Approve Real Batch →
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DDD2] pt-4 dark:border-[#1D3250]">
            <div className="text-[11px] text-[#475569] dark:text-slate-400">
              Need a clean slate? Reset all clusters, interventions, and alerts back to baseline demo defaults.
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleReset()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-bold text-[#B45309] hover:bg-amber-100 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo Scenario</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
