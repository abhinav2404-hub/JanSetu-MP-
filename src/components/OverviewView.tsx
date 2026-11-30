import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Bot,
  Box,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Globe,
  Layers,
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
  DepartmentQualitySignal,
  GovernanceAlertRecord,
  PilotDistrict,
  PilotSummaryMetrics,
  PreventiveInterventionRecord,
  RootCauseCluster,
  ViewId,
} from '../types/grievance';
import { motion } from 'framer-motion';
import { DepartmentDonutSvg } from './AnalyticsCharts';
import { AiCircuitVisual, CivicNewsCardArt } from './CivicBrandArt';
import { useLanguage } from './LanguageProvider';

interface OverviewViewProps {
  metrics: PilotSummaryMetrics;
  districts: PilotDistrict[];
  clusters: RootCauseCluster[];
  departmentSignals: DepartmentQualitySignal[];
  alerts: GovernanceAlertRecord[];
  interventions: PreventiveInterventionRecord[];
  auditLog: AuditEntry[];
  onNavigateView: (view: ViewId) => void;
  onInspectCluster: (clusterId: string) => void;
}

const DEMO_CIVIC_UPDATES = [
  {
    title: 'MP Government launches new citizen service portal',
    summary:
      'Lok Seva Kendra centers streamline citizen grievance intake, multilingual tracking, and human-in-the-loop escalation across all 52 districts.',
    date: '28 Nov 2026',
    tag: 'Citizen Portal',
    image: '/images/news_portal.png',
    category: 'Public Administration',
    problemContext: 'Queue congestion & service verification',
  },
  {
    title: 'Infrastructure projects across Madhya Pradesh',
    summary:
      'Major road corridor enhancements, drainage clearing, and rural PWD civil works audited to prevent seasonal repeat waterlogging complaints.',
    date: '26 Nov 2026',
    tag: 'Civil Infrastructure',
    image: '/images/news_infra.png',
    category: 'Drainage & Roads',
    problemContext: 'Sub-surface drainage & road potholes',
  },
  {
    title: 'Digital Governance Initiative 2.0',
    summary:
      'Real-time automated grievance pattern clustering and preventive administrative intervention workflows deployed across key departments.',
    date: '24 Nov 2026',
    tag: 'Digital MP',
    image: '/images/news_digital.png',
    category: 'Tech & Governance',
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

  const openAlertsCount = alerts.filter((a) => !a.status.startsWith('closed')).length;
  const activeInterventionsCount = interventions.filter(
    (i) => i.approvalStatus === 'in_progress' || i.approvalStatus === 'approved'
  ).length;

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
    try {
      const source = `${cluster.title}. ${cluster.rootCauseHypothesis}`;
      const translated = await translateDynamicText(source);
      setTranslatedSummaries((prev) => ({ ...prev, [cluster.id]: translated }));
    } finally {
      setTranslatingId(null);
    }
  };

  // Smooth overview trend curve scaled cleanly by timeframe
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
  // CITIZEN EASY VIEW (Simple, Jargon-Free Guide for Normal People)
  // =========================================================================
  if (audienceMode === 'citizen') {
    return (
      <div className="space-y-8">
        {/* Friendly Deep-Teal Citizen Welcome Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#123B40] via-[#0E2F34] to-[#081F23] p-7 text-white shadow-lg sm:p-10">
          <div className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full border border-white/10" />
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-teal-100 backdrop-blur-md">
                <Globe className="h-3.5 w-3.5 text-[#E4A86E]" />
                <span>
                  {language.nativeName} · {t.citizenMode}
                </span>
              </div>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {t.citizenHomeTitle}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-teal-50/90 sm:text-base">
                {t.citizenHomeSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateView('intake')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D9823B] px-5 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-[#c36f2b]"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>{t.reportIssueBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateView('assistant')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <Bot className="h-4 w-4" />
                <span>{t.speakHelpBtn}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 3 Plain-Language Steps for Everyone */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigateView('intake')}
            className="civic-card group rounded-2xl p-6 text-left hover:-translate-y-0.5"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-[#1B6B46] dark:bg-emerald-950/60 dark:text-emerald-300">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0F353A] dark:text-white">
              1. {t.reportIssueBtn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6E72] dark:text-slate-300">
              Write or speak about water, electricity, roads, or pension delays. Your name and phone number are automatically kept private.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#1B6B46] group-hover:underline dark:text-emerald-300">
              <span>Open Simple Form</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('assistant')}
            className="civic-card group rounded-2xl p-6 text-left hover:-translate-y-0.5"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300">
              <Bot className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0F353A] dark:text-white">
              2. {t.speakHelpBtn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6E72] dark:text-slate-300">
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
            className="civic-card group rounded-2xl p-6 text-left hover:-translate-y-0.5"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-[#0F353A] dark:bg-teal-950/60 dark:text-teal-300">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#0F353A] dark:text-white">
              3. {t.localMapBtn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6E72] dark:text-slate-300">
              Check active district repairs, Lok Seva Kendra locations, and ongoing service improvements near your block.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#0F353A] group-hover:underline dark:text-teal-300">
              <span>Explore Map</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </button>
        </section>

        {/* Plain-Language Local Fixes with On-Demand Translation to User's Indian Language */}
        <section className="civic-card rounded-2xl p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F353A] dark:text-white">
                {t.commonIssuesBtn}
              </h2>
              <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
                Illustrative sample issues currently tracked across pilot districts.
                {languageCode !== 'en' && ` Click "${t.translateBtn}" to read in ${language.nativeName}.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAudienceMode('officer')}
              className="rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F353A] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-teal-200"
            >
              Switch to {t.officerMode}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {clusters.slice(0, 4).map((cluster) => (
              <div
                key={cluster.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white/80 p-5 dark:border-[#1E3B42] dark:bg-[#0A1A1E]/80"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5A6E72] dark:text-slate-400">
                    <span className="font-semibold text-[#1B6B46] dark:text-emerald-300">
                      {cluster.district} · {cluster.affectedBlocks.join(', ')}
                    </span>
                    <span className="font-mono text-[11px]">{cluster.department}</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#0F353A] dark:text-white">
                    {cluster.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#4A5D61] dark:text-slate-300">
                    {translatedSummaries[cluster.id] ?? cluster.rootCauseHypothesis}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE3] pt-3 dark:border-[#1E3B42]">
                  {languageCode !== 'en' ? (
                    <button
                      type="button"
                      disabled={translatingId === cluster.id}
                      onClick={() => void handleTranslateCluster(cluster)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5EFE1] px-3 py-1.5 text-xs font-bold text-[#9A4D12] hover:bg-[#ECDCC0] disabled:opacity-60"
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
                    <span className="text-[11px] font-medium text-[#5A6E72]">
                      Fix plan: {cluster.intervention.title}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onInspectCluster(cluster.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1B6B46] hover:underline dark:text-emerald-300"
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
  // GOVERNMENT OFFICER GOVERNANCE INTELLIGENCE VIEW
  // =========================================================================
  const kpiCards: Array<{
    title: string;
    value: string;
    delta: string;
    gradient: string;
    icon: React.ComponentType<{ className?: string }>;
    targetView: ViewId;
  }> = [
    {
      title: t.kpiRecords,
      value: metrics.totalSampleTickets.toLocaleString(),
      delta: '+9.2% intake',
      gradient: 'from-[#123E43] to-[#0B272B]',
      icon: FileText,
      targetView: 'analytics',
    },
    {
      title: t.kpiGroups,
      value: String(metrics.activeCandidatePatterns),
      delta: `${metrics.totalNearDuplicatesGrouped} near-dups`,
      gradient: 'from-[#1B6B46] to-[#114A30]',
      icon: Layers,
      targetView: 'clusters',
    },
    {
      title: t.kpiAlerts,
      value: String(openAlertsCount),
      delta: `${alerts.filter((a) => a.potentialImpact === 'high').length} high impact`,
      gradient: 'from-[#D9823B] to-[#9E4F12]',
      icon: BellRing,
      targetView: 'alerts',
    },
    {
      title: t.kpiRepeat,
      value: `${metrics.repeatComplaintRatePct}%`,
      delta: `${metrics.repeatDeltaVsBaselinePct}% vs baseline`,
      gradient: 'from-[#1F5C6E] to-[#113744]',
      icon: RefreshCw,
      targetView: 'analytics',
    },
    {
      title: t.kpiInterventions,
      value: String(activeInterventionsCount),
      delta: `${metrics.actionClosureRatePct}% closed`,
      gradient: 'from-[#2A7862] to-[#16493B]',
      icon: CheckCircle2,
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
    <div className="space-y-8">
      {/* Glassmorphic Header Action Toolbar */}
      <div className="civic-toolbar-glass flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0F353A] dark:text-white">
              {t.dashboardTitle}
            </h1>
            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#9A4D12] uppercase dark:text-amber-300">
              · ILLUSTRATIVE DEMO DATA — NOT LIVE GOVERNMENT DATA
            </span>
          </div>
          <p className="mt-1 text-sm text-[#5A6E72] dark:text-slate-400">
            {t.dashboardSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Dashboard timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as '14d' | '30d' | '90d')}
            className="rounded-xl border border-[#DDD7C8] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#0F353A] focus:border-[#D9823B] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            <option value="14d">Last 14 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>

          <button
            type="button"
            onClick={() => onNavigateView('three3d')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F353A]/20 bg-white/90 px-3.5 py-2 text-xs font-bold text-[#0F353A] transition-colors hover:bg-[#F5EFE1] dark:border-[#2B4E56] dark:bg-[#0D2126] dark:text-teal-200 whitespace-nowrap"
          >
            <Box className="h-3.5 w-3.5 text-[#1B6B46]" />
            <span>3D Graphs</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('interventions')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6B46] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#145338] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t.newIntervention}</span>
          </button>
        </div>
      </div>

      {/* 5 Subtle-Gradient Civic KPI Cards */}
      <section aria-label="Primary Governance KPIs">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {kpiCards.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <button
                key={kpi.title}
                type="button"
                onClick={() => onNavigateView(kpi.targetView)}
                className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${kpi.gradient} p-5 text-left text-white shadow-md transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-lg`}
              >
                <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-white/10" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-white/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums">
                    {kpi.value}
                  </span>
                  <span className="text-xs font-semibold text-white/85">{kpi.title}</span>
                </div>

                <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-100">
                  <span>↑ {kpi.delta}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Middle Row: Grievance Trend + Department Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Grievance Trend Chart */}
        <section className="civic-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
                Grievance Trend
              </h2>
              <p className="text-xs text-[#5A6E72] dark:text-slate-400">
                Hover markers to inspect intake volume across selected timeframe
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F353A] dark:text-slate-200">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1B6B46]" />
                This Period
              </span>
              <button
                type="button"
                onClick={() => setShowPriorPeriod((v) => !v)}
                className={`inline-flex items-center gap-1.5 font-medium transition-opacity ${
                  showPriorPeriod
                    ? 'text-[#5A6E72] dark:text-slate-300'
                    : 'text-slate-400 opacity-60'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#D9823B]" />
                Last Period
              </button>
            </div>
          </div>

          <div className="mt-5">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full overflow-visible">
              <defs>
                <linearGradient id="ov-trend-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1B6B46" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#1B6B46" stopOpacity="0.01" />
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
                      className="text-[#E5E0D5] dark:text-[#1E3B42]"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padX - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#5A6E72] font-mono text-[9px] tabular-nums"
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
                  stroke="#D9823B"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
              )}

              <path d={currentPath} fill="none" stroke="#1B6B46" strokeWidth="2.8" />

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
                      r={active ? 6.5 : 4}
                      fill={active ? '#0F353A' : '#1B6B46'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={cx}
                      y={chartH - 5}
                      textAnchor="middle"
                      className="fill-[#5A6E72] font-mono text-[9px]"
                    >
                      {pt.label}
                    </text>
                    {active && (
                      <g transform={`translate(${Math.min(Math.max(cx - 28, 12), chartW - 76)}, ${Math.max(cy - 34, 4)})`}>
                        <rect width="58" height="22" rx="8" fill="#0F353A" />
                        <text
                          x="29"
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

        {/* Department-wise Overview Donut */}
        <section className="civic-card rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
                Department-wise Overview
              </h2>
              <p className="text-xs text-[#5A6E72] dark:text-slate-400">
                Sample distribution across MP departments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('analytics')}
              className="text-xs font-semibold text-[#1B6B46] hover:underline dark:text-emerald-300"
            >
              Details →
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

      {/* Bottom Row: MP District Insights + Recent Activities + AI Insights Dark Spotlight */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Madhya Pradesh District Insights */}
        <section className="civic-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
              District Insights
            </h2>
            <MapPin className="h-4 w-4 text-[#1B6B46]" />
          </div>

          <div className="mt-4 grid grid-cols-12 items-center gap-3">
            <div className="col-span-7">
              <svg viewBox="0 0 580 340" className="h-36 w-full">
                {districts.map((d) => {
                  const isTop = d.id === topDistrict?.id;
                  return (
                    <path
                      key={d.id}
                      d={d.svgPath}
                      fill={isTop ? '#1B6B46' : d.repeatRatePct >= 20 ? '#3E8E68' : '#A7D3BE'}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                      className="cursor-pointer transition-opacity hover:opacity-85"
                      onClick={() => onNavigateView('geospatial')}
                    />
                  );
                })}
              </svg>
            </div>
            <div className="col-span-5 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#5A6E72] uppercase dark:text-slate-400">
                Top District
              </div>
              <div className="font-display text-lg font-extrabold text-[#0F353A] dark:text-white">
                {topDistrict?.name}
              </div>
              <div className="font-mono text-xs text-[#5A6E72] tabular-nums dark:text-slate-300">
                {topDistrict?.totalSampleGrievances} sample records
              </div>
              <div className="text-xs font-bold text-[#1B6B46] dark:text-emerald-300">
                {topDistrict?.repeatRatePct}% repeat rate
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E5E0D5] pt-3.5 dark:border-[#1E3B42]">
            <div className="flex items-center gap-2 text-[11px] text-[#5A6E72]">
              <span>Low</span>
              <span className="h-2 w-16 rounded-full bg-gradient-to-r from-[#A7D3BE] to-[#1B6B46]" />
              <span>High</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('geospatial')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFECE3] px-3 py-1.5 text-xs font-bold text-[#0F353A] hover:bg-[#E4DFD2] dark:bg-white/10 dark:text-white"
            >
              <span>View Map</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Recent Activities Feed */}
        <section className="civic-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
              Recent Activities
            </h2>
            <button
              type="button"
              onClick={() => onNavigateView('governance')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1B6B46] hover:underline dark:text-emerald-300"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {auditLog.slice(0, 3).map((entry, idx) => (
              <div
                key={entry.id}
                className="flex items-start gap-3 rounded-xl border border-[#E5E0D5]/80 bg-white/75 p-3 text-xs dark:border-[#1E3B42] dark:bg-[#0A181B]/70"
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    idx === 0
                      ? 'bg-[#1B6B46]'
                      : idx === 1
                        ? 'bg-[#D9823B]'
                        : 'bg-[#0F353A]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[#0F353A] dark:text-slate-100">
                      {entry.eventType.replaceAll('_', ' ')}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-[#5A6E72]">
                      {entry.targetId}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5A6E72] dark:text-slate-400">
                    {entry.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigateView('intake')}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white py-2.5 text-xs font-semibold text-[#0F353A] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            <Activity className="h-3.5 w-3.5 text-[#1B6B46]" />
            <span>Submit / Analyze Grievance</span>
          </button>
        </section>

        {/* Dark Deep-Teal AI Insights Card */}
        <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#123B40] via-[#0D2E32] to-[#081F23] p-6 text-white shadow-md lg:col-span-4">
          <div className="pointer-events-none absolute -right-10 -bottom-6 h-44 w-44 opacity-50">
            <AiCircuitVisual />
          </div>

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-teal-200">
              <Sparkles className="h-4 w-4 text-[#E4A86E]" />
              <span>AI Root-Cause Spotlight</span>
            </div>

            <h3 className="mt-3 font-display text-lg font-bold leading-snug text-white">
              {topCluster?.title}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-teal-100/85">
              {topCluster?.rootCauseHypothesis.slice(0, 145)}...
            </p>
          </div>

          <div className="relative z-10 mt-6 flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#E4A86E] tabular-nums">
              {topCluster?.repeatRatePct}% repeat signal
            </span>
            <button
              type="button"
              onClick={() =>
                topCluster
                  ? onInspectCluster(topCluster.id)
                  : onNavigateView('models')
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9823B] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#c36f2b]"
            >
              <span>View Details</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* News & Governance Updates Section */}
      <section className="civic-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-[#1B6B46]" />
            <h2 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
              Governance Updates &amp; Pilot Milestones
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigateView('outcomes')}
              className="inline-flex items-center gap-1 font-bold text-[#1B6B46] hover:underline dark:text-emerald-300"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Outcome Review</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('reports')}
              className="inline-flex items-center gap-1 font-bold text-[#0F353A] hover:underline dark:text-teal-200"
            >
              <span>Reports</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {DEMO_CIVIC_UPDATES.map((item, idx) => (
            <motion.article
              key={item.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.1 }}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className="group overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white/90 shadow-sm transition-all hover:border-[#1B6B46]/60 hover:shadow-lg dark:border-[#1E3B42] dark:bg-[#0A181B]/80"
            >
              <div className="relative h-36 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081F23]/80 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 left-3 rounded-md bg-[#0F353A]/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs backdrop-blur-xs">
                  {item.category}
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between text-[11px] text-[#5A6E72] dark:text-slate-400">
                  <span className="font-bold text-[#1B6B46] dark:text-emerald-300">
                    {item.tag}
                  </span>
                  <span>{item.date}</span>
                </div>
                <h3 className="mt-1.5 font-display text-sm font-bold text-[#0F353A] group-hover:text-[#1B6B46] dark:text-white dark:group-hover:text-emerald-300 transition-colors">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6E72] dark:text-slate-400 line-clamp-2">
                  {item.summary}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-[#E5E0D5] pt-2 text-[10px] text-[#5A6E72] dark:border-[#1E3B42] dark:text-slate-400">
                  <span className="font-medium text-[#D9823B]">{item.problemContext}</span>
                  <span className="text-[#1B6B46] font-semibold dark:text-emerald-300 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    View Details &rarr;
                  </span>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>
    </div>
  );
};
