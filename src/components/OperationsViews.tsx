import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FileText,
  Loader2,
  Plus,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  AlertLifecycleStatus,
  AnalyticsContract,
  GovernanceAlertRecord,
  InterventionLifecycleStatus,
  InterventionMilestone,
  PreventiveInterventionRecord,
  PriorityLevel,
  RootCauseCluster,
} from '../types/grievance';
import { ChartCardFrame, exportRowsCsv } from './AnalyticsCharts';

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

const SEVEN_WORKFLOW_STEPS: Array<{
  step: number;
  label: string;
  activeAt: InterventionLifecycleStatus[];
}> = [
  {
    step: 1,
    label: '1. AI Identifies Issue',
    activeAt: ['proposed', 'pending_approval', 'approved', 'in_progress', 'completed', 'evaluated'],
  },
  {
    step: 2,
    label: '2. Officer Reviews Evidence',
    activeAt: ['pending_approval', 'approved', 'in_progress', 'completed', 'evaluated'],
  },
  {
    step: 3,
    label: '3. Officer Approves',
    activeAt: ['approved', 'in_progress', 'completed', 'evaluated'],
  },
  {
    step: 4,
    label: '4. Assigned to Dept',
    activeAt: ['approved', 'in_progress', 'completed', 'evaluated'],
  },
  {
    step: 5,
    label: '5. Dept Updates Progress',
    activeAt: ['in_progress', 'completed', 'evaluated'],
  },
  {
    step: 6,
    label: '6. Supervisor Reviews',
    activeAt: ['completed', 'evaluated'],
  },
  {
    step: 7,
    label: '7. Outcome Measured',
    activeAt: ['evaluated'],
  },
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
          <svg
            viewBox="0 0 420 210"
            className="h-52 w-full rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322]"
          >
            <line x1="48" y1="180" x2="395" y2="180" stroke="#94a3b8" />
            <line x1="48" y1="20" x2="48" y2="180" stroke="#94a3b8" />
            <line x1="220" y1="20" x2="220" y2="180" stroke="#cbd5e1" strokeDasharray="3 3" />
            <line x1="48" y1="100" x2="395" y2="100" stroke="#cbd5e1" strokeDasharray="3 3" />
            <text x="220" y="198" textAnchor="middle" className="fill-[#475569] text-[10px]">
              Evidence Confidence (%) — Separate from Severity
            </text>
            <text x="16" y="100" textAnchor="middle" transform="rotate(-90 16 100)" className="fill-[#475569] text-[10px]">
              Potential Impact
            </text>
            {alerts.map((a) => {
              const cx = 48 + a.confidenceScore * 320;
              const cy =
                a.potentialImpact === 'high' ? 45 : a.potentialImpact === 'medium' ? 105 : 155;
              const fill =
                a.potentialImpact === 'high'
                  ? '#B91C1C'
                  : a.potentialImpact === 'medium'
                    ? '#D97706'
                    : '#0B2545';
              return (
                <g key={a.id} onClick={() => setSelectedId(a.id)} className="cursor-pointer">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={Math.max(8, Math.min(18, a.affectedVolume / 12))}
                    fill={fill}
                    fillOpacity={0.85}
                    stroke="#fff"
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    className="pointer-events-none fill-white font-mono text-[8px] font-semibold"
                  >
                    {a.alertCode.replace('ALT-', '')}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="space-y-2 text-xs text-[#475569] dark:text-slate-400">
            <p className="font-bold text-[#0B2545] dark:text-slate-200">
              Severity and Evidence Confidence Kept Independent
            </p>
            <p>
              High potential impact indicates citizen service disruption scope, while confidence reflects evidence coverage across de-identified records. Officers review evidence before recommending action.
            </p>
            <div className="space-y-1.5 pt-2">
              {alerts.map((a) => (
                <div key={a.id} className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span>
                    {a.alertCode} ({a.potentialImpact})
                  </span>
                  <span>
                    Conf {Math.round(a.confidenceScore * 100)}% · Cov {a.evidenceCoveragePct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ChartCardFrame>

      {/* Alert Queue & Review Workbench */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0B2545] dark:text-slate-100">
              Alert Lifecycle Queue ({filtered.length})
            </h3>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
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
              className={`w-full rounded-xl border p-4 text-left transition-colors ${
                active?.id === a.id
                  ? 'border-l-4 border-[#0B2545] bg-white shadow-sm dark:border-[#D97706] dark:bg-[#13253F]'
                  : 'civic-card hover:border-[#0B2545]/50'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-[#475569] dark:text-slate-400">
                <span className="font-bold text-[#0B2545] dark:text-amber-300">
                  {a.alertCode} · {a.district}
                </span>
                <span className="uppercase">{a.status.replace(/_/g, ' ')}</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#0B2545] dark:text-slate-100">
                {a.title}
              </div>
              <div className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                {a.department} · {a.affectedVolume} affected
              </div>
            </button>
          ))}
        </div>

        {active && (
          <div className="civic-card space-y-5 rounded-xl p-6 sm:p-7 lg:col-span-7">
            {errorMsg && (
              <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-[#B91C1C]">
                {errorMsg}
              </div>
            )}

            <div className="border-b border-[#E2DDD2] pb-4 dark:border-[#1D3250]">
              <div className="flex items-center justify-between text-xs text-[#475569] dark:text-slate-400">
                <span className="font-mono font-bold text-[#0B2545] dark:text-amber-300">
                  {active.alertCode} · Due {active.dueDate}
                </span>
                <button
                  type="button"
                  onClick={() => onInspectCluster(active.clusterId)}
                  className="font-bold text-[#0B2545] hover:underline dark:text-amber-300"
                >
                  Open Root Cause Evidence →
                </button>
              </div>
              <h3 className="mt-1.5 font-display text-lg font-bold text-[#0B2545] dark:text-slate-100">
                {active.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#334155] dark:text-slate-300">
                {active.description}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3 font-mono text-xs tabular-nums">
                <div>
                  <span className="text-[#64748B]">Impact: </span>
                  <span className="font-bold text-[#B91C1C] uppercase">{active.potentialImpact}</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Confidence: </span>
                  <span className="font-bold">{Math.round(active.confidenceScore * 100)}%</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Assigned: </span>
                  <span className="font-sans font-semibold">{active.assignedOfficer}</span>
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
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
                />
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add review comment for audit log..."
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {ALERT_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleTransition(st)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      active.status === st
                        ? 'border-[#0B2545] bg-[#0B2545] text-white dark:border-[#15803D] dark:bg-[#15803D]'
                        : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#E2DDD2] pt-4 dark:border-[#1D3250]">
              <div className="text-xs font-bold text-[#0B2545] dark:text-slate-200">
                Alert Review History
              </div>
              <div className="mt-2 space-y-2">
                {active.reviewHistory.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-2.5 text-xs dark:border-[#1D3250] dark:bg-[#091322]"
                  >
                    <div className="flex justify-between font-mono text-[11px] text-[#64748B]">
                      <span>
                        {h.actor} · {h.action}
                      </span>
                      <span>{h.timestamp}</span>
                    </div>
                    <p className="mt-1 text-[#0F172A] dark:text-slate-300">{h.comment}</p>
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
  clusters?: RootCauseCluster[];
  districts?: string[];
  departments?: string[];
  funnelContract?: AnalyticsContract<Array<{ stage: string; count: number }>>;
  onTransitionIntervention: (params: {
    id: string;
    approvalStatus?: InterventionLifecycleStatus;
    milestones?: InterventionMilestone[];
    actualOutcome?: string;
    progressNote?: string;
    supervisorReviewedBy?: string;
    supportingDocument?: {
      title: string;
      docType: string;
      referenceNote: string;
    };
  }) => Promise<void>;
  onCreateIntervention?: (payload: {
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
}> = ({
  interventions,
  clusters = [],
  districts = ['Bhopal', 'Sehore', 'Raisen', 'Vidisha', 'Betul'],
  departments = [
    'Public Health Engineering',
    'Energy / MPMKVVCL',
    'Urban Administration & PWD',
    'Revenue Department',
    'Social Justice & Empowerment',
  ],
  funnelContract,
  onTransitionIntervention,
  onCreateIntervention,
}) => {
  const [selectedId, setSelectedId] = useState(interventions[0]?.id ?? '');
  const [outcomeNote, setOutcomeNote] = useState('');
  const [progressNote, setProgressNote] = useState('');
  const [supervisorName, setSupervisorName] = useState('Collector / Divisional Commissioner');
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('Inspection Order');
  const [docRef, setDocRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create New Intervention form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newClusterId, setNewClusterId] = useState(clusters[0]?.id ?? 'rc-phe-01');
  const [newDistrict, setNewDistrict] = useState(districts[0] ?? 'Sehore');
  const [newDepartment, setNewDepartment] = useState(departments[0] ?? 'Public Health Engineering');
  const [newOfficer, setNewOfficer] = useState('Executive Engineer');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('high');
  const [newAction, setNewAction] = useState('');
  const [newVerification, setNewVerification] = useState(
    'Signed field inspection certificate + 30-day repeat-complaint delta check'
  );

  const prevCountRef = React.useRef(interventions.length);

  useEffect(() => {
    if (interventions.length > prevCountRef.current && interventions[0]) {
      setSelectedId(interventions[0].id);
    } else if (interventions.length > 0 && !interventions.some((i) => i.id === selectedId)) {
      setSelectedId(interventions[0].id);
    }
    prevCountRef.current = interventions.length;
  }, [interventions, selectedId]);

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
      await onTransitionIntervention({
        id: active.id,
        milestones: updated,
        progressNote: `Milestone updated (${updated.filter((x) => x.completed).length}/${updated.length} completed)`,
      });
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
        progressNote: progressNote.trim() || `Stage moved to ${status.replace(/_/g, ' ')}`,
        supervisorReviewedBy:
          status === 'completed' || status === 'evaluated'
            ? supervisorName.trim() || 'Supervisor Officer'
            : undefined,
      });
      setOutcomeNote('');
      setProgressNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action denied or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAttachDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !docTitle.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onTransitionIntervention({
        id: active.id,
        supportingDocument: {
          title: docTitle.trim(),
          docType,
          referenceNote: docRef.trim() || 'Attached via Intervention Tracker',
        },
        progressNote: `Supporting document attached: ${docTitle.trim()}`,
      });
      setDocTitle('');
      setDocRef('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to attach document.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateIntervention || !newTitle.trim() || !newAction.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onCreateIntervention({
        clusterId: newClusterId,
        department: newDepartment,
        district: newDistrict,
        responsibleOfficer: newOfficer.trim() || 'Nodal Officer',
        priority: newPriority,
        title: newTitle.trim(),
        proposedAction: newAction.trim(),
        verificationRequirements: newVerification.trim(),
        expectedOutcome: 'Preventive recurrence reduction verified after 30-day cycle',
      });
      setNewTitle('');
      setNewAction('');
      setShowCreateForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create intervention.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Toolbar & Create New Intervention Toggle */}
      <div className="civic-toolbar-glass flex flex-col justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center">
        <div>
          <div className="font-mono text-[11px] font-bold text-[#B45309] uppercase dark:text-amber-300">
            Modules G &amp; H · Government Action Center &amp; 7-Step Intervention Tracker
          </div>
          <h1 className="mt-0.5 font-display text-xl font-extrabold text-[#0B2545] dark:text-white">
            Preventive Intervention Approval, Execution &amp; Supervisor Sign-Off
          </h1>
          <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
            End-to-end accountability from AI recommendation to department execution, supporting documents, supervisor verification, and outcome measurement.
          </p>
        </div>

        {onCreateIntervention && (
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-[#13315C] dark:bg-[#15803D] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{showCreateForm ? 'Close Form' : 'New Intervention'}</span>
          </button>
        )}
      </div>

      {/* Create New Intervention Form */}
      {showCreateForm && onCreateIntervention && (
        <form onSubmit={handleCreateNew} className="civic-card space-y-4 rounded-xl p-6">
          <div className="border-b border-[#E2DDD2] pb-3 text-sm font-bold text-[#0B2545] dark:border-[#1D3250] dark:text-white">
            Create Preventive Governance Intervention
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Intervention title..."
              className="sm:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              <option value="critical">Priority: Critical</option>
              <option value="high">Priority: High</option>
              <option value="medium">Priority: Medium</option>
              <option value="low">Priority: Low</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select
              value={newDistrict}
              onChange={(e) => setNewDistrict(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={newDepartment}
              onChange={(e) => setNewDepartment(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <select
              value={newClusterId}
              onChange={(e) => setNewClusterId(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              {clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.clusterCode} · {c.district}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newOfficer}
              onChange={(e) => setNewOfficer(e.target.value)}
              placeholder="Assigned officer..."
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            />
          </div>
          <textarea
            rows={2}
            required
            value={newAction}
            onChange={(e) => setNewAction(e.target.value)}
            placeholder="Proposed preventive administrative/engineering action..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
          />
          <input
            type="text"
            value={newVerification}
            onChange={(e) => setNewVerification(e.target.value)}
            placeholder="Verification requirements..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Create Intervention Record'}
            </button>
          </div>
        </form>
      )}

      {/* Intervention Progress Funnel */}
      <ChartCardFrame
        contract={funnelContract}
        tableHeaders={['Stage', 'Count']}
        tableRows={funnelSeries.map((f) => [f.stage, f.count])}
      >
        <div className="space-y-2.5">
          {funnelSeries.map((stage) => (
            <div key={stage.stage} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#0B2545] dark:text-slate-200">
                  {stage.stage}
                </span>
                <span className="font-mono tabular-nums text-[#475569] dark:text-slate-400">
                  {stage.count}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded bg-[#FAF8F3] dark:bg-[#091322]">
                <div
                  className="h-full rounded bg-[#0B2545] dark:bg-[#D97706]"
                  style={{ width: `${(stage.count / maxFunnel) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartCardFrame>

      {/* Intervention Registry & 7-Step Action Center Workbench */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {interventions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full rounded-xl border p-4 text-left transition-colors ${
                active?.id === item.id
                  ? 'border-l-4 border-[#0B2545] bg-white shadow-sm dark:border-[#D97706] dark:bg-[#13253F]'
                  : 'civic-card hover:border-[#0B2545]/50'
              }`}
            >
              <div className="flex justify-between font-mono text-[11px] text-[#475569] dark:text-slate-400">
                <span className="font-bold text-[#0B2545] dark:text-amber-300">
                  {item.interventionCode} · {item.district}
                </span>
                <span className="font-bold uppercase text-[#15803D] dark:text-emerald-300">
                  {item.approvalStatus.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#0B2545] dark:text-slate-100">
                {item.title}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-[#475569] dark:text-slate-400">
                <span>Owner: {item.responsibleOfficer}</span>
                <span className="font-mono text-[10px] uppercase">
                  {item.priority ?? 'high'}
                </span>
              </div>
            </button>
          ))}
        </div>

        {active && (
          <div className="civic-card space-y-6 rounded-xl p-6 sm:p-7 lg:col-span-7">
            {errorMsg && (
              <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-[#B91C1C]">
                {errorMsg}
              </div>
            )}

            {/* 7-Step Action Center Workflow Progress */}
            <div>
              <div className="mb-2 font-mono text-[10px] font-bold tracking-wider text-[#0B2545] uppercase dark:text-amber-300">
                7-Step Government Action Center Workflow
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {SEVEN_WORKFLOW_STEPS.map((s) => {
                  const done = s.activeAt.includes(active.approvalStatus);
                  return (
                    <div
                      key={s.step}
                      className={`rounded-lg border px-2 py-2 text-[10px] font-semibold leading-tight ${
                        done
                          ? 'border-[#15803D]/50 bg-emerald-50 text-[#15803D] dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-[#E2DDD2] bg-[#FAF8F3] text-[#64748B] dark:border-[#1D3250] dark:bg-[#091322]'
                      }`}
                    >
                      {s.label}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-b border-[#E2DDD2] pb-4 dark:border-[#1D3250]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#475569] dark:text-slate-400">
                <span>
                  {active.interventionCode} · {active.department} · Due {active.dueDate}
                </span>
                <span className="font-bold uppercase text-[#B45309] dark:text-amber-300">
                  Priority: {active.priority ?? 'high'}
                </span>
              </div>
              <h3 className="mt-1.5 font-display text-lg font-extrabold text-[#0B2545] dark:text-slate-100">
                {active.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#0F172A] dark:text-slate-300">
                {active.proposedAction}
              </p>
              <div className="mt-3 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 text-xs dark:border-[#1D3250] dark:bg-[#091322]">
                <div>
                  <span className="font-bold text-[#0B2545] dark:text-white">
                    Verification Requirement:{' '}
                  </span>
                  <span className="text-[#475569] dark:text-slate-300">
                    {active.verificationRequirements ?? 'Departmental completion memo required'}
                  </span>
                </div>
                {active.supervisorReviewedBy && (
                  <div className="mt-1 inline-flex items-center gap-1.5 font-semibold text-[#15803D] dark:text-emerald-300">
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Supervisor Sign-Off: {active.supervisorReviewedBy}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Execution Milestones */}
            <div>
              <h4 className="text-xs font-bold text-[#0B2545] dark:text-slate-200">
                Execution Milestones
              </h4>
              <div className="mt-2 space-y-2">
                {active.milestones.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E2DDD2] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322]"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={m.completed}
                        disabled={busy}
                        onChange={() => void toggleMilestone(m.id)}
                        className="h-4 w-4 accent-[#15803D]"
                      />
                      <span
                        className={
                          m.completed
                            ? 'line-through text-[#64748B]'
                            : 'text-[#0F172A] dark:text-slate-200'
                        }
                      >
                        {m.title}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#64748B]">{m.dueDate}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Supporting Documents & Progress History */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#E2DDD2] pt-4 sm:grid-cols-2 dark:border-[#1D3250]">
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0B2545] dark:text-slate-200">
                  <FileText className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Supporting Documents ({active.supportingDocuments?.length ?? 0})</span>
                </h4>
                <div className="mt-2 space-y-2">
                  {(active.supportingDocuments ?? []).map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-2.5 text-[11px] dark:border-[#1D3250] dark:bg-[#091322]"
                    >
                      <div className="font-bold text-[#0B2545] dark:text-white">{doc.title}</div>
                      <div className="font-mono text-[10px] text-[#64748B]">
                        {doc.docType} · {doc.uploadedBy} ({doc.uploadedAt})
                      </div>
                      <p className="mt-0.5 text-[#475569] dark:text-slate-400">
                        {doc.referenceNote}
                      </p>
                    </div>
                  ))}
                  <form onSubmit={handleAttachDocument} className="space-y-1.5 pt-1">
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Attach doc title (e.g., PHE Field Report)..."
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                    />
                    <div className="flex gap-1.5">
                      <select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                      >
                        <option>Inspection Order</option>
                        <option>Work Completion Memo</option>
                        <option>Geo-Tagged Photo Log</option>
                        <option>Lab Water Test</option>
                      </select>
                      <button
                        type="submit"
                        disabled={busy || !docTitle.trim()}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B2545] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#13315C] disabled:opacity-50"
                      >
                        <FilePlus2 className="h-3 w-3" />
                        <span>Attach</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#0B2545] dark:text-slate-200">
                  Progress History ({active.progressHistory?.length ?? 0})
                </h4>
                <div className="mt-2 max-h-52 space-y-2 overflow-y-auto">
                  {(active.progressHistory ?? []).map((ev, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-2.5 text-[11px] dark:border-[#1D3250] dark:bg-[#091322]"
                    >
                      <div className="flex justify-between font-mono text-[10px] text-[#64748B]">
                        <span className="font-bold text-[#0B2545] dark:text-amber-300">
                          {ev.status}
                        </span>
                        <span>{ev.timestamp}</span>
                      </div>
                      <div className="font-semibold text-[#334155] dark:text-slate-300">
                        {ev.actor}
                      </div>
                      <p className="mt-0.5 text-[#475569] dark:text-slate-400">{ev.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Lifecycle Stage & Supervisor Review Controls */}
            <div className="space-y-3 border-t border-[#E2DDD2] pt-4 dark:border-[#1D3250]">
              <div className="text-xs font-bold text-[#0B2545] dark:text-slate-200">
                Officer Approval, Department Progress &amp; Supervisor Sign-Off
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="Progress log note..."
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
                />
                <input
                  type="text"
                  value={supervisorName}
                  onChange={(e) => setSupervisorName(e.target.value)}
                  placeholder="Supervisor reviewing completion..."
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
                />
              </div>
              <input
                type="text"
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="Measured outcome summary (Step 7)..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
              />
              <div className="flex flex-wrap gap-2">
                {INTERVENTION_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() => void changeApproval(st)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold capitalize ${
                      active.approvalStatus === st
                        ? 'border-[#15803D] bg-[#15803D] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200'
                    }`}
                  >
                    {busy ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : null}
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
      <section className="civic-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold text-[#0B2545] dark:text-white">
            Outcome Verification &amp; Before/After Impact
          </h2>
          {onOpenReports && (
            <button
              type="button"
              onClick={onOpenReports}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-amber-300"
            >
              <span>Export Reports</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#15803D] dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Intervention pilot review recorded — {leadIntervention?.title ?? 'Preventive maintenance cycle'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 items-center gap-4 md:grid-cols-11">
          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF8F3] p-4 dark:border-[#1D3250] dark:bg-[#091322] md:col-span-5">
            <img
              src="/images/outcome_before.png"
              alt="Drainage issue before intervention"
              className="h-16 w-20 shrink-0 rounded-lg border border-amber-300/40 object-cover"
            />
            <div>
              <div className="text-xs font-bold text-[#0B2545] dark:text-white">Before</div>
              <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                Recurring drainage &amp; road overflow reported across{' '}
                {leadIntervention?.district ?? 'pilot blocks'} ({leadIntervention?.baselineRepeatPct ?? 26}% repeat rate)
              </p>
            </div>
          </div>

          <div className="hidden justify-center text-[#64748B] md:col-span-1 md:flex">
            <ArrowRight className="h-5 w-5" />
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-800/50 dark:bg-emerald-950/20 md:col-span-5">
            <img
              src="/images/outcome_after.png"
              alt="Drainage issue resolved and area restored"
              className="h-16 w-20 shrink-0 rounded-lg border border-emerald-400/40 object-cover"
            />
            <div>
              <div className="text-xs font-bold text-[#15803D] dark:text-emerald-300">After</div>
              <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                Sub-surface culvert cleared &amp; roadway paved ({leadIntervention?.postRepeatPct ?? 17}% post-action repeat)
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="civic-callout-warm flex items-start gap-3 rounded-xl p-4 text-xs text-[#0F172A] dark:text-slate-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
        <div>
          <span className="font-bold text-[#0B2545] dark:text-amber-300">
            Non-Causality Evaluation Notice:
          </span>{' '}
          Before-and-after comparisons summarize observational shifts in repeat rate, reopen rate, and resolution time. Controlled field verification is required before attributing strict statistical causality.
        </div>
      </div>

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
            [
              'Code',
              'Title',
              'BaselineRepeat%',
              'PostRepeat%',
              'BaselineReopen%',
              'PostReopen%',
              'BaselineDays',
              'PostDays',
            ],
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
                className="rounded-xl border border-[#E2DDD2] p-4 dark:border-[#1D3250]"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[#0B2545] dark:text-amber-300">
                    {i.interventionCode} · {i.department}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[#15803D] dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {relChange}% relative
                  </span>
                </div>
                <div className="mt-1 text-sm font-bold text-[#0B2545] dark:text-slate-100">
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
                      <div
                        className="h-2 rounded-xs bg-slate-300"
                        style={{ width: `${Math.min(100, i.baselineRepeatPct * 2.4)}%` }}
                      />
                      <div
                        className="h-2 rounded-xs bg-[#15803D]"
                        style={{ width: `${Math.min(100, i.postRepeatPct * 2.4)}%` }}
                      />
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
                      <div
                        className="h-2 rounded-xs bg-slate-300"
                        style={{ width: `${Math.min(100, i.baselineReopenPct * 2.4)}%` }}
                      />
                      <div
                        className="h-2 rounded-xs bg-[#0B2545]"
                        style={{ width: `${Math.min(100, i.postReopenPct * 2.4)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-[#475569] dark:text-slate-400">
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
