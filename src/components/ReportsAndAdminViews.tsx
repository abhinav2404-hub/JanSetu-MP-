import React, { useState } from 'react';
import {
  Download,
  FileText,
  Loader2,
  Printer,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type {
  ExportJobRecord,
  OfficerAccountRecord,
  PermissionCode,
  PilotDistrict,
  PilotStatePayload,
  RoleCode,
  RoleDefinition,
  TaxonomyCategoryRecord,
} from '../types/grievance';
import { exportRowsCsv } from './AnalyticsCharts';

const ALL_PERMISSIONS: PermissionCode[] = [
  'read_dashboards',
  'read_aggregates',
  'read_redacted_evidence',
  'upload_datasets',
  'approve_datasets',
  'review_patterns',
  'review_alerts',
  'assign_interventions',
  'approve_interventions',
  'export_reports',
  'manage_users',
  'manage_permissions',
  'read_audit_logs',
  'manage_ai_models',
];

export const ReportsView: React.FC<{
  exportsList: ExportJobRecord[];
  pilotState: PilotStatePayload;
  onGenerateExport: (params: {
    reportType: string;
    format: 'CSV' | 'JSON' | 'PDF_PRINT';
    filtersSummary: string;
  }) => Promise<void>;
}> = ({ exportsList, pilotState, onGenerateExport }) => {
  const [reportType, setReportType] = useState('Executive Preventive Brief');
  const [districtScope, setDistrictScope] = useState('All 5 Pilot Districts');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async (format: 'CSV' | 'JSON' | 'PDF_PRINT') => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onGenerateExport({
        reportType,
        format,
        filtersSummary: `${districtScope} · Illustrative Demo Data`,
      });

      if (format === 'CSV') {
        exportRowsCsv(
          'jansetu_mp_executive_clusters.csv',
          ['Cluster Code', 'Title', 'Department', 'District', 'Tickets', 'Repeat %', 'Intervention Status'],
          pilotState.clusters.map((c) => [
            c.clusterCode,
            c.title,
            c.department,
            c.district,
            c.ticketCount,
            c.repeatRatePct,
            c.intervention.status,
          ])
        );
      } else if (format === 'JSON') {
        const payload = {
          platform: 'JanSetu MP — Preventive Governance Intelligence',
          isDemoData: true,
          notice: 'ILLUSTRATIVE DEMO DATA — NOT LIVE GOVERNMENT DATA',
          generatedAt: new Date().toISOString(),
          filters: districtScope,
          metrics: pilotState.metrics,
          clusters: pilotState.clusters.map((c) => ({
            clusterCode: c.clusterCode,
            title: c.title,
            department: c.department,
            district: c.district,
            repeatRatePct: c.repeatRatePct,
            reviewDecision: c.reviewDecision,
            intervention: c.intervention,
          })),
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'jansetu_mp_report.json';
        a.click();
        URL.revokeObjectURL(url);
      } else {
        window.print();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="civic-card rounded-2xl p-6">
        <div className="border-b border-[#EAE5D8] pb-4 dark:border-[#1E3B42]">
          <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-slate-100">
            Authorized Report Generation &amp; Governance Exports
          </h2>
          <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
            Exports include mandatory &quot;ILLUSTRATIVE DEMO DATA — NOT LIVE GOVERNMENT DATA&quot; watermarks, active scope filters, and formula injection protections.
          </p>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded border border-[#B54747]/40 bg-red-50 px-3 py-2 text-xs text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#263746] dark:text-slate-300">
              Report Template
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="mt-1.5 w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option>Executive Preventive Brief</option>
              <option>District Repeat &amp; Reopen Diagnostics</option>
              <option>Departmental Root Cause Ledger</option>
              <option>Intervention Closure Summary</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#263746] dark:text-slate-300">
              District Scope
            </label>
            <select
              value={districtScope}
              onChange={(e) => setDistrictScope(e.target.value)}
              className="mt-1.5 w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option>All 5 Pilot Districts</option>
              {pilotState.districts.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name} ({d.hindiName})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerate('CSV')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6B46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145338] disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Generate &amp; Download CSV
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerate('JSON')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-4 py-2 text-xs font-semibold text-[#142A2E] hover:bg-[#F7F5EE] disabled:opacity-50 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5" />
            Export De-Identified JSON
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerate('PDF_PRINT')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F353A]/30 bg-[#0F353A]/8 px-4 py-2 text-xs font-semibold text-[#0F353A] hover:bg-[#0F353A]/15 disabled:opacity-50 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200"
          >
            <Printer className="h-3.5 w-3.5" />
            Printable Briefing (PDF)
          </button>
        </div>
      </section>

      <section className="civic-card overflow-hidden rounded-2xl">
        <div className="border-b border-[#EAE5D8] px-6 py-4 dark:border-[#1E3B42]">
          <h3 className="font-display text-sm font-bold text-[#0F353A] dark:text-slate-100">
            Authorized Export History ({exportsList.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F4F7FA] font-semibold text-[#153653] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                <th className="px-6 py-2.5">Report Type</th>
                <th className="px-4 py-2.5">Format</th>
                <th className="px-4 py-2.5">Applied Filters</th>
                <th className="px-4 py-2.5">Requested By</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-6 py-2.5">Expires At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {exportsList.map((job) => (
                <tr key={job.id}>
                  <td className="px-6 py-3 font-medium text-[#263746] dark:text-slate-200">
                    {job.reportType}
                  </td>
                  <td className="px-4 py-3 font-mono">{job.format}</td>
                  <td className="px-4 py-3 text-[#667987] dark:text-slate-400">
                    {job.filtersSummary}
                  </td>
                  <td className="px-4 py-3">{job.requestedBy}</td>
                  <td className="px-4 py-3 font-mono uppercase text-[#287A59] dark:text-emerald-400">
                    {job.status}
                  </td>
                  <td className="px-6 py-3 font-mono text-[#667987] tabular-nums dark:text-slate-400">
                    {job.expiresAt}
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

export const AdminView: React.FC<{
  users: OfficerAccountRecord[];
  roles: RoleDefinition[];
  taxonomy: TaxonomyCategoryRecord[];
  districts: PilotDistrict[];
  settings: Array<{ key: string; value: Record<string, unknown>; updatedBy: string }>;
  onInviteUser: (payload: {
    email: string;
    fullName: string;
    roleCode: RoleCode;
    departmentScope: string;
    districtScope: string;
  }) => Promise<void>;
  onUpdateUserStatus: (id: string, status: 'active' | 'invited' | 'locked') => Promise<void>;
  onUpdateRolePermissions: (code: RoleCode, permissions: PermissionCode[]) => Promise<void>;
  onCreateTaxonomy: (payload: {
    code: string;
    department: string;
    categoryName: string;
    serviceStandard: string;
    slaDays: number;
  }) => Promise<void>;
  onUpdateSetting: (key: string, value: Record<string, unknown>) => Promise<void>;
}> = ({
  users,
  roles,
  taxonomy,
  districts,
  settings,
  onInviteUser,
  onUpdateUserStatus,
  onUpdateRolePermissions,
  onCreateTaxonomy,
  onUpdateSetting,
}) => {
  const [tab, setTab] = useState<'users' | 'roles' | 'geography' | 'taxonomy' | 'settings'>('users');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // User invite state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<RoleCode>('district_officer');
  const [inviteDept, setInviteDept] = useState('Public Health Engineering');
  const [inviteDist, setInviteDist] = useState('Sehore');

  // Taxonomy create state
  const [taxCode, setTaxCode] = useState('');
  const [taxDept, setTaxDept] = useState('Public Health Engineering');
  const [taxCat, setTaxCat] = useState('');
  const [taxSla, setTaxSla] = useState(7);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Admin operation denied or failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Sub-navigation Tabs */}
      <div className="civic-toolbar-glass flex flex-wrap items-center gap-1.5 rounded-2xl p-2">
        {(
          [
            { id: 'users', label: `Officer Accounts (${users.length})` },
            { id: 'roles', label: `RBAC Role Matrix (${roles.length})` },
            { id: 'geography', label: `Departments & Districts (${districts.length})` },
            { id: 'taxonomy', label: `Taxonomy (${taxonomy.length})` },
            { id: 'settings', label: 'System Guardrails' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-[#0F353A] text-white dark:bg-[#1B6B46]'
                : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#B54747]/40 bg-red-50 px-4 py-3 text-xs font-medium text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => {
                await onInviteUser({
                  email: inviteEmail,
                  fullName: inviteName,
                  roleCode: inviteRole,
                  departmentScope: inviteDept,
                  districtScope: inviteDist,
                });
                setInviteEmail('');
                setInviteName('');
              });
            }}
            className="civic-card rounded-2xl p-6"
          >
            <h3 className="font-display text-sm font-bold text-[#0F353A] dark:text-slate-100">
              Invite / Provision Officer Account
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="officer@mp-pilot.example"
                className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              />
              <input
                type="text"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Full Name"
                className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as RoleCode)}
                className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              >
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={inviteDept}
                onChange={(e) => setInviteDept(e.target.value)}
                placeholder="Department Scope"
                className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              />
              <select
                aria-label="District Scope"
                value={inviteDist}
                onChange={(e) => setInviteDist(e.target.value)}
                className="rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              >
                <option value="All 5 Pilot Districts">All 5 Pilot Districts</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1B6B46] px-3 py-2 text-xs font-semibold text-white hover:bg-[#145338] disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Invite Officer
              </button>
            </div>
          </form>

          <div className="civic-card overflow-x-auto rounded-2xl">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FA] font-semibold text-[#153653] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  <th className="px-5 py-3">Officer</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3">MFA</th>
                  <th className="px-5 py-3">Status Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium text-[#263746] dark:text-slate-200">
                      {u.fullName}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#667987] dark:text-slate-400">
                      {u.email}
                    </td>
                    <td className="px-4 py-3 font-mono">{u.roleCode}</td>
                    <td className="px-4 py-3 text-[#667987] dark:text-slate-400">
                      {u.districtScope} · {u.departmentScope}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {u.mfaEnabled ? 'Enforced' : 'Optional'}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={u.status}
                        disabled={busy}
                        onChange={(e) =>
                          void runAction(() =>
                            onUpdateUserStatus(
                              u.id,
                              e.target.value as 'active' | 'invited' | 'locked'
                            )
                          )
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="active">Active</option>
                        <option value="invited">Invited</option>
                        <option value="locked">Locked</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          {roles.map((r) => (
            <div
              key={r.code}
              className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121D2D]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-semibold text-[#153653] dark:text-slate-100">
                    {r.name}{' '}
                    <span className="font-mono text-xs text-[#667987]">({r.code})</span>
                  </h4>
                  <p className="text-xs text-[#667987] dark:text-slate-400">{r.description}</p>
                </div>
                <span className="font-mono text-[11px] text-[#176B87] dark:text-sky-400">
                  {r.requiresMfa ? 'MFA Required' : 'Standard SSO'} · {r.permissions.length} perms
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {ALL_PERMISSIONS.map((perm) => {
                  const has = r.permissions.includes(perm);
                  return (
                    <label
                      key={perm}
                      className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5 text-[11px] dark:border-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={has}
                        disabled={busy || r.code === 'platform_super_admin'}
                        onChange={() => {
                          const next = has
                            ? r.permissions.filter((p) => p !== perm)
                            : [...r.permissions, perm];
                          void runAction(() => onUpdateRolePermissions(r.code, next));
                        }}
                        className="accent-[#176B87]"
                      />
                      <span className="font-mono truncate">{perm}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'geography' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {districts.map((d) => (
            <div
              key={d.id}
              className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121D2D]"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-semibold text-[#153653] dark:text-slate-100">
                  {d.name} ({d.hindiName})
                </h4>
                <span className="font-mono text-xs text-[#667987]">
                  k ≥ 5 Anonymity Active
                </span>
              </div>
              <div className="mt-2 text-xs text-[#667987] dark:text-slate-400">
                Blocks / Tehsils ({d.blocks.length}):{' '}
                {d.blocks.map((b) => b.name).join(', ')}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'taxonomy' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => {
                await onCreateTaxonomy({
                  code: taxCode,
                  department: taxDept,
                  categoryName: taxCat,
                  serviceStandard: 'MP Lok Seva Benchmark SLA (Illustrative)',
                  slaDays: taxSla,
                });
                setTaxCode('');
                setTaxCat('');
              });
            }}
            className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121D2D]"
          >
            <h3 className="font-display text-sm font-semibold text-[#153653] dark:text-slate-100">
              Add Versioned Grievance Taxonomy Category
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                value={taxCode}
                onChange={(e) => setTaxCode(e.target.value)}
                placeholder="Code (e.g. PHE-05)"
                className="rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                required
                value={taxDept}
                onChange={(e) => setTaxDept(e.target.value)}
                placeholder="Department"
                className="rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                required
                value={taxCat}
                onChange={(e) => setTaxCat(e.target.value)}
                placeholder="Category Name"
                className="rounded border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={taxSla}
                  onChange={(e) => setTaxSla(Number(e.target.value))}
                  className="w-20 rounded border border-slate-300 bg-white px-2 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 rounded bg-[#153653] px-3 py-2 text-xs font-medium text-white hover:bg-[#176B87]"
                >
                  Add
                </button>
              </div>
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121D2D]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FA] font-semibold text-[#153653] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  <th className="px-5 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Service Standard</th>
                  <th className="px-4 py-2.5">SLA</th>
                  <th className="px-5 py-2.5">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {taxonomy.map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3 font-mono font-semibold">{t.code}</td>
                    <td className="px-4 py-3">{t.department}</td>
                    <td className="px-4 py-3 font-medium">{t.categoryName}</td>
                    <td className="px-4 py-3 text-[#667987] dark:text-slate-400">
                      {t.serviceStandard}
                    </td>
                    <td className="px-4 py-3 font-mono">{t.slaDays}d</td>
                    <td className="px-5 py-3 font-mono">{t.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {settings.map((s) => (
            <div
              key={s.key}
              className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121D2D]"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#153653] dark:text-sky-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {s.key}
                </span>
                <span className="text-[11px] text-[#667987] dark:text-slate-400">
                  By {s.updatedBy}
                </span>
              </div>
              <pre className="mt-3 rounded bg-[#F4F7FA] p-3 font-mono text-xs text-[#263746] dark:bg-slate-900 dark:text-slate-300">
                {JSON.stringify(s.value, null, 2)}
              </pre>
              {s.key === 'ai_governance' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(() =>
                      onUpdateSetting('ai_governance', {
                        ...s.value,
                        external_ai_enabled: !s.value.external_ai_enabled,
                      })
                    )
                  }
                  className="mt-3 rounded border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                >
                  Toggle External AI Gate
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
