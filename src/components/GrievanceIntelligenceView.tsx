import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  CopyCheck,
  FileSearch,
  Filter,
  Loader2,
  Search,
  Shield,
  X,
} from 'lucide-react';
import type { GrievanceRecord, GrievanceStatus } from '../types/grievance';
import { exportRowsCsv } from './AnalyticsCharts';

interface GrievanceIntelligenceViewProps {
  districts: string[];
  departments: string[];
  onInspectCluster: (clusterId: string) => void;
}

interface GrievancesApiPayload {
  grievances: GrievanceRecord[];
  summary: {
    totalMatching: number;
    duplicateGroupsCount: number;
    recurringCount: number;
    avgNlpConfidencePct: number;
    departmentBreakdown: Array<{ department: string; count: number }>;
    districtBreakdown: Array<{ district: string; count: number }>;
  };
}

const STATUS_LABELS: Record<GrievanceStatus, { label: string; style: string }> = {
  open: { label: 'Open', style: 'text-[#0B2545] dark:text-sky-300' },
  in_progress: { label: 'In Progress', style: 'text-[#B45309] dark:text-amber-300' },
  reopened: { label: 'Reopened', style: 'text-[#B91C1C] dark:text-rose-400' },
  resolved: { label: 'Resolved (SLA)', style: 'text-[#475569] dark:text-slate-300' },
  closed: { label: 'Verified Closed', style: 'text-[#15803D] dark:text-emerald-300' },
};

export const GrievanceIntelligenceView: React.FC<GrievanceIntelligenceViewProps> = ({
  districts,
  departments,
  onInspectCluster,
}) => {
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | GrievanceStatus>('all');
  const [duplicateOnly, setDuplicateOnly] = useState(false);

  const [payload, setPayload] = useState<GrievancesApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<GrievanceRecord | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (districtFilter !== 'all') params.set('district', districtFilter);
    if (departmentFilter !== 'all') params.set('department', departmentFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (duplicateOnly) params.set('duplicateOnly', 'true');

    setLoading(true);
    fetch(`/api/v1/grievances?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to fetch grievance intelligence records.');
        return res.json() as Promise<GrievancesApiPayload>;
      })
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setError(null);
        setSelectedRecord((prev) => {
          if (prev && data.grievances.some((g) => g.id === prev.id)) {
            return data.grievances.find((g) => g.id === prev.id) ?? data.grievances[0] ?? null;
          }
          return data.grievances[0] ?? null;
        });
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to load grievances.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [search, districtFilter, departmentFilter, statusFilter, duplicateOnly]);

  const records = payload?.grievances ?? [];
  const summary = payload?.summary;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="civic-toolbar-glass rounded-xl p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#0B2545] uppercase dark:text-amber-300">
              <FileSearch className="h-3.5 w-3.5 text-[#D97706]" />
              <span>Module B · Grievance Intelligence &amp; NLP Deduplication</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-extrabold text-[#0B2545] dark:text-white">
              De-Identified Citizen Grievance Ledger
            </h1>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
              Search, filter, inspect NLP categorization confidence, detect near-duplicate complaint chains, and audit complaint lifecycle timelines.
            </p>
          </div>

          <button
            type="button"
            disabled={records.length === 0}
            onClick={() =>
              exportRowsCsv(
                'jansetu_grievance_intelligence.csv',
                [
                  'Ticket ID',
                  'District',
                  'Block',
                  'Department',
                  'Category',
                  'Status',
                  'Priority',
                  'NLP Confidence',
                  'Duplicate Group',
                  'Filed At',
                ],
                records.map((r) => [
                  r.ticketId,
                  r.district,
                  r.block,
                  r.department,
                  r.category,
                  r.status,
                  r.priority,
                  `${Math.round(r.nlpConfidence * 100)}%`,
                  r.duplicateGroupId ?? 'Unique',
                  r.filedAt,
                ])
              )
            }
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] disabled:opacity-50 dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200 whitespace-nowrap"
          >
            Export Filtered CSV
          </button>
        </div>

        {/* Filter Controls */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E2DDD2] pt-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-[#1D3250]">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket ID, block, category, symptom..."
              aria-label="Search grievances"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pr-3 pl-9 text-xs text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            />
          </div>

          <select
            aria-label="Filter grievances by district"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
          >
            <option value="all">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter grievances by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter grievances by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | GrievanceStatus)}
              className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-medium text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="reopened">Reopened</option>
              <option value="resolved">Resolved (SLA)</option>
              <option value="closed">Verified Closed</option>
            </select>

            <button
              type="button"
              onClick={() => setDuplicateOnly((v) => !v)}
              aria-pressed={duplicateOnly}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold whitespace-nowrap ${
                duplicateOnly
                  ? 'border-[#D97706] bg-amber-50 text-[#B45309] dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-[#CBD5E1] bg-white text-[#475569] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-300'
              }`}
              title="Show only complaints linked to near-duplicate groups"
            >
              <CopyCheck className="h-3.5 w-3.5" />
              <span>Dups</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPIs + Distribution */}
      {summary && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-6">
            <div className="civic-card rounded-xl border-l-4 border-l-[#0B2545] p-4">
              <div className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                Matching Grievances
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#0B2545] tabular-nums dark:text-white">
                {summary.totalMatching}
              </div>
            </div>
            <div className="civic-card rounded-xl border-l-4 border-l-[#D97706] p-4">
              <div className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                Duplicate Chains
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#B45309] tabular-nums dark:text-amber-300">
                {summary.duplicateGroupsCount}
              </div>
            </div>
            <div className="civic-card rounded-xl border-l-4 border-l-[#B91C1C] p-4">
              <div className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                Recurring / Reopened
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#B91C1C] tabular-nums dark:text-rose-400">
                {summary.recurringCount}
              </div>
            </div>
            <div className="civic-card rounded-xl border-l-4 border-l-[#15803D] p-4">
              <div className="text-[11px] font-bold text-[#475569] dark:text-slate-400">
                Avg NLP Confidence
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#15803D] tabular-nums dark:text-emerald-300">
                {summary.avgNlpConfidencePct}%
              </div>
            </div>
          </div>

          <div className="civic-card grid grid-cols-1 gap-4 rounded-xl p-4 sm:grid-cols-2 lg:col-span-6">
            <div>
              <div className="text-[11px] font-bold tracking-wider text-[#0B2545] uppercase dark:text-amber-300">
                Department Distribution
              </div>
              <div className="mt-2 space-y-1.5">
                {summary.departmentBreakdown.slice(0, 4).map((d) => (
                  <div key={d.department} className="text-[11px]">
                    <div className="flex justify-between">
                      <span className="truncate pr-2 font-medium text-[#0F172A] dark:text-slate-200">
                        {d.department}
                      </span>
                      <span className="font-mono font-bold tabular-nums">{d.count}</span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full rounded bg-[#FAF8F3] dark:bg-[#091322]">
                      <div
                        className="h-full rounded bg-[#0B2545] dark:bg-sky-400"
                        style={{
                          width: `${Math.min(100, (d.count / Math.max(1, summary.totalMatching)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold tracking-wider text-[#0B2545] uppercase dark:text-amber-300">
                District Distribution
              </div>
              <div className="mt-2 space-y-1.5">
                {summary.districtBreakdown.slice(0, 5).map((d) => (
                  <div key={d.district} className="text-[11px]">
                    <div className="flex justify-between">
                      <span className="font-medium text-[#0F172A] dark:text-slate-200">
                        {d.district}
                      </span>
                      <span className="font-mono font-bold tabular-nums">{d.count}</span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full rounded bg-[#FAF8F3] dark:bg-[#091322]">
                      <div
                        className="h-full rounded bg-[#15803D]"
                        style={{
                          width: `${Math.min(100, (d.count / Math.max(1, summary.totalMatching)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Main Split: Realistic Government Table + Grievance Lifecycle Timeline Drawer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="civic-card overflow-hidden rounded-xl lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E2DDD2] px-5 py-3.5 dark:border-[#1D3250]">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-[#0B2545] dark:text-amber-300" />
              <h2 className="font-display text-sm font-bold text-[#0B2545] dark:text-white">
                Grievance Registry ({records.length})
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#15803D] dark:text-emerald-300">
              <Shield className="h-3 w-3" />
              PII MASKED
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 text-xs text-[#475569]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading de-identified grievances...
            </div>
          ) : records.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#475569]">
              No grievance records match your active filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2DDD2] bg-[#FAF8F3] font-bold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200">
                    <th className="px-3.5 py-2.5">Ticket &amp; Block</th>
                    <th className="px-3.5 py-2.5">Department / NLP Class</th>
                    <th className="px-3.5 py-2.5">Dup Chain</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5 text-right">Conf.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD2] dark:divide-[#1D3250]">
                  {records.map((rec) => {
                    const isSelected = selectedRecord?.id === rec.id;
                    const st = STATUS_LABELS[rec.status];
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedRecord(rec)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-amber-50/70 dark:bg-[#13253F]'
                            : 'hover:bg-[#FAF8F3] dark:hover:bg-white/5'
                        }`}
                      >
                        <td className="px-3.5 py-2.5">
                          <div className="font-mono font-bold text-[#0B2545] dark:text-white">
                            {rec.ticketId}
                          </div>
                          <div className="text-[11px] text-[#475569] dark:text-slate-400">
                            {rec.district} · {rec.block}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-[#0F172A] dark:text-slate-200">
                            {rec.department}
                          </div>
                          <div className="text-[11px] text-[#475569] dark:text-slate-400">
                            {rec.category}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px]">
                          {rec.duplicateGroupId ? (
                            <span className="font-bold text-[#B45309] dark:text-amber-300">
                              {rec.duplicateGroupId}
                            </span>
                          ) : (
                            <span className="text-[#64748B]">Single</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className={`font-bold ${st.style}`}>{st.label}</span>
                          {rec.reopenCount > 0 && (
                            <div className="font-mono text-[10px] text-[#B91C1C]">
                              Reopened {rec.reopenCount}x
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums text-[#15803D] dark:text-emerald-300">
                          {Math.round(rec.nlpConfidence * 100)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Detail Panel: Complaint Timeline & Cluster Link */}
        <section className="civic-card rounded-xl p-6 lg:col-span-5">
          {selectedRecord ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2 border-b border-[#E2DDD2] pb-4 dark:border-[#1D3250]">
                <div>
                  <div className="font-mono text-xs font-bold text-[#D97706]">
                    {selectedRecord.ticketId} · {selectedRecord.language}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#0B2545] dark:text-white">
                    {selectedRecord.category}
                  </h3>
                  <div className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                    {selectedRecord.district} ({selectedRecord.block}) · {selectedRecord.department}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  aria-label="Close record detail"
                  className="rounded p-1 text-[#64748B] hover:bg-[#FAF8F3] lg:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-4 text-xs dark:border-[#1D3250] dark:bg-[#091322]">
                <div className="font-mono text-[10px] font-bold text-[#475569] uppercase">
                  De-Identified Complaint Summary
                </div>
                <p className="mt-1.5 leading-relaxed text-[#0F172A] dark:text-slate-200">
                  {selectedRecord.redactedSummary}
                </p>
                <p className="mt-2 italic text-[#475569] dark:text-slate-400">
                  English Gloss: {selectedRecord.englishGloss}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-[#E2DDD2] p-2.5 dark:border-[#1D3250]">
                  <div className="text-[10px] text-[#64748B]">SLA Target</div>
                  <div className="mt-0.5 font-mono font-bold tabular-nums">
                    {selectedRecord.slaDays} days
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2DDD2] p-2.5 dark:border-[#1D3250]">
                  <div className="text-[10px] text-[#64748B]">NLP Confidence</div>
                  <div className="mt-0.5 font-mono font-bold text-[#15803D] tabular-nums dark:text-emerald-300">
                    {Math.round(selectedRecord.nlpConfidence * 100)}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2DDD2] p-2.5 dark:border-[#1D3250]">
                  <div className="text-[10px] text-[#64748B]">Priority</div>
                  <div className="mt-0.5 font-mono font-bold uppercase text-[#B45309] dark:text-amber-300">
                    {selectedRecord.priority}
                  </div>
                </div>
              </div>

              {/* Complaint Lifecycle Timeline */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B2545] dark:text-white">
                  <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Grievance Lifecycle Timeline</span>
                </div>
                <ol className="mt-3 space-y-3 border-l-2 border-[#0B2545]/25 pl-4 dark:border-amber-400/30">
                  {selectedRecord.timeline.map((ev, idx) => (
                    <li key={idx} className="relative text-xs">
                      <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0B2545] dark:border-[#0F1D32] dark:bg-amber-400" />
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#64748B] dark:text-slate-400">
                        <span className="font-bold text-[#0B2545] dark:text-amber-300">
                          {ev.stage}
                        </span>
                        <span>{ev.timestamp}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-[#334155] dark:text-slate-300">
                        {ev.actor}
                      </div>
                      <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                        {ev.note}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>

              {selectedRecord.clusterId && (
                <button
                  type="button"
                  onClick={() => onInspectCluster(selectedRecord.clusterId!)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B2545] py-2.5 text-xs font-bold text-white hover:bg-[#13315C] dark:bg-[#15803D]"
                >
                  <span>Inspect Linked Root-Cause Cluster</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-[#475569]">
              Select any grievance row to inspect its NLP classification, duplicate group, and lifecycle timeline.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
