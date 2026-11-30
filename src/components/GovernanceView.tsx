import React, { useMemo, useState } from 'react';
import { Download, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { AuditEntry } from '../types/grievance';

interface GovernanceViewProps {
  auditLog: AuditEntry[];
}

export const GovernanceView: React.FC<GovernanceViewProps> = ({ auditLog }) => {
  const [eventFilter, setEventFilter] = useState<'all' | AuditEntry['eventType']>(
    'all'
  );

  const filteredLog = useMemo(() => {
    if (eventFilter === 'all') return auditLog;
    return auditLog.filter((entry) => entry.eventType === eventFilter);
  }, [auditLog, eventFilter]);

  return (
    <div className="space-y-8">
      {/* Safety, Legal & Governance Charter */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="civic-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F353A] dark:text-slate-100">
            <UserCheck className="h-4 w-4 text-[#1B6B46]" />
            <span>No Automated Adverse Action</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#5A6E72] dark:text-slate-400">
            Model outputs are strictly advisory for systemic preventive planning. JanSetu MP never triggers automated disciplinary action against officers, nor does it auto-close, block, or penalize citizen grievances.
          </p>
        </div>

        <div className="civic-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F353A] dark:text-slate-100">
            <Lock className="h-4 w-4 text-[#1B6B46]" />
            <span>Identity Protection &amp; Redaction</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#5A6E72] dark:text-slate-400">
            Names, mobile numbers, Aadhaar/Samagra IDs, and bank IFSCs are redacted server-side prior to model inference. Spatial views enforce Block/Tehsil aggregation (k ≥ 5) and speech-to-text requires explicit citizen consent.
          </p>
        </div>

        <div className="civic-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F353A] dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-[#1B6B46]" />
            <span>Full Model &amp; Officer Auditability</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#5A6E72] dark:text-slate-400">
            Every PII masking pass, taxonomy/cluster assignment, ingestion approval, alert transition, RBAC change, and officer verification decision is recorded in an immutable ledger exportable for review.
          </p>
        </div>
      </section>

      {/* Immutable Audit Trail */}
      <section className="civic-card overflow-hidden rounded-2xl">
        <div className="civic-toolbar-glass flex flex-col justify-between gap-3 border-b border-[#EAE5D8] px-6 py-4 dark:border-[#1E3B42] sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-slate-100">
              Model &amp; Human-in-the-Loop Audit Trail
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
              Showing {filteredLog.length} recorded governance &amp; inference events in Cloud SQL ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter audit events"
              value={eventFilter}
              onChange={(e) =>
                setEventFilter(e.target.value as 'all' | AuditEntry['eventType'])
              }
              className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-1.5 text-xs text-[#142A2E] focus:border-[#1B6B46] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
            >
              <option value="all">All Event Types</option>
              <option value="PII_REDACTION">PII Redaction</option>
              <option value="NLP_TAXONOMY_CLUSTER">NLP Taxonomy &amp; Cluster</option>
              <option value="CONSENTED_STT">Consented Speech-to-Text</option>
              <option value="OFFICER_REVIEW">Officer Review</option>
              <option value="INTERVENTION_STATUS">Intervention Lifecycle</option>
              <option value="ALERT_LIFECYCLE">Alert Lifecycle</option>
              <option value="DATA_INGESTION">Data Ingestion</option>
              <option value="ADMIN_RBAC">Admin &amp; RBAC</option>
              <option value="REPORT_EXPORT">Report Export</option>
              <option value="AUTH_SESSION">Auth &amp; Sessions</option>
              <option value="PREVENTIVE_MEMO">Preventive Memo</option>
            </select>

            <a
              href="/api/audit/export"
              download="jansetu_mp_audit_log.csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-3 py-1.5 text-xs font-semibold text-[#142A2E] transition-colors hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#EAE5D8] bg-[#FAF8F3] font-semibold text-[#0F353A] dark:border-[#1E3B42] dark:bg-[#0D2126] dark:text-slate-200">
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor / Pipeline</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-6 py-3">Guardrail Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredLog.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-3 font-mono text-[#667987] whitespace-nowrap tabular-nums dark:text-slate-400">
                    {entry.timestamp}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#263746] whitespace-nowrap dark:text-slate-200">
                    {entry.actorRole}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#176B87] whitespace-nowrap dark:text-sky-400">
                    {entry.eventType}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#667987] whitespace-nowrap dark:text-slate-400">
                    {entry.targetId}
                  </td>
                  <td className="px-4 py-3 text-[#263746] max-w-sm dark:text-slate-300">
                    {entry.summary}
                  </td>
                  <td className="px-6 py-3 text-[#287A59] max-w-xs dark:text-emerald-400">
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
