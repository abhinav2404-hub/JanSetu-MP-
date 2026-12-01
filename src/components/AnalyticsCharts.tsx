import React, { useState } from 'react';
import { Download, Table2, BarChart3 } from 'lucide-react';
import type { AnalyticsContract } from '../types/grievance';

interface ChartCardFrameProps<T> {
  contract: AnalyticsContract<T> | undefined;
  loading?: boolean;
  empty?: boolean;
  onExportCsv?: () => void;
  extraControls?: React.ReactNode;
  tableHeaders: string[];
  tableRows: Array<Array<string | number>>;
  children: React.ReactNode;
}

export function ChartCardFrame<T>({
  contract,
  loading,
  empty,
  onExportCsv,
  extraControls,
  tableHeaders,
  tableRows,
  children,
}: ChartCardFrameProps<T>) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="civic-card rounded-xl p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[#E2DDD2] pb-4 dark:border-[#1D3250] sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#475569] dark:text-slate-400">
            <span className="font-mono font-semibold text-[#0B2545] dark:text-amber-300">
              {contract?.metricId ?? 'METRIC'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{contract?.definitionVersion ?? 'v2.1'}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono font-bold ${
                contract?.isDemoData === false
                  ? 'text-[#15803D] dark:text-emerald-300'
                  : 'text-[#B45309] dark:text-amber-300'
              }`}
            >
              {contract?.isDemoData === false
                ? 'REAL DATA MODE — VALIDATED BATCH'
                : 'DEMO MODE — SYNTHETIC DATA'}
            </span>
          </div>
          <h3 className="mt-1 font-display text-base font-bold text-[#0B2545] dark:text-slate-100">
            {contract?.metricName ?? 'Loading Metric...'}
          </h3>
          {contract && (
            <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
              {contract.limitations}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {extraControls}
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#0F353A] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
            aria-pressed={showTable}
          >
            {showTable ? (
              <>
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Chart View</span>
              </>
            ) : (
              <>
                <Table2 className="h-3.5 w-3.5" />
                <span>Table View</span>
              </>
            )}
          </button>
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DDD7C8] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#0F353A] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="flex h-48 items-center justify-center text-xs text-[#5A6E72] dark:text-slate-400">
            Loading centralized analytics contract...
          </div>
        ) : empty ? (
          <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#DDD7C8] text-xs text-[#5A6E72] dark:border-[#1E3B42] dark:text-slate-400">
            No records match the active district, department, or date filters.
          </div>
        ) : showTable ? (
          <div className="overflow-x-auto rounded-xl border border-[#E5E0D5] dark:border-[#1E3B42]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#F7F5EE] font-semibold text-[#0F353A] dark:border-[#1E3B42] dark:bg-[#0A181B] dark:text-slate-200">
                  {tableHeaders.map((h) => (
                    <th key={h} className="px-3.5 py-2.5 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {tableRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-2 font-mono text-[#263746] tabular-nums dark:text-slate-300"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>

      {contract && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-[#667987] dark:border-slate-800 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Num: {contract.numerator.toLocaleString()} / Denom:{' '}
            {contract.denominator.toLocaleString()} ({contract.unit})
          </span>
          <span className="font-mono tabular-nums">
            Coverage: {contract.dataCoveragePct}% · {contract.periodStart} to{' '}
            {contract.periodEnd} · Updated {contract.lastRefresh}
          </span>
        </div>
      )}
    </section>
  );
}

export function exportRowsCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => {
    const s = String(v);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Graph 1: Multi-series SVG line chart (Incoming, Resolved, Rolling Avg, Prev Period, Spikes)
export const VolumeTrendSvg: React.FC<{
  series: Array<{
    period: string;
    incoming: number;
    resolved: number;
    prevPeriod: number;
    rollingAvg: number;
    isSpike: boolean;
  }>;
}> = ({ series }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length === 0) return null;

  const width = 640;
  const height = 220;
  const padX = 42;
  const padY = 20;
  const maxVal = Math.max(
    10,
    ...series.flatMap((d) => [d.incoming, d.resolved, d.prevPeriod, d.rollingAvg])
  );

  const getX = (i: number) =>
    padX + (i / Math.max(1, series.length - 1)) * (width - padX * 2);
  const getY = (v: number) =>
    height - padY - (v / maxVal) * (height - padY * 2);

  const pathFor = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#667987] dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 bg-[#153653] dark:bg-sky-400" />
          Incoming
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 bg-[#287A59]" />
          Resolved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#D99A2B]" />
          Rolling Avg
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 border-t border-dotted border-slate-400" />
          Previous Period
        </span>
      </div>

      <div className="relative overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full min-w-[480px]">
          {[0, 0.5, 1].map((frac) => {
            const y = getY(maxVal * frac);
            return (
              <g key={frac}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={padX - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#667987] font-mono text-[10px] dark:fill-slate-400"
                >
                  {Math.round(maxVal * frac)}
                </text>
              </g>
            );
          })}

          <defs>
            <linearGradient id="trend-area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B4EC4" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#1B4EC4" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          <path
            d={`${pathFor(series.map((d) => d.incoming))} L ${getX(series.length - 1).toFixed(1)} ${getY(0).toFixed(1)} L ${getX(0).toFixed(1)} ${getY(0).toFixed(1)} Z`}
            fill="url(#trend-area-grad)"
          />

          <path
            d={pathFor(series.map((d) => d.prevPeriod))}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <path
            d={pathFor(series.map((d) => d.rollingAvg))}
            fill="none"
            stroke="#D97706"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          <path
            d={pathFor(series.map((d) => d.resolved))}
            fill="none"
            stroke="#15803D"
            strokeWidth="2.2"
          />
          <path
            d={pathFor(series.map((d) => d.incoming))}
            fill="none"
            stroke="#0B2545"
            className="dark:stroke-sky-400"
            strokeWidth="2.8"
          />

          {series.map((d, i) => (
            <g
              key={d.period}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={getX(i)}
                cy={getY(d.incoming)}
                r={hoverIdx === i ? 6 : d.isSpike ? 5 : 3.5}
                fill={d.isSpike ? '#B91C1C' : '#0B2545'}
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={getX(i)}
                y={height - 4}
                textAnchor="middle"
                className="fill-[#64748B] font-mono text-[10px] dark:fill-slate-400"
              >
                {d.period}
              </text>
            </g>
          ))}
        </svg>

        {hoverIdx !== null && series[hoverIdx] && (
          <div className="mt-2 rounded-lg border border-slate-200 bg-[#0D2B4E] px-3 py-2 text-xs font-mono tabular-nums text-white shadow-sm">
            {series[hoverIdx].period}: Incoming {series[hoverIdx].incoming} · Resolved{' '}
            {series[hoverIdx].resolved} · Rolling Avg {series[hoverIdx].rollingAvg} · Prev Period{' '}
            {series[hoverIdx].prevPeriod}
            {series[hoverIdx].isSpike ? ' · [UNUSUAL SPIKE DETECTED]' : ''}
          </div>
        )}
      </div>
    </div>
  );
};

// Graph 5 & 6: Rate Trend Line Chart
export const RateTrendSvg: React.FC<{
  series: Array<{ period: string; ratePct: number; count: number; denominator: number }>;
  strokeColor: string;
  label: string;
}> = ({ series, strokeColor, label }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length === 0) return null;
  const width = 460;
  const height = 165;
  const padX = 36;
  const padY = 20;
  const maxVal = Math.max(25, ...series.map((s) => s.ratePct + 3));
  const minVal = Math.max(0, Math.min(...series.map((s) => s.ratePct - 3)));
  const getX = (i: number) => padX + (i / Math.max(1, series.length - 1)) * (width - padX * 2);
  const getY = (v: number) =>
    height - padY - ((v - minVal) / Math.max(1, maxVal - minVal)) * (height - padY * 2);
  const path = series
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(s.ratePct).toFixed(1)}`)
    .join(' ');

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full">
        {[minVal, (minVal + maxVal) / 2, maxVal].map((val, idx) => (
          <g key={idx}>
            <line
              x1={padX}
              x2={width - padX}
              y1={getY(val)}
              y2={getY(val)}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
              strokeWidth="1"
            />
            <text
              x={padX - 6}
              y={getY(val) + 3}
              textAnchor="end"
              className="fill-[#667987] font-mono text-[10px] dark:fill-slate-400"
            >
              {val.toFixed(0)}%
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke={strokeColor} strokeWidth="2.5" />
        {series.map((s, i) => (
          <g
            key={s.period}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          >
            <circle cx={getX(i)} cy={getY(s.ratePct)} r="4" fill={strokeColor} stroke="#fff" strokeWidth="1.5" />
            <text
              x={getX(i)}
              y={height - 4}
              textAnchor="middle"
              className="fill-[#667987] font-mono text-[10px] dark:fill-slate-400"
            >
              {s.period}
            </text>
          </g>
        ))}
      </svg>
      {hoverIdx !== null && series[hoverIdx] && (
        <div className="mt-1.5 rounded border border-slate-200 bg-[#F4F7FA] px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#263746] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          {series[hoverIdx].period}: {label} {series[hoverIdx].ratePct}% ({series[hoverIdx].count} /{' '}
          {series[hoverIdx].denominator})
        </div>
      )}
    </div>
  );
};

// Graph 7: Emerging Issue Clusters Bubble Chart
export const ClusterBubbleChart: React.FC<{
  series: Array<{
    id: string;
    clusterCode: string;
    title: string;
    volume: number;
    growthRatePct: number;
    recurrenceRatePct: number;
    confidenceScore: number;
  }>;
  onSelectCluster?: (id: string) => void;
}> = ({ series, onSelectCluster }) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const width = 560;
  const height = 220;
  const padX = 44;
  const padY = 26;
  const maxVol = Math.max(50, ...series.map((s) => s.volume + 20));
  const maxGrowth = Math.max(40, ...series.map((s) => s.growthRatePct + 8));

  const hoveredItem = series.find((s) => s.id === hovered);

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full">
        <line x1={padX} y1={height - padY} x2={width - 20} y2={height - padY} stroke="#cbd5e1" />
        <line x1={padX} y1={15} x2={padX} y2={height - padY} stroke="#cbd5e1" />
        <text x={width / 2} y={height - 6} textAnchor="middle" className="fill-[#667987] text-[10px]">
          Grievance Volume (Tickets)
        </text>
        <text
          x={14}
          y={height / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${height / 2})`}
          className="fill-[#667987] text-[10px]"
        >
          Growth %
        </text>
        {series.map((c) => {
          const cx = padX + (c.volume / maxVol) * (width - padX - 30);
          const cy = height - padY - (c.growthRatePct / maxGrowth) * (height - padY - 24);
          const r = Math.max(8, Math.min(24, c.recurrenceRatePct * 0.7));
          const color = c.recurrenceRatePct >= 26 ? '#B54747' : c.recurrenceRatePct >= 20 ? '#D99A2B' : '#176B87';
          return (
            <g
              key={c.id}
              onMouseEnter={() => setHovered(c.id)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectCluster?.(c.id)}
              className="cursor-pointer"
            >
              <circle cx={cx} cy={cy} r={r} fill={color} fillOpacity={0.78} stroke="#ffffff" strokeWidth="1.5" />
              <text x={cx} y={cy + 3} textAnchor="middle" className="pointer-events-none fill-white font-mono text-[9px] font-semibold">
                {c.clusterCode.replace('RC-', '')}
              </text>
            </g>
          );
        })}
      </svg>
      {hoveredItem && (
        <div className="mt-2 rounded border border-slate-200 bg-[#F4F7FA] px-3 py-1.5 text-xs text-[#263746] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <span className="font-mono font-semibold">{hoveredItem.clusterCode}</span> · {hoveredItem.title} · Volume{' '}
          <span className="font-mono tabular-nums">{hoveredItem.volume}</span> · Growth{' '}
          <span className="font-mono tabular-nums">+{hoveredItem.growthRatePct}%</span> · Confidence{' '}
          <span className="font-mono tabular-nums">{Math.round(hoveredItem.confidenceScore * 100)}%</span>
        </div>
      )}
    </div>
  );
};

// Interactive SVG Donut Chart (used in Overview & Analytics Department-wise Overview)
const DONUT_PALETTE = ['#0B2545', '#D97706', '#15803D', '#334155', '#64748B'];

export const DepartmentDonutSvg: React.FC<{
  items: Array<{ label: string; value: number }>;
  totalLabel?: string;
}> = ({ items, totalLabel = 'Total' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = Math.max(
    1,
    items.reduce((acc, item) => acc + item.value, 0)
  );
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = items.map((item, idx) => {
    const share = item.value / total;
    const dash = share * circumference;
    const offset = -cumulativeOffset;
    cumulativeOffset += dash;
    return {
      ...item,
      pct: Math.round(share * 100),
      dash,
      offset,
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
    };
  });

  const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-[#EFECE3] dark:text-[#1E3B42]"
            strokeWidth="22"
          />
          {segments.map((seg, idx) => (
            <circle
              key={seg.label}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hoveredIdx === idx ? 26 : 22}
              strokeDasharray={`${Math.max(0, seg.dash - 2)} ${circumference}`}
              strokeDashoffset={seg.offset}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer transition-all duration-150"
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <div className="font-display text-2xl font-extrabold text-[#0F353A] tabular-nums dark:text-white">
            {activeSeg ? `${activeSeg.pct}%` : total.toLocaleString()}
          </div>
          <div className="max-w-[92px] truncate text-[11px] font-medium text-[#5A6E72] dark:text-slate-400">
            {activeSeg ? activeSeg.label : totalLabel}
          </div>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {segments.map((seg, idx) => (
          <div
            key={seg.label}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className={`flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
              hoveredIdx === idx
                ? 'bg-[#EFECE3] dark:bg-[#1E3B42]'
                : 'hover:bg-[#FAF8F3] dark:hover:bg-[#0D2126]'
            }`}
          >
            <span className="flex items-center gap-2 truncate pr-2 font-medium text-[#142A2E] dark:text-slate-200">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate">{seg.label}</span>
            </span>
            <span className="font-mono font-bold text-[#0F353A] tabular-nums dark:text-white">
              {seg.pct}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
