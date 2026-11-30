import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Box } from 'lucide-react';
import type { AnalyticsContract, PilotDistrict, RootCauseCluster } from '../types/grievance';
import {
  ChartCardFrame,
  DepartmentDonutSvg,
  exportRowsCsv,
  RateTrendSvg,
  VolumeTrendSvg,
} from './AnalyticsCharts';
import { D3ClusterDensityView } from './D3ClusterDensityView';
import { D3DistrictTrendsView } from './D3DistrictTrendsView';

interface AnalyticsSuiteResponse {
  grievanceTrend: AnalyticsContract<
    Array<{
      period: string;
      incoming: number;
      resolved: number;
      prevPeriod: number;
      rollingAvg: number;
      isSpike: boolean;
    }>
  >;
  categoryDistribution: AnalyticsContract<
    Array<{ category: string; count: number; sharePct: number }>
  >;
  statusComposition: AnalyticsContract<
    Array<{
      department: string;
      open: number;
      inProgress: number;
      resolved: number;
      closed: number;
      reopened: number;
      total: number;
    }>
  >;
  districtComparison: AnalyticsContract<{
    districts: Array<{
      district: string;
      rawCount: number;
      normalizedPer10k: number;
      repeatRatePct: number;
      coveragePct: number;
    }>;
    stateMedianPer10k: number;
  }>;
  repeatTrend: AnalyticsContract<
    Array<{ period: string; count: number; ratePct: number; denominator: number; windowDays: number }>
  >;
  reopenedTrend: AnalyticsContract<
    Array<{ period: string; count: number; ratePct: number; denominator: number }>
  >;
  resolutionTime: AnalyticsContract<
    Array<{
      department: string;
      p25: number;
      median: number;
      p75: number;
      p90: number;
      samples: number;
      benchmarkDays: number;
    }>
  >;
}

interface AnalyticsViewProps {
  districts: PilotDistrict[];
  departments: string[];
  clusters?: RootCauseCluster[];
  onOpen3DGraphs?: () => void;
  onInspectCluster?: (id: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  districts,
  departments,
  clusters = [],
  onOpen3DGraphs,
  onInspectCluster = () => {},
}) => {
  const [districtFilter, setDistrictFilter] = useState('All Districts');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [dateRange, setDateRange] = useState('30d');
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [statusMode, setStatusMode] = useState<'count' | 'pct'>('pct');

  const [suite, setSuite] = useState<AnalyticsSuiteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSuite = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        district: districtFilter,
        department: departmentFilter,
        dateRange,
        granularity,
      });
      const res = await fetch(`/api/v1/analytics/suite?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load analytics contracts.');
      const data = await res.json();
      setSuite(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [dateRange, departmentFilter, districtFilter, granularity]);

  useEffect(() => {
    void fetchSuite();
  }, [fetchSuite]);

  const volSeries = suite?.grievanceTrend.series ?? [];
  const catSeries = suite?.categoryDistribution.series ?? [];
  const statusSeries = suite?.statusComposition.series ?? [];
  const distSeries = suite?.districtComparison.series.districts ?? [];
  const stateMedian = suite?.districtComparison.series.stateMedianPer10k ?? 9.2;
  const repeatSeries = suite?.repeatTrend.series ?? [];
  const reopenedSeries = suite?.reopenedTrend.series ?? [];
  const resSeries = suite?.resolutionTime.series ?? [];

  return (
    <div className="space-y-8">
      {/* Glassmorphic Global Filter Toolbar */}
      <div className="civic-toolbar-glass flex flex-col gap-3 rounded-2xl p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by District"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="rounded-xl border border-[#DDD7C8] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#0F353A] focus:border-[#D9823B] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            <option value="All Districts">All 5 Pilot Districts</option>
            {districts.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#263746] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="All Departments">All Line Departments</option>
            {departments.map((dep) => (
              <option key={dep} value={dep}>
                {dep}
              </option>
            ))}
          </select>

          <select
            aria-label="Comparison Period"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#263746] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="14d">Last 14 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center gap-1 rounded bg-slate-100 p-1 dark:bg-slate-900">
            {(['daily', 'weekly', 'monthly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  granularity === g
                    ? 'bg-white text-[#153653] shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-[#667987] hover:text-[#153653] dark:text-slate-400'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {onOpen3DGraphs && (
            <button
              type="button"
              onClick={onOpen3DGraphs}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2B4E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1B4EC4] whitespace-nowrap"
            >
              <Box className="h-3.5 w-3.5" />
              <span>View 3D Graphs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#B54747]/40 bg-red-50 p-4 text-xs text-[#B54747] dark:bg-red-950/30 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Graph 1: Grievance Volume Trend */}
      <ChartCardFrame
        contract={suite?.grievanceTrend}
        loading={loading}
        empty={!loading && volSeries.length === 0}
        onExportCsv={() =>
          exportRowsCsv(
            'jansetu_grievance_volume_trend.csv',
            ['Period', 'Incoming', 'Resolved', 'RollingAvg', 'PrevPeriod', 'Spike'],
            volSeries.map((r) => [
              r.period,
              r.incoming,
              r.resolved,
              r.rollingAvg,
              r.prevPeriod,
              r.isSpike ? 'Yes' : 'No',
            ])
          )
        }
        tableHeaders={['Period', 'Incoming', 'Resolved', 'Rolling Avg', 'Prev Period', 'Spike']}
        tableRows={volSeries.map((r) => [
          r.period,
          r.incoming,
          r.resolved,
          r.rollingAvg,
          r.prevPeriod,
          r.isSpike ? 'Flagged' : 'Normal',
        ])}
      >
        <VolumeTrendSvg series={volSeries} />
      </ChartCardFrame>

      {/* D3.js Interactive Visualizations for Cluster Density & District Trends */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <D3ClusterDensityView clusters={clusters} onSelectCluster={onInspectCluster} />
        <D3DistrictTrendsView districts={districts} />
      </div>

      {/* Graph 2 & Graph 3 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCardFrame
          contract={suite?.categoryDistribution}
          loading={loading}
          empty={!loading && catSeries.length === 0}
          onExportCsv={() =>
            exportRowsCsv(
              'jansetu_category_distribution.csv',
              ['Category', 'Count', 'Share %'],
              catSeries.map((c) => [c.category, c.count, c.sharePct])
            )
          }
          tableHeaders={['Category', 'Grievances', 'Share %']}
          tableRows={catSeries.map((c) => [c.category, c.count, `${c.sharePct}%`])}
        >
          <div className="space-y-4">
            <DepartmentDonutSvg
              items={catSeries.slice(0, 5).map((c) => ({
                label: c.category,
                value: c.count,
              }))}
              totalLabel="Categorized"
            />
          </div>
        </ChartCardFrame>

        <ChartCardFrame
          contract={suite?.statusComposition}
          loading={loading}
          empty={!loading && statusSeries.length === 0}
          extraControls={
            <div className="flex rounded bg-slate-100 p-0.5 text-[11px] dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setStatusMode('pct')}
                className={`rounded px-2 py-1 font-medium ${
                  statusMode === 'pct'
                    ? 'bg-white text-[#153653] dark:bg-slate-800 dark:text-white'
                    : 'text-[#667987]'
                }`}
              >
                % Share
              </button>
              <button
                type="button"
                onClick={() => setStatusMode('count')}
                className={`rounded px-2 py-1 font-medium ${
                  statusMode === 'count'
                    ? 'bg-white text-[#153653] dark:bg-slate-800 dark:text-white'
                    : 'text-[#667987]'
                }`}
              >
                Count
              </button>
            </div>
          }
          onExportCsv={() =>
            exportRowsCsv(
              'jansetu_status_composition.csv',
              ['Department', 'Open', 'In Progress', 'Resolved', 'Closed', 'Reopened'],
              statusSeries.map((s) => [s.department, s.open, s.inProgress, s.resolved, s.closed, s.reopened])
            )
          }
          tableHeaders={['Department', 'Open', 'In Progress', 'Resolved', 'Closed', 'Reopened']}
          tableRows={statusSeries.map((s) => [
            s.department,
            s.open,
            s.inProgress,
            s.resolved,
            s.closed,
            s.reopened,
          ])}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3 text-[11px] text-[#667987] dark:text-slate-400">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 bg-[#D99A2B]" />Open</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 bg-[#176B87]" />In Progress</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 bg-[#287A59]" />Resolved</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 bg-slate-400" />Closed</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 bg-[#B54747]" />Reopened</span>
            </div>
            {statusSeries.map((row) => {
              const t = Math.max(1, row.total);
              const pct = (v: number) => `${((v / t) * 100).toFixed(1)}%`;
              return (
                <div key={row.department} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#263746] dark:text-slate-200">
                      {row.department}
                    </span>
                    <span className="font-mono text-[11px] text-[#667987] tabular-nums dark:text-slate-400">
                      {statusMode === 'pct'
                        ? `Reopen ${pct(row.reopened)} · Closed ${pct(row.closed)}`
                        : `Reopen ${row.reopened} / ${row.total}`}
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-xs">
                    <div style={{ width: pct(row.open) }} className="bg-[#D99A2B]" title={`Open: ${row.open}`} />
                    <div style={{ width: pct(row.inProgress) }} className="bg-[#176B87]" title={`In Progress: ${row.inProgress}`} />
                    <div style={{ width: pct(row.resolved) }} className="bg-[#287A59]" title={`Resolved: ${row.resolved}`} />
                    <div style={{ width: pct(row.closed) }} className="bg-slate-400" title={`Closed: ${row.closed}`} />
                    <div style={{ width: pct(row.reopened) }} className="bg-[#B54747]" title={`Reopened: ${row.reopened}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCardFrame>
      </div>

      {/* Graph 5 & Graph 6: Repeat vs Reopened Trends (Kept Strictly Separate) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCardFrame
          contract={suite?.repeatTrend}
          loading={loading}
          tableHeaders={['Period', 'Repeat Count', 'Denominator', 'Repeat Rate %', 'Window']}
          tableRows={repeatSeries.map((r) => [
            r.period,
            r.count,
            r.denominator,
            `${r.ratePct}%`,
            `${r.windowDays}d`,
          ])}
        >
          <RateTrendSvg series={repeatSeries} strokeColor="#176B87" label="Repeat Rate" />
        </ChartCardFrame>

        <ChartCardFrame
          contract={suite?.reopenedTrend}
          loading={loading}
          tableHeaders={['Period', 'Reopened Count', 'Denominator', 'Reopened %']}
          tableRows={reopenedSeries.map((r) => [
            r.period,
            r.count,
            r.denominator,
            `${r.ratePct}%`,
          ])}
        >
          <RateTrendSvg series={reopenedSeries} strokeColor="#B54747" label="Reopened Rate" />
        </ChartCardFrame>
      </div>

      {/* Graph 4 (District Normalized Comparison) & Graph 11 (Resolution Time Percentiles) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCardFrame
          contract={suite?.districtComparison}
          loading={loading}
          tableHeaders={['Rank', 'District', 'Rate / 10k Users', 'Raw Count', 'Repeat %', 'Coverage']}
          tableRows={distSeries.map((d, idx) => [
            idx + 1,
            d.district,
            d.normalizedPer10k,
            d.rawCount,
            `${d.repeatRatePct}%`,
            `${d.coveragePct}%`,
          ])}
        >
          <div className="space-y-3">
            <div className="text-xs text-[#667987] dark:text-slate-400">
              State Pilot Median:{' '}
              <span className="font-mono font-semibold text-[#153653] dark:text-sky-300">
                {stateMedian} / 10,000 service users
              </span>
            </div>
            {distSeries.map((d, idx) => (
              <div key={d.district} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#263746] dark:text-slate-200">
                    #{idx + 1} {d.district}
                  </span>
                  <span className="font-mono text-[#667987] tabular-nums dark:text-slate-400">
                    {d.normalizedPer10k} / 10k ({d.rawCount} raw · {d.coveragePct}% cov)
                  </span>
                </div>
                <div className="relative h-2.5 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-[#153653] dark:bg-sky-500"
                    style={{ width: `${Math.min(100, d.normalizedPer10k * 7.5)}%` }}
                  />
                  <div
                    className="absolute inset-y-0 w-0.5 bg-[#D99A2B]"
                    style={{ left: `${Math.min(98, stateMedian * 7.5)}%` }}
                    title={`Pilot Median: ${stateMedian}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </ChartCardFrame>

        <ChartCardFrame
          contract={suite?.resolutionTime}
          loading={loading}
          tableHeaders={['Department', 'P25 (d)', 'Median (d)', 'P75 (d)', 'P90 (d)', 'Samples', 'Demo Target']}
          tableRows={resSeries.map((r) => [
            r.department,
            r.p25,
            r.median,
            r.p75,
            r.p90,
            r.samples,
            `${r.benchmarkDays}d`,
          ])}
        >
          <div className="space-y-3.5">
            {resSeries.map((r) => {
              const scaleMax = 40;
              const leftPct = (r.p25 / scaleMax) * 100;
              const widthPct = ((r.p75 - r.p25) / scaleMax) * 100;
              const medPct = (r.median / scaleMax) * 100;
              const p90Pct = Math.min(98, (r.p90 / scaleMax) * 100);
              return (
                <div key={r.department} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#263746] dark:text-slate-200">
                      {r.department} ({r.samples})
                    </span>
                    <span className="font-mono text-[11px] text-[#667987] tabular-nums dark:text-slate-400">
                      Med {r.median}d · IQR {r.p25}–{r.p75}d · P90 {r.p90}d
                    </span>
                  </div>
                  <div className="relative h-4 w-full rounded bg-slate-100 dark:bg-slate-800">
                    <div
                      className="absolute top-1.5 h-1 bg-slate-400"
                      style={{ left: `${leftPct}%`, width: `${Math.max(2, p90Pct - leftPct)}%` }}
                    />
                    <div
                      className="absolute top-0.5 h-3 rounded-xs bg-[#176B87]/75"
                      style={{ left: `${leftPct}%`, width: `${Math.max(4, widthPct)}%` }}
                    />
                    <div
                      className="absolute top-0 h-4 w-0.5 bg-[#153653] dark:bg-white"
                      style={{ left: `${medPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCardFrame>
      </div>
    </div>
  );
};
