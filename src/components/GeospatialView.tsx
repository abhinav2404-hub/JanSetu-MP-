import React, { useCallback, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Bookmark,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  BlockHotspot,
  MapsGroundingResponse,
  PilotDistrict,
  RootCauseCluster,
} from '../types/grievance';
import { useFirebaseAuth } from './FirebaseProvider';

interface GeospatialViewProps {
  districts: PilotDistrict[];
  clusters: RootCauseCluster[];
  mapsReady: boolean;
  onInspectCluster: (clusterId: string) => void;
}

type MapMetric = 'repeat' | 'duplicate' | 'closure';
type SpatialRenderMode = 'google_map' | 'svg_choropleth';

const BlockMapMarker: React.FC<{
  block: BlockHotspot;
  metric: MapMetric;
  isSelected: boolean;
  onSelect: (block: BlockHotspot) => void;
  onInspectCluster: (clusterId: string) => void;
}> = ({ block, metric, isSelected, onSelect, onInspectCluster }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const metricVal =
    metric === 'repeat'
      ? block.repeatRatePct
      : metric === 'duplicate'
        ? block.nearDuplicatePct
        : block.actionClosurePct;

  const pinBg =
    metric === 'closure'
      ? block.actionClosurePct >= 75
        ? '#15803d'
        : '#d97706'
      : metricVal >= 22
        ? '#b91c1c'
        : '#1d4ed8';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: block.lat, lng: block.lng }}
        onClick={() => onSelect(block)}
        title={`${block.name} (${block.district}) · ${metricVal}%`}
      >
        <Pin
          background={pinBg}
          borderColor="#ffffff"
          glyphColor="#ffffff"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={270}>
          <div className="p-1 text-slate-900">
            <div className="text-[11px] font-medium text-slate-500">
              {block.district} District · Block Node
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900">
              {block.name}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-2 border-y border-slate-200 py-1.5 text-[11px]">
              <div>
                <span className="text-slate-500">Tickets</span>
                <div className="font-mono font-semibold tabular-nums">
                  {block.grievanceVolume}
                </div>
              </div>
              <div>
                <span className="text-slate-500">Repeat</span>
                <div className="font-mono font-semibold text-red-700 tabular-nums">
                  {block.repeatRatePct}%
                </div>
              </div>
              <div>
                <span className="text-slate-500">Closure</span>
                <div className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {block.actionClosurePct}%
                </div>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-slate-700">
              {block.topIssueSummary}
            </p>
            <button
              type="button"
              onClick={() => onInspectCluster(block.topClusterId)}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900"
            >
              <span>Inspect Linked Cluster</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const GROUNDING_PRESETS = [
  'Lok Seva Kendra & Tehsil Office',
  'PHE Water Testing Lab & Sub-Division Office',
  'MPMKVVCL 33/11kV Electricity Substation',
  'Janpad Panchayat & Fair Price Ration Office',
];

export const GeospatialView: React.FC<GeospatialViewProps> = ({
  districts,
  clusters,
  mapsReady,
  onInspectCluster,
}) => {
  const {
    user,
    notes,
    bookmarks,
    signInWithGoogle,
    addOfficerNote,
    deleteOfficerNote,
    toggleBookmark,
  } = useFirebaseAuth();

  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(
    districts[0]?.id ?? 'sehore'
  );
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    districts[0]?.blocks[0]?.id ?? null
  );
  const [metric, setMetric] = useState<MapMetric>('repeat');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [comparePriorPeriod, setComparePriorPeriod] = useState<boolean>(true);
  const [renderMode, setRenderMode] = useState<SpatialRenderMode>(
    mapsReady ? 'google_map' : 'svg_choropleth'
  );

  const availableDepartments = Array.from(new Set(clusters.map((c) => c.department)));

  // Maps Grounding state
  const [groundingQuery, setGroundingQuery] = useState(GROUNDING_PRESETS[0]);
  const [groundingLoading, setGroundingLoading] = useState(false);
  const [groundingError, setGroundingError] = useState<string | null>(null);
  const [groundingResult, setGroundingResult] =
    useState<MapsGroundingResponse | null>(null);

  // Firestore officer field note state
  const [noteInput, setNoteInput] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  const activeDistrict =
    districts.find((d) => d.id === selectedDistrictId) ?? districts[0];

  const activeBlock = activeDistrict?.blocks.find((b) => b.id === selectedBlockId);

  const districtClusters = clusters.filter(
    (c) =>
      (departmentFilter === 'all' || c.department === departmentFilter) &&
      (c.district === activeDistrict?.name ||
        c.affectedBlocks.some((blk) =>
          activeDistrict?.blocks.some((db) => db.name === blk)
        ))
  );

  const districtNotes = notes.filter(
    (n) => n.district === activeDistrict?.name
  );

  const isDistrictBookmarked = bookmarks.some(
    (b) => b.viewType === 'district' && b.targetId === activeDistrict?.id
  );

  const handleSelectBlock = useCallback((blk: BlockHotspot) => {
    const dist = districts.find((d) => d.name === blk.district);
    if (dist) setSelectedDistrictId(dist.id);
    setSelectedBlockId(blk.id);
  }, [districts]);

  const handleRunGrounding = async (e?: React.FormEvent, presetQuery?: string) => {
    if (e) e.preventDefault();
    const targetQuery = (presetQuery ?? groundingQuery).trim();
    if (!targetQuery || !activeDistrict) return;
    setGroundingQuery(targetQuery);
    setGroundingLoading(true);
    setGroundingError(null);

    try {
      const centerLat = activeBlock?.lat ?? activeDistrict.lat;
      const centerLng = activeBlock?.lng ?? activeDistrict.lng;
      const res = await fetch('/api/maps/grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: targetQuery,
          district: activeBlock
            ? `${activeBlock.name}, ${activeDistrict.name}`
            : activeDistrict.name,
          lat: centerLat,
          lng: centerLng,
        }),
      });
      const data = await res.json();
      if (
        res.status === 429 ||
        data?.error?.status === 'RESOURCE_EXHAUSTED'
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (!res.ok) {
        throw new Error(data.error || 'Maps grounding request failed.');
      }
      setGroundingResult(data);
    } catch (err) {
      setGroundingError(
        err instanceof Error
          ? err.message
          : 'Unable to locate service facilities.'
      );
    } finally {
      setGroundingLoading(false);
    }
  };

  const handleSaveFieldNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDistrict) return;
    setNoteError(null);
    setNoteBusy(true);
    try {
      await addOfficerNote({
        district: activeDistrict.name,
        block: activeBlock?.name ?? activeDistrict.blocks[0]?.name ?? 'District HQ',
        clusterId:
          activeBlock?.topClusterId ?? districtClusters[0]?.id ?? 'rc-phe-01',
        noteText: noteInput,
      });
      setNoteInput('');
    } catch (err) {
      setNoteError(
        err instanceof Error ? err.message : 'Unable to save field note.'
      );
    } finally {
      setNoteBusy(false);
    }
  };

  const getDistrictFill = (d: PilotDistrict, isSelected: boolean): string => {
    if (metric === 'closure') {
      if (d.actionClosureRatePct >= 75) return isSelected ? '#bbf7d0' : '#dcfce7';
      if (d.actionClosureRatePct >= 66) return isSelected ? '#bfdbfe' : '#dbeafe';
      return isSelected ? '#fde68a' : '#fef3c7';
    }
    const val = metric === 'repeat' ? d.repeatRatePct : d.nearDuplicateRatePct;
    if (val >= 28 || (metric === 'repeat' && val >= 20)) {
      return isSelected ? '#fecaca' : '#fee2e2';
    }
    if (val >= 23 || (metric === 'repeat' && val >= 17.5)) {
      return isSelected ? '#fde68a' : '#fef3c7';
    }
    return isSelected ? '#bfdbfe' : '#e0f2fe';
  };

  const getMetricValue = (d: PilotDistrict): number => {
    if (metric === 'repeat') return d.repeatRatePct;
    if (metric === 'duplicate') return d.nearDuplicateRatePct;
    return d.actionClosureRatePct;
  };

  const renderTrendPolyline = (values: number[]) => {
    const min = Math.min(...values) - 1;
    const max = Math.max(...values) + 1;
    const width = 260;
    const height = 58;
    const points = values
      .map((v, i) => {
        const x = (i / Math.max(1, values.length - 1)) * width;
        const y = height - ((v - min) / Math.max(0.1, max - min)) * height;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full overflow-visible"
        role="img"
        aria-label="12-week repeat complaint rate trend"
      >
        <polyline
          fill="none"
          stroke="#1d4ed8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
    );
  };

  const allBlocks = districts.flatMap((d) => d.blocks);

  return (
    <div className="space-y-8">
      {/* Header & Layer Metric Control */}
      <div className="civic-toolbar-glass flex flex-col justify-between gap-4 rounded-xl p-5 xl:flex-row xl:items-center">
        <div>
          <div className="font-mono text-[11px] font-bold text-[#B45309] dark:text-amber-300">
            MODULE E · MADHYA PRADESH DISTRICT INTELLIGENCE MAP
          </div>
          <h2 className="mt-0.5 font-display text-base font-bold text-[#0B2545] dark:text-slate-100">
            Central MP Pilot Corridor — Google Maps &amp; Block Hotspots
          </h2>
          <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
            Coordinates aggregated strictly to Block/Tehsil level (minimum k ≥ 5 grievances per node) to protect complainant anonymity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter district map by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2545] dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
          >
            <option value="all">All Departments</option>
            {availableDepartments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setComparePriorPeriod((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
              comparePriorPeriod
                ? 'border-[#0B2545] bg-[#0B2545] text-white dark:bg-[#D97706] dark:border-[#D97706]'
                : 'border-[#CBD5E1] bg-white text-[#475569] dark:border-[#1D3250] dark:bg-[#091322]'
            }`}
          >
            {comparePriorPeriod ? 'Historical Δ On' : 'Historical Δ Off'}
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-1 dark:border-[#1D3250] dark:bg-[#091322]">
            {(
              [
                { id: 'google_map', label: 'Google Map' },
                { id: 'svg_choropleth', label: 'Block Choropleth' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                disabled={mode.id === 'google_map' && !mapsReady}
                onClick={() => setRenderMode(mode.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40 ${
                  renderMode === mode.id
                    ? 'bg-[#0B2545] text-white dark:bg-[#15803D]'
                    : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-1 dark:border-[#1D3250] dark:bg-[#091322]">
            {(
              [
                { id: 'repeat', label: 'Repeat Rate' },
                { id: 'duplicate', label: 'Near-Duplicates' },
                { id: 'closure', label: 'Action Closure' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMetric(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  metric === item.id
                    ? 'bg-[#0B2545] text-white dark:bg-[#15803D]'
                    : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Left Spatial Map + Maps Grounding Service Locator */}
        <div className="space-y-7 lg:col-span-7">
          <section className="civic-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5D8] pb-3 dark:border-[#1E3B42]">
              <span className="text-xs font-semibold text-[#142A2E] dark:text-slate-200">
                {renderMode === 'google_map' && mapsReady
                  ? 'Click any MP block marker on Google Maps to inspect local root causes'
                  : 'Click any pilot district polygon or block node to inspect local root causes'}
              </span>
              <span className="font-mono text-xs text-slate-500">
                5 Districts · 16 Blocks
              </span>
            </div>

            {renderMode === 'google_map' && mapsReady ? (
              <div className="mt-4 h-[460px] w-full overflow-hidden rounded-md border border-slate-200">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={{ lat: 22.95, lng: 77.65 }}
                  defaultZoom={8}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  style={{ width: '100%', height: '100%' }}
                >
                  {allBlocks.map((blk) => (
                    <BlockMapMarker
                      key={blk.id}
                      block={blk}
                      metric={metric}
                      isSelected={blk.id === selectedBlockId}
                      onSelect={handleSelectBlock}
                      onInspectCluster={onInspectCluster}
                    />
                  ))}
                </GoogleMap>
              </div>
            ) : (
              <div className="mt-4 rounded-md border border-slate-100 bg-slate-50 p-3">
                <svg
                  viewBox="60 60 390 460"
                  className="mx-auto max-h-[460px] w-full select-none"
                  role="img"
                  aria-label="Interactive Madhya Pradesh Pilot Districts Hotspot Map"
                >
                  <text
                    x="75"
                    y="88"
                    className="fill-slate-400 text-[10px] font-medium"
                  >
                    Madhya Pradesh Pilot Cluster (Central-South Belt)
                  </text>

                  {districts.map((d) => {
                    const isSelected = d.id === activeDistrict?.id;
                    return (
                      <g
                        key={d.id}
                        onClick={() => {
                          setSelectedDistrictId(d.id);
                          setSelectedBlockId(null);
                        }}
                        className="cursor-pointer"
                      >
                        <path
                          d={d.svgPath}
                          fill={getDistrictFill(d, isSelected)}
                          stroke={isSelected ? '#1d4ed8' : '#64748b'}
                          strokeWidth={isSelected ? 2.5 : 1.2}
                          className="transition-colors duration-150"
                        />
                        <text
                          x={d.labelX}
                          y={d.labelY - 6}
                          textAnchor="middle"
                          className="pointer-events-none fill-slate-900 text-[12px] font-semibold"
                        >
                          {d.name}
                        </text>
                        <text
                          x={d.labelX}
                          y={d.labelY + 10}
                          textAnchor="middle"
                          className="pointer-events-none fill-slate-700 font-mono text-[11px] font-medium"
                        >
                          {getMetricValue(d)}%
                        </text>
                      </g>
                    );
                  })}

                  {districts.flatMap((d) =>
                    d.blocks.map((blk) => {
                      const isBlockSelected = blk.id === selectedBlockId;
                      const blockVal =
                        metric === 'repeat'
                          ? blk.repeatRatePct
                          : metric === 'duplicate'
                            ? blk.nearDuplicatePct
                            : blk.actionClosurePct;
                      const radius = Math.max(
                        5.5,
                        Math.min(11, blk.grievanceVolume / 46)
                      );
                      const fillColor =
                        metric === 'closure'
                          ? blk.actionClosurePct >= 75
                            ? '#15803d'
                            : '#d97706'
                          : blockVal >= 22
                            ? '#b91c1c'
                            : '#1d4ed8';

                      return (
                        <g
                          key={blk.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDistrictId(d.id);
                            setSelectedBlockId(blk.id);
                          }}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={blk.x}
                            cy={blk.y}
                            r={isBlockSelected ? radius + 2.5 : radius}
                            fill={fillColor}
                            fillOpacity={0.85}
                            stroke="#ffffff"
                            strokeWidth={isBlockSelected ? 2.5 : 1.5}
                          />
                          <title>
                            {`${blk.name} (${blk.district}) · ${blk.grievanceVolume} tickets · Repeat ${blk.repeatRatePct}%`}
                          </title>
                        </g>
                      );
                    })
                  )}
                </svg>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-700" />
                  High Repeat Hotspot (≥22%)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-700" />
                  Moderate Block Node
                </span>
              </div>
              <span className="flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-slate-400" />
                Village/House coordinates withheld
              </span>
            </div>
          </section>

          {/* Google Maps Grounding Service Delivery Locator */}
          <section className="civic-card rounded-2xl p-6">
            <div className="border-b border-[#EAE5D8] pb-3 dark:border-[#1E3B42]">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#1B6B46]" />
                <h3 className="font-display text-sm font-bold text-[#0F353A] dark:text-white">
                  Nearby Service Delivery &amp; Camp Locator (Google Maps Grounding)
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
                Locate verified Lok Seva Kendras, PHE sub-divisions, DISCOM substations, or Janpad centres near{' '}
                <span className="font-semibold text-[#142A2E] dark:text-slate-200">
                  {activeBlock
                    ? `${activeBlock.name}, ${activeDistrict?.name}`
                    : activeDistrict?.name}
                </span>
                .
              </p>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {GROUNDING_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void handleRunGrounding(undefined, preset)}
                  className="rounded-xl border border-[#DDD7C8] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#142A2E] hover:bg-[#EFECE3] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleRunGrounding} className="mt-3 flex gap-2">
              <input
                type="text"
                value={groundingQuery}
                onChange={(e) => setGroundingQuery(e.target.value)}
                placeholder="Search offices, water labs, substations, PDS centres..."
                className="min-w-0 flex-1 rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs text-[#142A2E] focus:border-[#1B6B46] focus:outline-none focus:ring-2 focus:ring-[#1B6B46]/20 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={groundingLoading || groundingQuery.trim().length < 3}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6B46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145338] disabled:opacity-60 whitespace-nowrap"
              >
                {groundingLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>Locate Facilities</span>
              </button>
            </form>

            {groundingError && (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {groundingError}
              </div>
            )}

            {groundingResult && (
              <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                  {groundingResult.answerMarkdown}
                </div>

                {groundingResult.places.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Google Maps Verified Sources ({groundingResult.places.length})
                    </div>
                    <ul className="mt-2 divide-y divide-slate-200 rounded-md border border-slate-200">
                      {groundingResult.places.map((place, idx) => (
                        <li key={`${place.uri}-${idx}`} className="p-2.5 text-xs">
                          <a
                            href={place.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
                          >
                            <span>{place.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                          {place.reviewSnippets && place.reviewSnippets.length > 0 && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              {place.reviewSnippets[0]}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right District & Block Drill-Down + Firestore Officer Field Notes */}
        {activeDistrict && (
          <section className="civic-card space-y-5 rounded-2xl p-6 lg:col-span-5">
            <div className="border-b border-[#EAE5D8] pb-4 dark:border-[#1E3B42]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#5A6E72] dark:text-slate-400">
                    Selected Pilot District · {activeDistrict.hindiName}
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#0F353A] dark:text-white">
                    {activeDistrict.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      void signInWithGoogle();
                    } else {
                      void toggleBookmark({
                        targetId: activeDistrict.id,
                        label: `${activeDistrict.name} Pilot District`,
                        viewType: 'district',
                      });
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isDistrictBookmarked
                      ? 'border-[#1B6B46] bg-emerald-50 text-[#1B6B46] dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-[#DDD7C8] bg-white text-[#142A2E] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{isDistrictBookmarked ? 'Saved' : 'Bookmark'}</span>
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {districts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedDistrictId(d.id);
                      setSelectedBlockId(d.blocks[0]?.id ?? null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      d.id === activeDistrict.id
                        ? 'bg-[#0F353A] text-white dark:bg-[#1B6B46]'
                        : 'bg-[#EFECE3] text-[#142A2E] hover:bg-[#E5E0D5] dark:bg-[#0D2126] dark:text-slate-300'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Repeat Rate</div>
                  <div className="font-mono text-base font-bold text-[#0B2545] tabular-nums dark:text-white">
                    {activeDistrict.repeatRatePct}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Near-Duplicate</div>
                  <div className="font-mono text-base font-bold text-[#0B2545] tabular-nums dark:text-white">
                    {activeDistrict.nearDuplicateRatePct}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Action Closure</div>
                  <div className="font-mono text-base font-bold text-[#15803D] tabular-nums dark:text-emerald-300">
                    {activeDistrict.actionClosureRatePct}%
                  </div>
                </div>
              </div>

              {comparePriorPeriod && activeDistrict.weeklyRepeatTrend.length >= 2 && (
                <div className="mt-3 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-3 text-xs dark:border-[#1D3250] dark:bg-[#091322]">
                  <div className="font-mono text-[10px] font-bold text-[#0B2545] uppercase dark:text-amber-300">
                    Historical Comparison (Week 1 Baseline vs Latest Week)
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-xs tabular-nums">
                    <span>
                      Prior Baseline: {activeDistrict.weeklyRepeatTrend[0]}%
                    </span>
                    <span>
                      Current:{' '}
                      {
                        activeDistrict.weeklyRepeatTrend[
                          activeDistrict.weeklyRepeatTrend.length - 1
                        ]
                      }
                      %
                    </span>
                    <span
                      className={`font-bold ${
                        activeDistrict.weeklyRepeatTrend[
                          activeDistrict.weeklyRepeatTrend.length - 1
                        ] <= activeDistrict.weeklyRepeatTrend[0]
                          ? 'text-[#15803D] dark:text-emerald-300'
                          : 'text-[#B91C1C]'
                      }`}
                    >
                      Δ{' '}
                      {(
                        activeDistrict.weeklyRepeatTrend[
                          activeDistrict.weeklyRepeatTrend.length - 1
                        ] - activeDistrict.weeklyRepeatTrend[0]
                      ).toFixed(1)}
                      %
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 12-week repeat rate trajectory */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0B2545] dark:text-slate-200">
                  12-Week Repeat Complaint Trajectory
                </span>
                <span className="font-mono font-bold text-[#15803D] tabular-nums dark:text-emerald-300">
                  {activeDistrict.weeklyRepeatTrend[0]}% →{' '}
                  {
                    activeDistrict.weeklyRepeatTrend[
                      activeDistrict.weeklyRepeatTrend.length - 1
                    ]
                  }
                  %
                </span>
              </div>
              <div className="mt-2 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] px-3 pt-2 dark:border-[#1D3250] dark:bg-[#091322]">
                {renderTrendPolyline(activeDistrict.weeklyRepeatTrend)}
              </div>
            </div>

            {/* Block Hotspot List */}
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Block / Tehsil Aggregation ({activeDistrict.blocks.length} Blocks)
              </h4>
              <div className="mt-2 divide-y divide-slate-200 rounded-md border border-slate-200">
                {activeDistrict.blocks.map((blk) => {
                  const isActive = activeBlock?.id === blk.id;
                  return (
                    <div
                      key={blk.id}
                      onClick={() => setSelectedBlockId(blk.id)}
                      className={`cursor-pointer p-3 transition-colors ${
                        isActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          {blk.name}
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {blk.grievanceVolume} tickets ·{' '}
                          <span className="font-semibold text-slate-900">
                            {blk.repeatRatePct}% repeat
                          </span>
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {blk.topIssueSummary}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-mono text-slate-500 tabular-nums">
                          Near-dup {blk.nearDuplicatePct}% · Closure{' '}
                          {blk.actionClosurePct}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectCluster(blk.topClusterId);
                          }}
                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-900"
                        >
                          <span>Inspect Cluster</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Clusters in Selected District */}
            {districtClusters.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <div className="text-xs font-semibold text-slate-900">
                  Linked Systemic Root-Cause Clusters
                </div>
                <div className="mt-2 space-y-2">
                  {districtClusters.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onInspectCluster(c.id)}
                      className="flex w-full items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="truncate pr-2 font-medium text-slate-800">
                        {c.clusterCode} · {c.title}
                      </span>
                      <span className="font-mono text-blue-700 shrink-0 tabular-nums">
                        {c.repeatRatePct}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Officer Field Inspection Notes (Firestore Sync) */}
            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Officer Field Notes ({activeDistrict.name})
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Sign in to sync notes
                  </button>
                )}
              </div>

              {user && (
                <form onSubmit={handleSaveFieldNote} className="mt-2 space-y-2">
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={`Log de-identified inspection observation for ${
                      activeBlock?.name ?? activeDistrict.name
                    }...`}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                  {noteError && (
                    <p className="text-[11px] text-red-700">{noteError}</p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={noteBusy || noteInput.trim().length < 4}
                      className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {noteBusy ? 'Saving...' : 'Save Field Note'}
                    </button>
                  </div>
                </form>
              )}

              {districtNotes.length > 0 && (
                <div className="mt-3 space-y-2">
                  {districtNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-medium text-slate-700">
                          {note.block} · {note.createdAtLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => void deleteOfficerNote(note.id)}
                          aria-label="Delete note"
                          className="text-slate-400 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-slate-700">{note.noteText}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
