import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FileCode,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AuthorizedActionCategory,
  AuthorizedPostLogEntry,
  RoleCode,
} from '../types/grievance';
import { exportRowsCsv } from './AnalyticsCharts';

interface AuthorizedPostAuditViewProps {
  logs: AuthorizedPostLogEntry[];
  onClearLogs?: () => void;
  onRefresh?: () => void;
  activeRoleCode?: RoleCode;
}

const CATEGORY_STYLES: Record<AuthorizedActionCategory, { bg: string; text: string; border: string }> = {
  'Cluster & Root Causes': {
    bg: 'bg-indigo-50 dark:bg-indigo-950/50',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800',
  },
  'Interventions & Workflow': {
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800',
  },
  'Alerts & Triage': {
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
  },
  'Ingestion & Data Quality': {
    bg: 'bg-cyan-50 dark:bg-cyan-950/50',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-200 dark:border-cyan-800',
  },
  'Users & RBAC': {
    bg: 'bg-purple-50 dark:bg-purple-950/50',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800',
  },
  'System Settings': {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
  },
  'AI Governance': {
    bg: 'bg-sky-50 dark:bg-sky-950/50',
    text: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-800',
  },
  'Environment & Demo': {
    bg: 'bg-orange-50 dark:bg-orange-950/50',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-200 dark:border-orange-800',
  },
};

export const AuthorizedPostAuditView: React.FC<AuthorizedPostAuditViewProps> = ({
  logs,
  onClearLogs,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'SUCCESS' | 'DENIED' | 'FAILED'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'timestamp_desc' | 'timestamp_asc' | 'duration_desc' | 'status'>('timestamp_desc');
  const [inspectingEntry, setInspectingEntry] = useState<AuthorizedPostLogEntry | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filter and sort logs
  const filteredLogs = useMemo(() => {
    return logs
      .filter((entry) => {
        if (selectedStatus !== 'ALL' && entry.status !== selectedStatus) return false;
        if (selectedCategory !== 'ALL' && entry.category !== selectedCategory) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchUrl = entry.url.toLowerCase().includes(q);
          const matchActor = entry.actorRole.toLowerCase().includes(q);
          const matchSummary = entry.actionSummary.toLowerCase().includes(q);
          const matchPayload = JSON.stringify(entry.payload).toLowerCase().includes(q);
          const matchError = entry.errorMessage?.toLowerCase().includes(q);
          const matchCode = String(entry.httpStatus).includes(q);
          return matchUrl || matchActor || matchSummary || matchPayload || matchError || matchCode;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'timestamp_desc') {
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
        }
        if (sortBy === 'timestamp_asc') {
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        }
        if (sortBy === 'duration_desc') {
          return b.durationMs - a.durationMs;
        }
        if (sortBy === 'status') {
          return a.status.localeCompare(b.status);
        }
        return 0;
      });
  }, [logs, selectedStatus, selectedCategory, searchQuery, sortBy]);

  // Aggregate stats
  const totalCalls = logs.length;
  const successCalls = logs.filter((l) => l.status === 'SUCCESS').length;
  const deniedCalls = logs.filter((l) => l.status === 'DENIED').length;
  const failedCalls = logs.filter((l) => l.status === 'FAILED').length;
  const avgLatencyMs =
    totalCalls > 0
      ? Math.round(logs.reduce((acc, curr) => acc + curr.durationMs, 0) / totalCalls)
      : 0;

  const handleCopyJson = async (entry: AuthorizedPostLogEntry) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(entry, null, 2));
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Log ID',
      'Timestamp (UTC)',
      'URL Endpoint',
      'Action Category',
      'Action Summary',
      'Actor Role',
      'Role Code',
      'Status',
      'HTTP Status',
      'Duration (ms)',
      'Guardrail Check',
      'Payload (JSON)',
      'Error Message',
    ];

    const rows = filteredLogs.map((entry) => [
      entry.id,
      entry.timestamp,
      entry.url,
      entry.category,
      entry.actionSummary,
      entry.actorRole,
      entry.roleCode,
      entry.status,
      entry.httpStatus,
      entry.durationMs,
      entry.guardrailNote || 'RBAC & human governance verified',
      JSON.stringify(entry.payload),
      entry.errorMessage || '',
    ]);

    exportRowsCsv('jansetu_mp_authorized_posts_audit.csv', headers, rows);
  };

  const handleExportJson = () => {
    const bundle = {
      platform: 'JanSetu MP — Preventive Governance Intelligence Platform',
      document: 'Authorized POST Operations Compliance Log',
      exportedAt: new Date().toISOString(),
      recordCount: filteredLogs.length,
      summary: {
        totalCalls,
        successCalls,
        deniedCalls,
        failedCalls,
        avgLatencyMs,
      },
      logs: filteredLogs,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jansetu_authorized_posts_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header section with compliance context */}
      <div className="civic-card rounded-2xl p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#0B2545] px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                Compliance & Transparency
              </span>
              <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                Live Audit Active
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-[#0B2545] dark:text-slate-100 md:text-2xl">
              Authorized POST Operations Audit Log
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 md:text-sm">
              Searchable, filterable ledger capturing all state-modifying <code className="font-mono text-xs font-semibold text-[#B45309] dark:text-amber-300">authorizedPost</code> operations.
              Documents caller roles, RBAC authorization decisions, request payloads, and latency for governance accountability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B2545] bg-[#0B2545] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#13315C] dark:border-amber-500 dark:bg-amber-600 dark:hover:bg-amber-500"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>

            {onClearLogs && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Clear client-side session audit entries? (Server audit logs in Cloud SQL remain permanent)')) {
                    onClearLogs();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Session</span>
              </button>
            )}
          </div>
        </div>

        {/* Aggregate KPI Grid */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
          <div className="rounded-xl border border-slate-200 bg-[#FAF8F3] p-4 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="text-[11px] font-bold text-slate-500 uppercase dark:text-slate-400">Total POST Calls</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-[#0B2545] dark:text-slate-100">{totalCalls}</span>
              <span className="text-xs text-slate-500">logged</span>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/30">
            <span className="text-[11px] font-bold text-emerald-800 uppercase dark:text-emerald-300">Success Rate</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {totalCalls > 0 ? Math.round((successCalls / totalCalls) * 100) : 100}%
              </span>
              <span className="text-xs text-emerald-800 dark:text-emerald-300">({successCalls} OK)</span>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/40 dark:bg-amber-950/30">
            <span className="text-[11px] font-bold text-amber-900 uppercase dark:text-amber-300">RBAC Policy Denials</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-[#B45309] dark:text-amber-400">{deniedCalls}</span>
              <span className="text-xs text-amber-900 dark:text-amber-300">403 Forbidden</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#FAF8F3] p-4 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="text-[11px] font-bold text-slate-500 uppercase dark:text-slate-400">Avg Roundtrip</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-[#0B2545] dark:text-slate-100">{avgLatencyMs}</span>
              <span className="text-xs text-slate-500">ms</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="civic-card flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by URL, payload, actor, HTTP code, or action summary..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder-slate-400 focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status selector */}
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as typeof selectedStatus)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#D97706] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              aria-label="Filter by Status"
            >
              <option value="ALL">All Statuses ({logs.length})</option>
              <option value="SUCCESS">Success ({successCalls})</option>
              <option value="DENIED">RBAC Denied ({deniedCalls})</option>
              <option value="FAILED">Failed ({failedCalls})</option>
            </select>
          </div>

          {/* Category selector */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#D97706] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label="Filter by Category"
          >
            <option value="ALL">All Categories</option>
            <option value="Cluster & Root Causes">Cluster & Root Causes</option>
            <option value="Interventions & Workflow">Interventions & Workflow</option>
            <option value="Alerts & Triage">Alerts & Triage</option>
            <option value="Ingestion & Data Quality">Ingestion & Data Quality</option>
            <option value="Users & RBAC">Users & RBAC</option>
            <option value="System Settings">System Settings</option>
            <option value="Environment & Demo">Environment & Demo</option>
          </select>

          {/* Sort selector */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#D97706] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              aria-label="Sort Order"
            >
              <option value="timestamp_desc">Newest First</option>
              <option value="timestamp_asc">Oldest First</option>
              <option value="duration_desc">Slowest Latency</option>
              <option value="status">By Status</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <section className="civic-card overflow-hidden rounded-2xl" aria-label="Authorized POST Actions Table">
        <div className="border-b border-[#E2DDD2] bg-[#FAF8F3] px-6 py-3.5 dark:border-slate-800 dark:bg-[#071322]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-bold text-[#0B2545] dark:text-slate-100">
                Logged Actions ({filteredLogs.length} of {totalCalls})
              </h3>
              {filteredLogs.length !== totalCalls && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                  Filtered
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Click any row or &ldquo;Inspect&rdquo; to view payload JSON
            </span>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShieldCheck className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              No authorized operations match the current filter.
            </p>
            <p className="mt-1 text-xs text-slate-500">Try adjusting your search terms or filter selections.</p>
            {(searchQuery || selectedStatus !== 'ALL' || selectedCategory !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedStatus('ALL');
                  setSelectedCategory('ALL');
                }}
                className="mt-4 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FA] font-semibold text-[#0B2545] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  <th scope="col" className="px-5 py-3">Timestamp</th>
                  <th scope="col" className="px-4 py-3">Endpoint &amp; Category</th>
                  <th scope="col" className="px-4 py-3">Action Summary</th>
                  <th scope="col" className="px-4 py-3">Actor &amp; Role</th>
                  <th scope="col" className="px-3 py-3 text-center">Status</th>
                  <th scope="col" className="px-3 py-3 text-right">Latency</th>
                  <th scope="col" className="px-4 py-3 text-center">Inspection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredLogs.map((entry) => {
                  const catStyle = CATEGORY_STYLES[entry.category] ?? {
                    bg: 'bg-slate-100',
                    text: 'text-slate-700',
                    border: 'border-slate-200',
                  };

                  return (
                    <tr
                      key={entry.id}
                      onClick={() => setInspectingEntry(entry)}
                      className="cursor-pointer transition-colors hover:bg-amber-50/40 dark:hover:bg-slate-800/60"
                    >
                      {/* Timestamp */}
                      <td className="px-5 py-3.5 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                        <div>{new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                        <div className="text-[10px] text-slate-400">{new Date(entry.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                      </td>

                      {/* Endpoint & Category */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-800 dark:bg-slate-700 dark:text-slate-200">
                            POST
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#0B2545] dark:text-slate-200">
                            {entry.endpoint}
                          </span>
                        </div>
                        <div className="mt-1">
                          <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}>
                            {entry.category}
                          </span>
                        </div>
                      </td>

                      {/* Action Summary */}
                      <td className="max-w-[280px] px-4 py-3.5">
                        <div className="font-medium text-[#0F172A] truncate dark:text-slate-200" title={entry.actionSummary}>
                          {entry.actionSummary}
                        </div>
                        {entry.guardrailNote && (
                          <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                            <ShieldCheck className="h-3 w-3 text-emerald-600 shrink-0" />
                            <span className="truncate">{entry.guardrailNote}</span>
                          </div>
                        )}
                      </td>

                      {/* Actor & Role */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {entry.actorRole}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {entry.roleCode} {entry.userEmail ? `· ${entry.userEmail}` : ''}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-3 py-3.5 text-center">
                        {entry.status === 'SUCCESS' ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            {entry.httpStatus} OK
                          </span>
                        ) : entry.status === 'DENIED' ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#B45309] dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <ShieldAlert className="h-3 w-3 text-[#B45309]" />
                            403 RBAC
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C] dark:border-red-800 dark:bg-red-950/60 dark:text-rose-300">
                            <AlertTriangle className="h-3 w-3 text-[#B91C1C]" />
                            {entry.httpStatus || 500}
                          </span>
                        )}
                      </td>

                      {/* Latency */}
                      <td className="px-3 py-3.5 text-right font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                        {entry.durationMs}ms
                      </td>

                      {/* Inspect button */}
                      <td className="px-4 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectingEntry(entry);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detailed Inspection Modal */}
      {inspectingEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setInspectingEntry(null)}
        >
          <div
            className="civic-card flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-[#0F1D32]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#E2DDD2] p-5 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-slate-700">
                    POST
                  </span>
                  <span className="font-mono text-sm font-bold text-[#0B2545] dark:text-slate-100">
                    {inspectingEntry.url}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      inspectingEntry.status === 'SUCCESS'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : inspectingEntry.status === 'DENIED'
                          ? 'bg-amber-100 text-[#B45309] dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-red-100 text-[#B91C1C] dark:bg-red-950 dark:text-rose-300'
                    }`}
                  >
                    HTTP {inspectingEntry.httpStatus} ({inspectingEntry.status})
                  </span>
                </div>
                <h3 id="audit-modal-title" className="mt-1.5 font-display text-base font-bold text-[#0B2545] dark:text-slate-100">
                  {inspectingEntry.actionSummary}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingEntry(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close Inspection Modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-xl border border-slate-200 bg-[#FAF8F3] p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Actor Role</span>
                  <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">{inspectingEntry.actorRole}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Role Code</span>
                  <p className="mt-0.5 font-mono font-medium text-slate-800 dark:text-slate-200">{inspectingEntry.roleCode}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Timestamp</span>
                  <p className="mt-0.5 font-mono text-slate-700 dark:text-slate-300">{new Date(inspectingEntry.timestamp).toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Latency</span>
                  <p className="mt-0.5 flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {inspectingEntry.durationMs} ms
                  </p>
                </div>
              </div>

              {/* Guardrail Check */}
              {inspectingEntry.guardrailNote && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <div className="flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>Compliance &amp; Guardrail Check</span>
                  </div>
                  <p className="mt-1 text-xs">{inspectingEntry.guardrailNote}</p>
                </div>
              )}

              {/* Error Message if any */}
              {inspectingEntry.errorMessage && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[#B91C1C] dark:border-red-900/60 dark:bg-red-950/40 dark:text-rose-200">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
                    <span>Rejection Reason</span>
                  </div>
                  <p className="mt-1 text-xs font-mono">{inspectingEntry.errorMessage}</p>
                </div>
              )}

              {/* Request Payload JSON */}
              <div>
                <div className="flex items-center justify-between pb-1.5">
                  <span className="flex items-center gap-1.5 font-display text-xs font-bold text-[#0B2545] dark:text-slate-200">
                    <FileCode className="h-3.5 w-3.5 text-amber-600" />
                    Request Payload (Body JSON)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyJson(inspectingEntry)}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Copy className="h-2.5 w-2.5" />
                    <span>{copiedId === inspectingEntry.id ? 'Copied!' : 'Copy JSON'}</span>
                  </button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-200 dark:border-slate-800">
                  {JSON.stringify(inspectingEntry.payload, null, 2)}
                </pre>
              </div>

              {/* Response Summary */}
              {inspectingEntry.responsePreview && (
                <div>
                  <span className="block pb-1.5 font-display text-xs font-bold text-[#0B2545] dark:text-slate-200">
                    Server Response Summary
                  </span>
                  <pre className="max-h-36 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                    {inspectingEntry.responsePreview}
                  </pre>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end border-t border-[#E2DDD2] bg-[#FAF8F3] p-4 dark:border-slate-800 dark:bg-[#071322]">
              <button
                type="button"
                onClick={() => setInspectingEntry(null)}
                className="rounded-lg bg-[#0B2545] px-4 py-2 text-xs font-semibold text-white hover:bg-[#13315C] dark:bg-amber-600 dark:hover:bg-amber-500"
              >
                Close Inspection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
