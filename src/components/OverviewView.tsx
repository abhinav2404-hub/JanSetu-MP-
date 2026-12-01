import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Bot,
  Box,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AuditEntry,
  DataEnvironmentMode,
  DepartmentQualitySignal,
  GovernanceAlertRecord,
  PilotDistrict,
  PilotSummaryMetrics,
  PreventiveInterventionRecord,
  RootCauseCluster,
  ViewId,
} from '../types/grievance';
import { DepartmentDonutSvg } from './AnalyticsCharts';
import { useLanguage } from './LanguageProvider';

interface OverviewViewProps {
  metrics: PilotSummaryMetrics;
  districts: PilotDistrict[];
  clusters: RootCauseCluster[];
  departmentSignals: DepartmentQualitySignal[];
  alerts: GovernanceAlertRecord[];
  interventions: PreventiveInterventionRecord[];
  auditLog: AuditEntry[];
  dataMode?: DataEnvironmentMode;
  activeDatasetLabel?: string;
  onNavigateView: (view: ViewId) => void;
  onInspectCluster: (clusterId: string) => void;
}

const DEMO_CIVIC_UPDATES = [
  {
    title: 'MP Government launches unified citizen preventive portal',
    summary:
      'Lok Seva Kendra centers streamline citizen grievance intake, multilingual tracking, and human-in-the-loop escalation across 52 districts.',
    date: '28 Nov 2026',
    tag: 'Citizen Portal',
    image: '/images/news_portal.png',
    category: 'Public Administration',
    problemContext: 'Queue congestion & service verification',
  },
  {
    title: 'Pre-monsoon infrastructure & drainage works audited',
    summary:
      'Major road corridor enhancements, drainage clearing, and rural PHE civil works verified to prevent seasonal repeat waterlogging complaints.',
    date: '26 Nov 2026',
    tag: 'Civil Infrastructure',
    image: '/images/news_infra.png',
    category: 'Drainage & Roads',
    problemContext: 'Sub-surface drainage & road potholes',
  },
  {
    title: 'Predictive Governance Initiative 2.0 across MP',
    summary:
      'Automated grievance pattern clustering, rolling backtest forecasting, and officer-approved preventive action workflows deployed.',
    date: '24 Nov 2026',
    tag: 'Digital MP',
    image: '/images/news_digital.png',
    category: 'Governance Intelligence',
    problemContext: 'Predictive root-cause detection',
  },
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  metrics,
  districts,
  clusters,
  departmentSignals,
  alerts,
  interventions,
  auditLog,
  dataMode = 'demo',
  activeDatasetLabel,
  onNavigateView,
  onInspectCluster,
}) => {
  const { t, language, languageCode, audienceMode, setAudienceMode, translateDynamicText } =
    useLanguage();
  const [timeframe, setTimeframe] = useState<'14d' | '30d' | '90d'>('30d');
  const [hoverTrendIdx, setHoverTrendIdx] = useState<number>(3);
  const [showPriorPeriod, setShowPriorPeriod] = useState<boolean>(true);

  const [translatedSummaries, setTranslatedSummaries] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const openAlertsCount = alerts.filter((a) => !a.status.startsWith('closed')).length;
  const activeInterventionsCount = interventions.filter(
    (i) => i.approvalStatus === 'in_progress' || i.approvalStatus === 'approved'
  ).length;
  const evaluatedInterventions = interventions.filter(
    (i) => i.approvalStatus === 'evaluated' || i.approvalStatus === 'completed'
  );
  const avgRepeatReduction =
    evaluatedInterventions.length > 0
      ? Math.round(
          evaluatedInterventions.reduce(
            (acc, i) => acc + Math.max(0, i.baselineRepeatPct - i.postRepeatPct),
            0
          ) / evaluatedInterventions.length
        )
      : 14;

  const estimatedResolvedCount = Math.round(
    (metrics.totalSampleTickets * metrics.actionClosureRatePct) / 100
  );
  const estimatedPendingCount = Math.max(0, metrics.totalSampleTickets - estimatedResolvedCount);

  const topDistrict = useMemo(
    () =>
      [...districts].sort(
        (a, b) => b.totalSampleGrievances - a.totalSampleGrievances
      )[0] ?? districts[0],
    [districts]
  );

  const topCluster = useMemo(
    () =>
      [...clusters].sort((a, b) => b.repeatRatePct - a.repeatRatePct)[0] ??
      clusters[0],
    [clusters]
  );

  const handleTranslateCluster = async (cluster: RootCauseCluster) => {
    setTranslatingId(cluster.id);
    setTranslateError(null);
    try {
      const source = `${cluster.title}. ${cluster.rootCauseHypothesis}`;
      const translated = await translateDynamicText(source);
      setTranslatedSummaries((prev) => ({ ...prev, [cluster.id]: translated }));
    } catch (err) {
      setTranslateError(
        err instanceof Error ? err.message : 'Unable to translate summary right now.'
      );
    } finally {
      setTranslatingId(null);
    }
  };

  const trendPoints = useMemo(() => {
    const scale = timeframe === '14d' ? 0.55 : timeframe === '90d' ? 2.4 : 1.0;
    const base = [
      { label: 'Nov 5', current: 48, prior: 62 },
      { label: 'Nov 9', current: 66, prior: 74 },
      { label: 'Nov 12', current: 84, prior: 80 },
      { label: 'Nov 16', current: 79, prior: 88 },
      { label: 'Nov 19', current: 96, prior: 92 },
      { label: 'Nov 23', current: 118, prior: 101 },
      { label: 'Nov 26', current: 112, prior: 108 },
      { label: 'Nov 30', current: 138, prior: 116 },
    ];
    return base.map((p) => ({
      label: p.label,
      current: Math.round(p.current * scale),
      prior: Math.round(p.prior * scale),
    }));
  }, [timeframe]);

  // =========================================================================
  // CITIZEN EASY VIEW (Accessible Citizen Portal Separate from Officer Dashboard)
  // =========================================================================
  if (audienceMode === 'citizen') {
    return (
      <div className="space-y-8">
        <section className="rounded-xl border border-[#173A63] bg-[#0B2545] p-7 text-white sm:p-9">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                <Globe className="h-3.5 w-3.5" />
                <span>
                  {language.nativeName} · {t.citizenMode}
                </span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {t.citizenHomeTitle}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-200 sm:text-base">
                {t.citizenHomeSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateView('intake')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B45309]"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>{t.reportIssueBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateView('assistant')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-[#13315C] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1A3F73]"
              >
                <Bot className="h-4 w-4" />
                <span>{t.speakHelpBtn}</span>
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigateView('intake')}
            className="civic-card group rounded-xl border-l-4 border-l-[#15803D] p-6 text-left hover:border-[#0B2545]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0B2545] dark:text-white">
              1. {t.reportIssueBtn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
              Write or speak about water, electricity, roads, or pension delays. Your name and phone number are automatically kept private.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D] group-hover:underline dark:text-emerald-300">
              <span>Open Simple Form</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('assistant')}
            className="civic-card group rounded-xl border-l-4 border-l-[#D97706] p-6 text-left hover:border-[#0B2545]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300">
              <Bot className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0B2545] dark:text-white">
              2. {t.speakHelpBtn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
              Chat or talk by voice in Hindi, Marathi, Tamil, Telugu, Bengali, or any of India&apos;s 22 scheduled languages.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] group-hover:underline dark:text-amber-300">
              <span>Start Voice or Chat</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('geospatial')}
            className="civic-card group rounded-xl border-l-4 border-l-[#0B2545] p-6 text-left hover:border-[#0B2545]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0B2545] dark:bg-slate-800 dark:text-amber-300">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0B2545] dark:text-white">
              3. {t.localMapBtn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
              Check active district repairs, Lok Seva Kendra locations, and ongoing service improvements near your block.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2545] group-hover:underline dark:text-amber-300">
              <span>Explore Map</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </button>
        </section>

        <section className="civic-card rounded-xl p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD2] pb-4 dark:border-[#1D3250]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B2545] dark:text-white">
                {t.commonIssuesBtn}
              </h2>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                Illustrative local fixes currently tracked across pilot districts.
                {languageCode !== 'en' && ` Click "${t.translateBtn}" to read in ${language.nativeName}.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAudienceMode('officer')}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
            >
              Switch to {t.officerMode}
            </button>
          </div>

          {translateError && (
            <div className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs text-[#B91C1C]">
              {translateError}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {clusters.slice(0, 4).map((cluster) => (
              <div
                key={cluster.id}
                className="flex flex-col justify-between rounded-xl border border-[#E2DDD2] bg-[#FAF8F3] p-5 dark:border-[#1D3250] dark:bg-[#091322]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
                    <span className="font-semibold text-[#15803D] dark:text-emerald-300">
                      {cluster.district} · {cluster.affectedBlocks.join(', ')}
                    </span>
                    <span className="font-mono text-[11px]">{cluster.department}</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#0B2545] dark:text-white">
                    {cluster.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#334155] dark:text-slate-300">
                    {translatedSummaries[cluster.id] ?? cluster.rootCauseHypothesis}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DDD2] pt-3 dark:border-[#1D3250]">
                  {languageCode !== 'en' ? (
                    <button
                      type="button"
                      disabled={translatingId === cluster.id}
                      onClick={() => void handleTranslateCluster(cluster)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-[#B45309] hover:bg-amber-200 disabled:opacity-60"
                    >
                      {translatingId === cluster.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Globe className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {translatedSummaries[cluster.id] ? t.translatedBadge : t.translateBtn}
                      </span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#475569] dark:text-slate-400">
                      Fix plan: {cluster.intervention.title}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onInspectCluster(cluster.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0B2545] hover:underline dark:text-amber-300"
                  >
                    <span>See Details</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // MODULE A: EXECUTIVE GOVERNANCE DASHBOARD (AUTHORIZED OFFICER PORTAL)
  // =========================================================================
  const kpiCards: Array<{
    title: string;
    value: string;
    subtext: string;
    accentClass: string;
    icon: React.ComponentType<{ className?: string }>;
    targetView: ViewId;
  }> = [
    {
      title: 'Total Grievances',
      value: metrics.totalSampleTickets.toLocaleString(),
      subtext: `${metrics.activeCandidatePatterns} systemic clusters tracked`,
      accentClass: 'border-l-4 border-l-[#0B2545] dark:border-l-sky-400',
      icon: FileText,
      targetView: 'grievances',
    },
    {
      title: 'Pending / Reopened',
      value: estimatedPendingCount.toLocaleString(),
      subtext: `${metrics.repeatComplaintRatePct}% repeat rate (${metrics.reopenedComplaintRatePct}% reopened)`,
      accentClass: 'border-l-4 border-l-[#D97706]',
      icon: RefreshCw,
      targetView: 'grievances',
    },
    {
      title: 'Action-Verified Resolved',
      value: estimatedResolvedCount.toLocaleString(),
      subtext: `${metrics.actionClosureRatePct}% closed with field verification`,
      accentClass: 'border-l-4 border-l-[#15803D]',
      icon: CheckCircle2,
      targetView: 'outcomes',
    },
    {
      title: 'Emerging Issue Alerts',
      value: String(openAlertsCount),
      subtext: `${alerts.filter((a) => a.potentialImpact === 'high').length} high-impact spikes`,
      accentClass: 'border-l-4 border-l-[#B91C1C]',
      icon: BellRing,
      targetView: 'alerts',
    },
    {
      title: 'Intervention Outcomes',
      value: `${activeInterventionsCount} active`,
      subtext: `-${avgRepeatReduction}% avg post-action repeat reduction`,
      accentClass: 'border-l-4 border-l-[#15803D]',
      icon: ShieldCheck,
      targetView: 'interventions',
    },
  ];

  const chartW = 580;
  const chartH = 190;
  const padX = 34;
  const padY = 22;
  const maxTrendY =
    Math.max(10, ...trendPoints.flatMap((tPt) => [tPt.current, tPt.prior])) * 1.15;
  const getTx = (i: number) =>
    padX + (i / Math.max(1, trendPoints.length - 1)) * (chartW - padX * 2);
  const getTy = (v: number) =>
    chartH - padY - (v / maxTrendY) * (chartH - padY * 2);
  const currentPath = trendPoints
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${getTx(i).toFixed(1)} ${getTy(p.current).toFixed(1)}`
    )
    .join(' ');
  const priorPath = trendPoints
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${getTx(i).toFixed(1)} ${getTy(p.prior).toFixed(1)}`
    )
    .join(' ');

  return (
    <div className="space-y-7">
      {/* Executive Header Action Toolbar */}
      <div className="civic-toolbar-glass flex flex-col justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2545] dark:text-white">
              Executive Governance Dashboard
            </h1>
            <span
              className={`font-mono text-[10px] font-bold tracking-wider uppercase ${
                dataMode === 'real'
                  ? 'text-[#15803D] dark:text-emerald-300'
                  : 'text-[#B45309] dark:text-amber-300'
              }`}
            >
              · {dataMode === 'real' ? 'REAL DATA MODE' : 'DEMO MODE — ILLUSTRATIVE SYNTHETIC DATA'}
              {activeDatasetLabel ? ` (${activeDatasetLabel})` : ''}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
            {t.dashboardSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Dashboard timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as '14d' | '30d' | '90d')}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
          >
            <option value="14d">Last 14 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>

          <button
            type="button"
            onClick={() => onNavigateView('predictions')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0B2545] transition-colors hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200 whitespace-nowrap"
          >
            <Activity className="h-3.5 w-3.5 text-[#D97706]" />
            <span>Forecast Engine</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('three3d')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0B2545] transition-colors hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200 whitespace-nowrap"
          >
            <Box className="h-3.5 w-3.5 text-[#15803D]" />
            <span>3D Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('interventions')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2545] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#13315C] dark:bg-[#15803D] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t.newIntervention}</span>
          </button>
        </div>
      </div>

      {/* 5 Crisp White Government KPI Cards (Zero Gradients / Zero Glows) */}
      <section aria-label="Executive Governance KPIs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {kpiCards.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <button
                key={kpi.title}
                type="button"
                onClick={() => onNavigateView(kpi.targetView)}
                className={`civic-card group ${kpi.accentClass} rounded-xl p-4 text-left hover:border-[#0B2545] dark:hover:border-amber-400`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF8F3] text-[#0B2545] dark:bg-[#13253F] dark:text-amber-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>

                <div className="mt-3 text-xs font-bold text-[#475569] dark:text-slate-300">
                  {kpi.title}
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#0B2545] tabular-nums dark:text-white">
                  {kpi.value}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-[#475569] dark:text-slate-400">
                  {kpi.subtext}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Row 2: Grievance Trend + Department Overview Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="civic-card rounded-xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                Grievance Volume Trend
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Click or hover markers to inspect period intake vs prior window
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B2545] dark:text-slate-200">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0B2545] dark:bg-sky-400" />
                This Period
              </span>
              <button
                type="button"
                onClick={() => setShowPriorPeriod((v) => !v)}
                className={`inline-flex items-center gap-1.5 font-medium transition-opacity ${
                  showPriorPeriod
                    ? 'text-[#475569] dark:text-slate-300'
                    : 'text-slate-400 opacity-60'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                Prior Period
              </button>
            </div>
          </div>

          <div className="mt-4">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full overflow-visible">
              <defs>
                <linearGradient id="ov-trend-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0B2545" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0B2545" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((f) => {
                const y = chartH - padY - f * (chartH - padY * 2);
                const labelVal = Math.round(maxTrendY * f);
                return (
                  <g key={f}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-[#E2DDD2] dark:text-[#1D3250]"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padX - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#475569] font-mono text-[9px] tabular-nums dark:fill-slate-400"
                    >
                      {labelVal}
                    </text>
                  </g>
                );
              })}

              <path
                d={`${currentPath} L ${getTx(trendPoints.length - 1).toFixed(1)} ${(chartH - padY).toFixed(1)} L ${getTx(0).toFixed(1)} ${(chartH - padY).toFixed(1)} Z`}
                fill="url(#ov-trend-fill)"
              />

              {showPriorPeriod && (
                <path
                  d={priorPath}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
              )}

              <path d={currentPath} fill="none" stroke="#0B2545" className="dark:stroke-sky-400" strokeWidth="2.6" />

              {trendPoints.map((pt, i) => {
                const cx = getTx(i);
                const cy = getTy(pt.current);
                const active = hoverTrendIdx === i;
                return (
                  <g
                    key={pt.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverTrendIdx(i)}
                    onClick={() => setHoverTrendIdx(i)}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 6 : 3.8}
                      fill={active ? '#D97706' : '#0B2545'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={cx}
                      y={chartH - 5}
                      textAnchor="middle"
                      className="fill-[#475569] font-mono text-[9px] dark:fill-slate-400"
                    >
                      {pt.label}
                    </text>
                    {active && (
                      <g
                        transform={`translate(${Math.min(Math.max(cx - 28, 12), chartW - 76)}, ${Math.max(cy - 34, 4)})`}
                      >
                        <rect width="60" height="22" rx="6" fill="#0B2545" />
                        <text
                          x="30"
                          y="14.5"
                          textAnchor="middle"
                          className="fill-white font-mono text-[10px] font-bold tabular-nums"
                        >
                          {pt.current} rec
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section className="civic-card rounded-xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                Department Distribution
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Share of de-identified complaints by MP department
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('analytics')}
              className="text-xs font-bold text-[#0B2545] hover:underline dark:text-amber-300"
            >
              Metrics →
            </button>
          </div>

          <div className="mt-5">
            <DepartmentDonutSvg
              items={departmentSignals.map((d) => ({
                label: d.shortName,
                value: d.sampleTickets,
              }))}
              totalLabel={`${metrics.totalSampleTickets}`}
            />
          </div>
        </section>
      </div>

      {/* Row 3: Official Department Performance Table + District Risk Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="civic-card rounded-xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                Department-Wise SLA &amp; Quality Performance
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Paper SLA closure vs verified 30-day repeat complaint burden
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('grievances')}
              className="text-xs font-bold text-[#0B2545] hover:underline dark:text-amber-300"
            >
              Inspect Records →
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD2] bg-[#FAF8F3] font-bold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200">
                  <th className="px-3 py-2.5">Department</th>
                  <th className="px-3 py-2.5 text-right">Volume</th>
                  <th className="px-3 py-2.5 text-right">Paper SLA %</th>
                  <th className="px-3 py-2.5 text-right">30d Reopen %</th>
                  <th className="px-3 py-2.5 text-right">Root Causes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD2] dark:divide-[#1D3250]">
                {departmentSignals.map((dept) => (
                  <tr
                    key={dept.department}
                    className="hover:bg-[#FAF8F3] dark:hover:bg-white/5"
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#0F172A] dark:text-slate-100">
                      {dept.department}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {dept.sampleTickets.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569] dark:text-slate-300">
                      {dept.paperClosureRatePct}%
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-bold tabular-nums ${
                        dept.thirtyDayReopenRatePct >= 22
                          ? 'text-[#B91C1C] dark:text-rose-400'
                          : 'text-[#B45309] dark:text-amber-300'
                      }`}
                    >
                      {dept.thirtyDayReopenRatePct}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#15803D] dark:text-emerald-300">
                      {dept.acceptedRootCauses}/{dept.totalRootCauses} verified
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* District-Level Risk Indicators */}
        <section className="civic-card rounded-xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                District-Level Risk Indicators
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Repeat burden &amp; action closure across MP pilot corridor
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('geospatial')}
              className="text-xs font-bold text-[#0B2545] hover:underline dark:text-amber-300"
            >
              Open Map →
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD2] bg-[#FAF8F3] font-bold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200">
                  <th className="px-2.5 py-2">District</th>
                  <th className="px-2.5 py-2 text-right">Repeat %</th>
                  <th className="px-2.5 py-2 text-right">Closure %</th>
                  <th className="px-2.5 py-2 text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD2] dark:divide-[#1D3250]">
                {districts.map((d) => {
                  const isHighRisk = d.repeatRatePct >= 20 || d.actionClosureRatePct < 68;
                  const isModerate = !isHighRisk && d.repeatRatePct >= 17;
                  return (
                    <tr key={d.id} className="hover:bg-[#FAF8F3] dark:hover:bg-white/5">
                      <td className="px-2.5 py-2 font-semibold text-[#0B2545] dark:text-white">
                        {d.name}{' '}
                        <span className="font-normal text-[#64748B]">({d.hindiName})</span>
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                        {d.repeatRatePct}%
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono text-[#15803D] tabular-nums dark:text-emerald-300">
                        {d.actionClosureRatePct}%
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono text-[11px] font-bold uppercase">
                        <span
                          className={
                            isHighRisk
                              ? 'text-[#B91C1C] dark:text-rose-400'
                              : isModerate
                                ? 'text-[#B45309] dark:text-amber-300'
                                : 'text-[#15803D] dark:text-emerald-300'
                          }
                        >
                          {isHighRisk ? 'High' : isModerate ? 'Watch' : 'Stable'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Row 4: Emerging Issue Alerts + Intervention Success + Navy AI Root-Cause Spotlight */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Emerging Issue Alerts */}
        <section className="civic-card flex flex-col justify-between rounded-xl p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                Emerging Issue Alerts
              </h2>
              <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            </div>

            <div className="mt-4 space-y-2.5">
              {alerts.slice(0, 3).map((al) => (
                <div
                  key={al.id}
                  className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 text-xs dark:border-[#1D3250] dark:bg-[#091322]"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-bold text-[#0B2545] dark:text-amber-300">
                      {al.alertCode} · {al.district}
                    </span>
                    <span
                      className={`font-bold uppercase ${
                        al.potentialImpact === 'high' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                      }`}
                    >
                      {al.potentialImpact}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-[#0F172A] dark:text-slate-100">
                    {al.title}
                  </div>
                  <div className="mt-1 text-[11px] text-[#475569] dark:text-slate-400">
                    {al.affectedVolume} complaints · Confidence {Math.round(al.confidenceScore * 100)}%
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateView('alerts')}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
          >
            <span>Review All {openAlertsCount} Alerts</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>

        {/* Intervention Outcomes & Recent Audit Trail */}
        <section className="civic-card flex flex-col justify-between rounded-xl p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
              <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                Intervention Outcomes &amp; Audit
              </h2>
              <button
                type="button"
                onClick={() => onNavigateView('outcomes')}
                className="text-xs font-bold text-[#15803D] hover:underline dark:text-emerald-300"
              >
                Outcomes →
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {interventions.slice(0, 2).map((intv) => (
                <div
                  key={intv.id}
                  className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 text-xs dark:border-[#1D3250] dark:bg-[#091322]"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-bold text-[#0B2545] dark:text-white">
                      {intv.interventionCode} · {intv.district}
                    </span>
                    <span className="font-bold text-[#15803D] uppercase dark:text-emerald-300">
                      {intv.approvalStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-[#0F172A] dark:text-slate-100">
                    {intv.title}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#475569] tabular-nums dark:text-slate-400">
                    Repeat: {intv.baselineRepeatPct}% → {intv.postRepeatPct}% · Days:{' '}
                    {intv.baselineResolutionDays}d → {intv.postResolutionDays}d
                  </div>
                </div>
              ))}

              {auditLog.slice(0, 1).map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-[#E2DDD2] bg-white p-2.5 text-[11px] dark:border-[#1D3250] dark:bg-[#0F1D32]"
                >
                  <div className="font-mono font-bold text-[#0B2545] dark:text-amber-300">
                    Latest Audit: {entry.eventType} ({entry.targetId})
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[#475569] dark:text-slate-400">
                    {entry.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateView('intake')}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
          >
            <Activity className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Open Data Quality Lab / Intake</span>
          </button>
        </section>

        {/* Authoritative Navy AI Root-Cause Spotlight */}
        <section className="flex flex-col justify-between rounded-xl border border-[#173A63] bg-[#0B2545] p-6 text-white lg:col-span-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" />
                <span>AI Root-Cause Spotlight</span>
              </span>
              <span className="font-mono text-[11px]">
                Top District: {topDistrict?.name}
              </span>
            </div>

            <h3 className="mt-3 font-display text-lg font-bold leading-snug text-white">
              {topCluster?.title}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-slate-200">
              {topCluster?.rootCauseHypothesis.slice(0, 175)}...
            </p>
          </div>

          <div className="mt-5 border-t border-white/15 pt-4 flex items-center justify-between gap-2">
            <div className="font-mono text-[11px] text-amber-300 tabular-nums">
              {topCluster?.repeatRatePct}% repeat · {Math.round((topCluster?.confidenceScore ?? 0.85) * 100)}% AI conf.
            </div>
            <button
              type="button"
              onClick={() =>
                topCluster
                  ? onInspectCluster(topCluster.id)
                  : onNavigateView('clusters')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#B45309]"
            >
              <span>Inspect &amp; Override</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Governance Updates & Pilot Milestones */}
      <section className="civic-card rounded-xl p-6">
        <div className="flex items-center justify-between gap-3 border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-[#0B2545] dark:text-amber-300" />
            <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
              Governance Updates &amp; Pilot Milestones
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigateView('governance')}
              className="inline-flex items-center gap-1 font-bold text-[#15803D] hover:underline dark:text-emerald-300"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Audit Ledger</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('reports')}
              className="inline-flex items-center gap-1 font-bold text-[#0B2545] hover:underline dark:text-amber-300"
            >
              <span>Reports</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {DEMO_CIVIC_UPDATES.map((item) => (
            <article
              key={item.title}
              className="overflow-hidden rounded-xl border border-[#E2DDD2] bg-white dark:border-[#1D3250] dark:bg-[#091322]"
            >
              <div className="relative h-36 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-2 left-3 rounded bg-[#0B2545]/90 px-2 py-0.5 text-[10px] font-bold text-white">
                  {item.category}
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between text-[11px] text-[#475569] dark:text-slate-400">
                  <span className="font-bold text-[#15803D] dark:text-emerald-300">
                    {item.tag}
                  </span>
                  <span>{item.date}</span>
                </div>
                <h3 className="mt-1.5 font-display text-sm font-bold text-[#0B2545] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-slate-400 line-clamp-2">
                  {item.summary}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
