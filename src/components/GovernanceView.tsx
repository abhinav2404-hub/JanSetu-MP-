import React, { useMemo, useState } from 'react';
import { Download, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { AuditEntry } from '../types/grievance';

interface GovernanceViewProps {
  auditLog: AuditEntry[];
}

type CategoryTab =
  | 'all'
  | 'HUMAN_OVERRIDE'
  | 'AI_RECOMMENDATION'
  | 'APPROVALS'
  | 'DATA_ACCESS'
  | 'INGESTION_PII';

export const GovernanceView: React.FC<GovernanceViewProps> = ({ auditLog }) => {
  const [categoryTab, setCategoryTab] = useState<CategoryTab>('all');
  const [eventFilter, setEventFilter] = useState<'all' | AuditEntry['eventType']>('all');

  const filteredLog = useMemo(() => {
    let base = auditLog;
    if (categoryTab === 'HUMAN_OVERRIDE') {
      base = base.filter((e) => e.eventType === 'HUMAN_OVERRIDE');
    } else if (categoryTab === 'AI_RECOMMENDATION') {
      base = base.filter(
        (e) =>
          e.eventType === 'AI_RECOMMENDATION' ||
          e.eventType === 'NLP_TAXONOMY_CLUSTER' ||
          e.eventType === 'PREVENTIVE_MEMO'
      );
    } else if (categoryTab === 'APPROVALS') {
      base = base.filter(
        (e) =>
          e.eventType === 'OFFICER_REVIEW' ||
          e.eventType === 'INTERVENTION_STATUS' ||
          e.eventType === 'ALERT_LIFECYCLE'
      );
    } else if (categoryTab === 'DATA_ACCESS') {
      base = base.filter(
        (e) =>
          e.eventType === 'DATA_ACCESS' ||
          e.eventType === 'REPORT_EXPORT' ||
          e.eventType === 'AUTH_SESSION' ||
          e.eventType === 'ADMIN_RBAC'
      );
    } else if (categoryTab === 'INGESTION_PII') {
      base = base.filter(
        (e) =>
          e.eventType === 'DATA_INGESTION' ||
          e.eventType === 'PII_REDACTION' ||
          e.eventType === 'CONSENTED_STT'
      );
    }

    if (eventFilter !== 'all') {
      base = base.filter((entry) => entry.eventType === eventFilter);
    }
    return base;
  }, [auditLog, categoryTab, eventFilter]);

  return (
    <div className="space-y-8">
      {/* Safety, Legal & Governance Charter */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="civic-card rounded-xl border-l-4 border-l-[#0B2545] p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B2545] dark:text-slate-100">
            <UserCheck className="h-4 w-4 text-[#15803D]" />
            <span>No Automated Adverse Action</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
            Model outputs are strictly advisory for systemic preventive planning. JanSetu MP never triggers automated disciplinary action against officers, nor does it auto-close or penalize citizen grievances.
          </p>
        </div>

        <div className="civic-card rounded-xl border-l-4 border-l-[#15803D] p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B2545] dark:text-slate-100">
            <Lock className="h-4 w-4 text-[#15803D]" />
            <span>Identity Protection &amp; Redaction</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
            Names, mobile numbers, Aadhaar/Samagra IDs, and bank IFSCs are redacted server-side prior to model inference. Spatial views enforce Block/Tehsil aggregation (k ≥ 5).
          </p>
        </div>

        <div className="civic-card rounded-xl border-l-4 border-l-[#D97706] p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B2545] dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-[#D97706]" />
            <span>Full Model &amp; Officer Auditability</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
            Every AI recommendation, human override, approval transition, data access request, PII masking pass, and RBAC change is recorded in an immutable exportable ledger.
          </p>
        </div>
      </section>

      {/* Immutable-Style Audit Trail */}
      <section className="civic-card overflow-hidden rounded-xl">
        <div className="border-b border-[#E2DDD2] bg-[#FAF8F3] px-6 py-4 dark:border-[#1D3250] dark:bg-[#091322]">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-slate-100">
                Module J · Immutable-Style Governance &amp; Audit Ledger
              </h2>
              <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                Showing {filteredLog.length} recorded approval, AI recommendation, override, and data-access events.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter audit events"
                value={eventFilter}
                onChange={(e) =>
                  setEventFilter(e.target.value as 'all' | AuditEntry['eventType'])
                }
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-slate-200"
              >
                <option value="all">All Event Types</option>
                <option value="HUMAN_OVERRIDE">Human Override</option>
                <option value="AI_RECOMMENDATION">AI Recommendation</option>
                <option value="DATA_ACCESS">Data Access</option>
                <option value="OFFICER_REVIEW">Officer Review</option>
                <option value="INTERVENTION_STATUS">Intervention Lifecycle</option>
                <option value="ALERT_LIFECYCLE">Alert Lifecycle</option>
                <option value="DATA_INGESTION">Data Ingestion</option>
                <option value="PII_REDACTION">PII Redaction</option>
                <option value="NLP_TAXONOMY_CLUSTER">NLP Taxonomy &amp; Cluster</option>
                <option value="CONSENTED_STT">Consented STT</option>
                <option value="ADMIN_RBAC">Admin &amp; RBAC</option>
                <option value="REPORT_EXPORT">Report Export</option>
                <option value="AUTH_SESSION">Auth &amp; Sessions</option>
              </select>

              <a
                href="/api/audit/export"
                download="jansetu_mp_audit_log.csv"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-bold text-[#0B2545] transition-colors hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </a>
            </div>
          </div>

          {/* Audit Category Tabs */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'All Events' },
                { id: 'APPROVALS', label: 'Approvals & Reviews' },
                { id: 'HUMAN_OVERRIDE', label: 'Human Overrides' },
                { id: 'AI_RECOMMENDATION', label: 'AI Recommendations' },
                { id: 'DATA_ACCESS', label: 'Data Access & RBAC' },
                { id: 'INGESTION_PII', label: 'PII & Ingestion' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategoryTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  categoryTab === t.id
                    ? 'bg-[#0B2545] text-white dark:bg-[#D97706]'
                    : 'border border-[#CBD5E1] bg-white text-[#475569] hover:text-[#0B2545] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD2] bg-[#FAF8F3] font-bold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200">
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor / Pipeline</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-6 py-3">Guardrail Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-[#1D3250]">
              {filteredLog.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#FAF8F3] dark:hover:bg-white/5">
                  <td className="px-6 py-3 font-mono text-[#475569] whitespace-nowrap tabular-nums dark:text-slate-400">
                    {entry.timestamp}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap dark:text-slate-200">
                    {entry.actorRole}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-[#0B2545] whitespace-nowrap dark:text-amber-300">
                    {entry.eventType}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#475569] whitespace-nowrap dark:text-slate-400">
                    {entry.targetId}
                  </td>
                  <td className="max-w-sm px-4 py-3 text-[#0F172A] dark:text-slate-300">
                    {entry.summary}
                  </td>
                  <td className="max-w-xs px-6 py-3 font-medium text-[#15803D] dark:text-emerald-300">
                    {entry.guardrailCheck}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
