import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Download,
  Info,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type { PredictionEnginePayload } from '../types/grievance';

interface PredictionsViewProps {
  districts: string[];
  departments: string[];
}

export const PredictionsView: React.FC<PredictionsViewProps> = ({
  districts,
  departments,
}) => {
  const [districtFilter, setDistrictFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [horizonDays, setHorizonDays] = useState<14 | 30 | 60>(30);
  const [payload, setPayload] = useState<PredictionEnginePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({
      district: districtFilter,
      department: departmentFilter,
      horizonDays: String(horizonDays),
    });
    setLoading(true);
    fetch(`/api/v1/predictions?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to compute statistical forecast.');
        return res.json() as Promise<PredictionEnginePayload>;
      })
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to load predictive engine.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [districtFilter, departmentFilter, horizonDays]);

  const series = payload?.series ?? [];
  const width = 720;
  const height = 240;
  const padX = 46;
  const padY = 24;

  const maxVal = Math.max(
    20,
    ...series.flatMap((pt) => [
      pt.actualVolume ?? 0,
      pt.forecastVolume ?? 0,
      pt.upper95 ?? 0,
      pt.baselineAvg,
    ])
  );

  const getX = (i: number) =>
    padX + (i / Math.max(1, series.length - 1)) * (width - padX * 2);
  const getY = (v: number) =>
    height - padY - (v / maxVal) * (height - padY * 2);

  const actualPoints = series
    .map((pt, i) => ({ pt, i }))
    .filter((x) => x.pt.kind === 'actual' && x.pt.actualVolume !== null);

  const forecastPoints = series
    .map((pt, i) => ({ pt, i }))
    .filter((x) => x.pt.kind === 'forecast' && x.pt.forecastVolume !== null);

  const lastActual = actualPoints[actualPoints.length - 1];
  const forecastBridge =
    lastActual && forecastPoints.length > 0
      ? [
          { x: getX(lastActual.i), y: getY(lastActual.pt.actualVolume!) },
          ...forecastPoints.map((f) => ({
            x: getX(f.i),
            y: getY(f.pt.forecastVolume!),
          })),
        ]
      : [];

  const actualPath = actualPoints
    .map((a, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(a.i).toFixed(1)} ${getY(a.pt.actualVolume!).toFixed(1)}`)
    .join(' ');

  const forecastPath = forecastBridge
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const intervalBandPath =
    forecastPoints.length > 0
      ? (() => {
          const upper = forecastPoints.map(
            (f, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${getX(f.i).toFixed(1)} ${getY(f.pt.upper95 ?? f.pt.forecastVolume ?? 0).toFixed(1)}`
          );
          const lower = [...forecastPoints]
            .reverse()
            .map(
              (f) =>
                `L ${getX(f.i).toFixed(1)} ${getY(f.pt.lower95 ?? f.pt.forecastVolume ?? 0).toFixed(1)}`
            );
          return `${upper.join(' ')} ${lower.join(' ')} Z`;
        })()
      : '';

  const splitIndex = actualPoints.length > 0 ? actualPoints[actualPoints.length - 1].i : 0;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="civic-toolbar-glass rounded-xl p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#0B2545] uppercase dark:text-amber-300">
              <Activity className="h-3.5 w-3.5 text-[#D97706]" />
              <span>Module D · Predictive Governance Engine &amp; Historical Backtesting</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-extrabold text-[#0B2545] dark:text-white">
              Surge Anomaly Detection &amp; Honest Out-of-Sample Forecasting
            </h1>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
              {payload?.methodology ??
                'Damped-trend Holt exponential smoothing with z-score anomaly detection and rolling-origin historical validation.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter prediction district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              <option value="all">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter prediction department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
            >
              <option value="all">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <div className="flex items-center rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-1 dark:border-[#1D3250] dark:bg-[#091322]">
              {([14, 30, 60] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizonDays(h)}
                  className={`rounded px-2.5 py-1 text-xs font-bold ${
                    horizonDays === h
                      ? 'bg-[#0B2545] text-white dark:bg-[#D97706]'
                      : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-300'
                  }`}
                >
                  {h}d Horizon
                </button>
              ))}
            </div>

            <a
              href={`/api/v1/predictions/backtest-report?district=${encodeURIComponent(districtFilter)}&department=${encodeURIComponent(departmentFilter)}&horizonDays=${horizonDays}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#091322] dark:text-amber-300"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Backtest CSV</span>
            </a>
          </div>
        </div>
      </div>

      {/* Explicit Honesty & Forecast Boundary Banner */}
      <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-amber-300" />
          <div>
            <span className="font-bold">Forecast Integrity Boundary:</span>{' '}
            {payload?.forecastDisclaimer ??
              'Solid navy series represents observed historical volume. Dashed saffron series and shaded 95% bands are probabilistic forecasts — never verified guarantees. Backtest errors below are computed directly from out-of-sample historical holdouts.'}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {loading && !payload ? (
        <div className="civic-card flex items-center justify-center rounded-xl py-20 text-xs text-[#475569]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Running Holt trend smoothing &amp; rolling-origin historical backtests...
        </div>
      ) : payload ? (
        <>
          {/* Actual vs Forecast Interactive SVG Chart */}
          <section className="civic-card rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD2] pb-4 dark:border-[#1D3250]">
              <div>
                <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                  Observed Historical Intake vs {payload.horizonDays}-Day Statistical Forecast
                </h2>
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  Clear separation between observed actuals (left of dashed vertical cutoff) and probabilistic projection (right)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B2545] dark:text-sky-300">
                  <span className="h-0.5 w-4 bg-[#0B2545] dark:bg-sky-400" />
                  Historical Actuals
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] dark:text-amber-300">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-[#D97706]" />
                  Forecast Mean
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-slate-400">
                  <span className="h-3 w-4 rounded-xs bg-[#D97706]/25" />
                  95% Confidence Interval
                </span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg viewBox={`0 0 ${width} ${height}`} className="h-64 w-full min-w-[540px]">
                {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                  const y = getY(maxVal * f);
                  return (
                    <g key={f}>
                      <line
                        x1={padX}
                        x2={width - padX}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        className="text-[#E2DDD2] dark:text-[#1D3250]"
                        strokeWidth="1"
                      />
                      <text
                        x={padX - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[#475569] font-mono text-[10px] tabular-nums dark:fill-slate-400"
                      >
                        {Math.round(maxVal * f)}
                      </text>
                    </g>
                  );
                })}

                {/* Forecast Cutoff Line */}
                {splitIndex > 0 && (
                  <g>
                    <line
                      x1={getX(splitIndex)}
                      x2={getX(splitIndex)}
                      y1={padY}
                      y2={height - padY}
                      stroke="#64748B"
                      strokeDasharray="4 3"
                      strokeWidth="1.2"
                    />
                    <text
                      x={getX(splitIndex) + 6}
                      y={padY + 10}
                      className="fill-[#B45309] font-mono text-[9px] font-bold uppercase dark:fill-amber-300"
                    >
                      Forecast Horizon →
                    </text>
                  </g>
                )}

                {/* 95% Confidence Shaded Band */}
                {intervalBandPath && (
                  <path d={intervalBandPath} fill="#D97706" fillOpacity="0.18" />
                )}

                {/* Actual Series */}
                {actualPath && (
                  <path
                    d={actualPath}
                    fill="none"
                    stroke="#0B2545"
                    className="dark:stroke-sky-400"
                    strokeWidth="2.8"
                  />
                )}

                {/* Forecast Series */}
                {forecastPath && (
                  <path
                    d={forecastPath}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="2.6"
                    strokeDasharray="6 4"
                  />
                )}

                {series.map((pt, i) => {
                  const val =
                    pt.kind === 'actual' ? pt.actualVolume ?? 0 : pt.forecastVolume ?? 0;
                  const cx = getX(i);
                  const cy = getY(val);
                  return (
                    <g
                      key={pt.period}
                      onMouseEnter={() => setHoverIdx(i)}
                      onMouseLeave={() => setHoverIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={hoverIdx === i ? 6 : pt.isAnomaly ? 5.2 : 3.5}
                        fill={
                          pt.isAnomaly
                            ? '#B91C1C'
                            : pt.kind === 'forecast'
                              ? '#D97706'
                              : '#0B2545'
                        }
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                      />
                      {(i % 2 === 0 || pt.kind === 'forecast') && (
                        <text
                          x={cx}
                          y={height - 5}
                          textAnchor="middle"
                          className="fill-[#475569] font-mono text-[9px] dark:fill-slate-400"
                        >
                          {pt.period}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {hoverIdx !== null && series[hoverIdx] && (
                <div className="mt-2 rounded-lg bg-[#0B2545] px-3.5 py-2 font-mono text-xs text-white tabular-nums">
                  {series[hoverIdx].period} ({series[hoverIdx].kind.toUpperCase()}):{' '}
                  {series[hoverIdx].kind === 'actual'
                    ? `Observed ${series[hoverIdx].actualVolume} complaints · Baseline ${series[hoverIdx].baselineAvg} · Z-Score ${series[hoverIdx].zScore}`
                    : `Estimated ${series[hoverIdx].forecastVolume} complaints (95% PI: ${series[hoverIdx].lower95} – ${series[hoverIdx].upper95})`}
                  {series[hoverIdx].isAnomaly ? ' · [STATISTICAL ANOMALY SPIKE]' : ''}
                </div>
              )}
            </div>
          </section>

          {/* Backtesting Metrics + Anomaly Alerts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Rolling-Origin Historical Backtesting Card */}
            <section className="civic-card rounded-xl p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                    Historical Backtesting Validation (Out-of-Sample)
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    {payload.backtestSummary.method} · {payload.backtestSummary.foldsEvaluated} rolling holdout windows
                  </p>
                </div>
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="text-[10px] font-bold text-[#475569] uppercase">MAE</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[#0B2545] tabular-nums dark:text-white">
                    {payload.backtestSummary.mae}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="text-[10px] font-bold text-[#475569] uppercase">RMSE</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[#0B2545] tabular-nums dark:text-white">
                    {payload.backtestSummary.rmse}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="text-[10px] font-bold text-[#475569] uppercase">MAPE %</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[#B45309] tabular-nums dark:text-amber-300">
                    {payload.backtestSummary.mapePct}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="text-[10px] font-bold text-[#475569] uppercase">Dir. Hit</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[#15803D] tabular-nums dark:text-emerald-300">
                    {payload.backtestSummary.directionalAccuracyPct}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="text-[10px] font-bold text-[#475569] uppercase">95% PI Cov</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[#0B2545] tabular-nums dark:text-white">
                    {payload.backtestSummary.intervalCoverage95Pct}%
                  </div>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2DDD2] bg-[#FAF8F3] font-bold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200">
                      <th className="px-2.5 py-2">Origin → Target</th>
                      <th className="px-2.5 py-2 text-right">Actual</th>
                      <th className="px-2.5 py-2 text-right">Predicted</th>
                      <th className="px-2.5 py-2 text-right">Abs Err</th>
                      <th className="px-2.5 py-2 text-right">MAPE</th>
                      <th className="px-2.5 py-2 text-center">Within 95%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DDD2] dark:divide-[#1D3250]">
                    {payload.backtestFolds.map((f, idx) => (
                      <tr key={idx} className="hover:bg-[#FAF8F3] dark:hover:bg-white/5">
                        <td className="px-2.5 py-2 font-mono">
                          {f.originPeriod} → {f.targetPeriod}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {f.actualValue}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {f.predictedValue}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {f.absError}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {f.pctError}%
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono font-bold">
                          <span
                            className={
                              f.within95Interval
                                ? 'text-[#15803D] dark:text-emerald-300'
                                : 'text-[#B91C1C]'
                            }
                          >
                            {f.within95Interval ? 'YES' : 'NO'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Surge Anomalies + District Forecast Risk */}
            <div className="space-y-6 lg:col-span-5">
              <section className="civic-card rounded-xl p-6">
                <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
                  <h2 className="font-display text-base font-bold text-[#0B2545] dark:text-white">
                    Z-Score Anomaly Spikes ({payload.anomalies.length})
                  </h2>
                  <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
                </div>

                {payload.anomalies.length === 0 ? (
                  <p className="mt-4 text-xs text-[#475569]">
                    No statistical volume spikes exceeded z ≥ 1.50 for this selection.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {payload.anomalies.map((an, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs dark:border-rose-900/60 dark:bg-rose-950/30"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                          <span className="text-[#B91C1C] dark:text-rose-300">
                            {an.period} · Z = +{an.zScore}
                          </span>
                          <span className="uppercase text-[#B45309] dark:text-amber-300">
                            {an.severity}
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-[#0F172A] dark:text-slate-100">
                          {an.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="civic-card rounded-xl p-6">
                <h2 className="border-b border-[#E2DDD2] pb-3 font-display text-base font-bold text-[#0B2545] dark:border-[#1D3250] dark:text-white">
                  District Risk Projections ({payload.horizonDays}d Horizon)
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2DDD2] bg-[#FAF8F3] font-bold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200">
                        <th className="px-2 py-2">District</th>
                        <th className="px-2 py-2 text-right">Proj. Δ</th>
                        <th className="px-2 py-2 text-right">Conf.</th>
                        <th className="px-2 py-2 text-right">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DDD2] dark:divide-[#1D3250]">
                      {payload.districtRisks.map((dr) => (
                        <tr key={dr.district}>
                          <td className="px-2 py-2">
                            <div className="font-semibold text-[#0B2545] dark:text-white">
                              {dr.district}
                            </div>
                            <div className="text-[10px] text-[#475569] dark:text-slate-400">
                              {dr.primaryDriver}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right font-mono font-bold tabular-nums">
                            {dr.projectedChangePct >= 0 ? `+${dr.projectedChangePct}%` : `${dr.projectedChangePct}%`}
                          </td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">
                            {dr.confidenceScorePct}%
                          </td>
                          <td className="px-2 py-2 text-right font-mono font-bold uppercase">
                            <span
                              className={
                                dr.riskLevel === 'high'
                                  ? 'text-[#B91C1C]'
                                  : dr.riskLevel === 'moderate'
                                    ? 'text-[#B45309]'
                                    : 'text-[#15803D]'
                              }
                            >
                              {dr.riskLevel}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
