import React from 'react';
import {
  Activity,
  BellRing,
  Bot,
  Box,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileSearch,
  FileSpreadsheet,
  Home,
  Layers,
  Lock,
  MapPin,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { RoleCode, RoleDefinition, ViewId } from '../types/grievance';
import { SidebarSkylineArt } from './CivicBrandArt';
import { useLanguage } from './LanguageProvider';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  activeRoleCode: RoleCode;
  roles: RoleDefinition[];
  onChangeRoleCode: (code: RoleCode) => void;
  pendingClusterCount: number;
  openAlertsCount: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  heading?: string;
  items: Array<{
    id: ViewId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  activeRoleCode,
  roles,
  onChangeRoleCode,
  pendingClusterCount,
  openAlertsCount,
  isOpenMobile,
  onCloseMobile,
}) => {
  const { t, audienceMode, setAudienceMode } = useLanguage();

  const citizenGroups: NavGroup[] = [
    {
      heading: t.citizenMode,
      items: [
        { id: 'overview', label: t.navOverview, icon: Home },
        { id: 'intake', label: t.reportIssueBtn, icon: ClipboardCheck },
        { id: 'assistant', label: t.speakHelpBtn, icon: Bot },
        { id: 'geospatial', label: t.localMapBtn, icon: MapPin },
        { id: 'clusters', label: t.commonIssuesBtn, icon: Layers },
        { id: 'outcomes', label: t.navOutcomes, icon: CheckCircle2 },
      ],
    },
  ];

  const officerGroups: NavGroup[] = [
    {
      heading: 'Governance Intelligence',
      items: [
        { id: 'overview', label: t.navOverview, icon: Home },
        { id: 'grievances', label: t.navGrievances, icon: FileSearch },
        { id: 'clusters', label: t.navClusters, icon: Layers },
        { id: 'predictions', label: t.navPredictions, icon: Activity },
        { id: 'geospatial', label: t.navDistricts, icon: MapPin },
        { id: 'analytics', label: t.navRecords, icon: FileSpreadsheet },
        { id: 'three3d', label: t.nav3DGraphs, icon: Box },
      ],
    },
    {
      heading: 'Action & Audit',
      items: [
        { id: 'alerts', label: t.navAlerts, icon: BellRing },
        { id: 'interventions', label: t.navInterventions, icon: ShieldCheck },
        { id: 'outcomes', label: t.navOutcomes, icon: CheckCircle2 },
        { id: 'intake', label: 'Data Quality Lab', icon: ClipboardCheck },
        { id: 'models', label: t.navAiInsights, icon: Sparkles },
        { id: 'assistant', label: t.navAssistant, icon: Bot },
        { id: 'reports', label: t.navReports, icon: Download },
        { id: 'governance', label: t.navGovernance, icon: Database },
        { id: 'admin', label: t.navAdmin, icon: Settings },
        { id: 'auth-portal', label: t.navSecurity, icon: Lock },
      ],
    },
  ];

  const navGroups = audienceMode === 'citizen' ? citizenGroups : officerGroups;

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/55 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="JanSetu MP Navigation Sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col bg-[#0B2545] text-white border-r border-[#173A63] transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mobile Header */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4 lg:hidden">
          <span className="font-display text-sm font-bold tracking-tight">
            JanSetu <span className="text-[#F59E0B]">MP</span>
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile Citizen/Officer Mode Quick Toggle */}
        <div className="border-b border-white/10 px-3 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#071A33] p-1 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => {
                setAudienceMode('citizen');
                onSelectView('overview');
              }}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${
                audienceMode === 'citizen' ? 'bg-[#D97706] text-white' : 'text-slate-300'
              }`}
            >
              <Users className="h-3 w-3" />
              <span>Citizen</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAudienceMode('officer');
                onSelectView('overview');
              }}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${
                audienceMode === 'officer' ? 'bg-[#15803D] text-white' : 'text-slate-300'
              }`}
            >
              <Briefcase className="h-3 w-3" />
              <span>Officer</span>
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
          aria-label="JanSetu MP Navigation"
        >
          {navGroups.map((group, idx) => (
            <div key={group.heading ?? `group-${idx}`}>
              {group.heading && (
                <div className="px-3 pb-1.5 text-[10px] font-bold tracking-[0.14em] text-amber-200/80 uppercase">
                  {group.heading}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        onSelectView(item.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] transition-colors whitespace-nowrap ${
                        isActive
                          ? 'border-l-4 border-[#D97706] bg-white font-bold text-[#0B2545]'
                          : 'border-l-4 border-transparent font-medium text-slate-200 hover:bg-[#13315C] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#0B2545]' : 'text-slate-300'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>

                      {audienceMode === 'officer' &&
                        item.id === 'clusters' &&
                        pendingClusterCount > 0 && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                              isActive
                                ? 'bg-amber-100 text-[#B45309]'
                                : 'bg-amber-500/20 text-amber-200'
                            }`}
                          >
                            {pendingClusterCount}
                          </span>
                        )}

                      {audienceMode === 'officer' &&
                        item.id === 'alerts' &&
                        openAlertsCount > 0 && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                              isActive
                                ? 'bg-red-100 text-[#B91C1C]'
                                : 'bg-red-500/25 text-red-200'
                            }`}
                          >
                            {openAlertsCount}
                          </span>
                        )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Role Selector & Architectural Civic Skyline */}
        <div className="border-t border-white/10 bg-[#071A33]">
          {audienceMode === 'officer' && (
            <div className="px-3.5 pt-3 pb-2">
              <label
                htmlFor="rbac-role-select"
                className="block text-[11px] font-semibold text-slate-300"
              >
                Active Officer Role
              </label>
              <select
                id="rbac-role-select"
                value={activeRoleCode}
                onChange={(e) => onChangeRoleCode(e.target.value as RoleCode)}
                className="mt-1.5 w-full rounded-lg border border-white/20 bg-[#0B2545] px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#D97706]"
              >
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative overflow-hidden">
            <SidebarSkylineArt className="h-16 w-full opacity-60" />
            <div className="absolute inset-x-0 bottom-2 px-4 text-center">
              <div className="font-display text-[11px] font-semibold tracking-wide text-slate-200">
                JanSetu MP · Preventive Governance
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
