import React, { useState } from 'react';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Database,
  Globe,
  HelpCircle,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { INDIAN_LANGUAGES, type IndianLanguageCode } from '../i18n/indianLanguages';
import type {
  DataEnvironmentMode,
  EnvironmentStatePayload,
  GovernanceAlertRecord,
  ViewId,
} from '../types/grievance';
import { JanSetuLogoEmblem, MpCrestEmblem } from './CivicBrandArt';
import { PWAInstallButton } from './PWAInstallButton';
import { useFirebaseAuth } from './FirebaseProvider';
import { useLanguage } from './LanguageProvider';

interface TopBarProps {
  activeView: ViewId;
  openAlerts: GovernanceAlertRecord[];
  previewLabel?: string | null;
  environmentState?: EnvironmentStatePayload | null;
  onSelectView: (view: ViewId) => void;
  onOpenMobileMenu: () => void;
  onReturnToGate: () => void;
  onOpenGuidedDemo?: () => void;
  onOpenEnvironmentModal?: () => void;
  onResetDemo?: () => Promise<void>;
  onQuickSwitchMode?: (mode: DataEnvironmentMode) => Promise<void>;
  themeMode: 'light' | 'dark' | 'system';
  onChangeThemeMode: (mode: 'light' | 'dark' | 'system') => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  openAlerts,
  previewLabel,
  environmentState,
  onSelectView,
  onOpenMobileMenu,
  onReturnToGate,
  onOpenGuidedDemo,
  onOpenEnvironmentModal,
  onResetDemo,
  themeMode,
  onChangeThemeMode,
}) => {
  const { user, authBusy, signInWithGoogle, signOutOfficer } = useFirebaseAuth();
  const { languageCode, setLanguageCode, t, audienceMode, setAudienceMode } = useLanguage();
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const dataMode: DataEnvironmentMode = environmentState?.mode ?? 'demo';

  const viewTitles: Record<ViewId, string> = {
    overview: t.navOverview,
    grievances: t.navGrievances,
    analytics: t.navRecords,
    clusters: t.navClusters,
    predictions: t.navPredictions,
    geospatial: t.navDistricts,
    three3d: t.nav3DGraphs,
    alerts: t.navAlerts,
    interventions: t.navInterventions,
    outcomes: t.navOutcomes,
    intake: t.navIntake,
    models: t.navAiInsights,
    assistant: t.navAssistant,
    reports: t.navReports,
    governance: t.navGovernance,
    admin: t.navAdmin,
    'auth-portal': t.navSecurity,
    'authorized-log': t.navAuthorizedLog ?? 'Authorized Operations Log',
  };

  const initials = (user?.displayName || user?.email || 'JS')
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleResetDemoClick = async () => {
    if (!onResetDemo) return;
    setResetBusy(true);
    try {
      await onResetDemo();
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <header className="civic-toolbar-glass sticky top-0 z-30 shrink-0 border-x-0 border-t-0">
      <div className="gov-tricolor-strip h-1 w-full" aria-hidden="true" />
      <div className="flex h-15 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Menu + Brand Mark + Current Section */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="rounded-lg p-2 text-[#0B2545] hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap"
          >
            <MpCrestEmblem className="hidden h-8 w-8 shrink-0 sm:block" />
            <JanSetuLogoEmblem className="h-8 w-8 shrink-0" />
            <div className="leading-tight">
              <div className="font-display text-sm font-extrabold tracking-tight text-[#0B2545] dark:text-white">
                JanSetu <span className="text-[#D97706]">MP</span>
              </div>
              <div className="hidden text-[10px] font-medium text-[#475569] dark:text-slate-400 sm:block">
                Govt. of Madhya Pradesh · Preventive Governance
              </div>
            </div>
          </button>

          <div className="hidden h-6 w-px bg-[#E2DDD2] dark:bg-[#1D3250] xl:block" />

          <span className="hidden truncate text-xs font-bold text-[#0B2545] dark:text-amber-300 xl:inline">
            {viewTitles[activeView]}
          </span>
        </div>

        {/* Right: Data Environment Mode, Guided Demo, Audience Mode, Language, Theme, Alerts, Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Explicit DEMO MODE / REAL DATA MODE Switcher */}
          {audienceMode === 'officer' && onOpenEnvironmentModal && (
            <button
              type="button"
              onClick={onOpenEnvironmentModal}
              title="Inspect or switch Demo vs Real Data environment"
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold transition-colors whitespace-nowrap sm:inline-flex ${
                dataMode === 'real'
                  ? 'border-[#15803D]/40 bg-emerald-50 text-[#15803D] hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-[#D97706]/45 bg-amber-50 text-[#B45309] hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300'
              }`}
            >
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span>{dataMode === 'real' ? 'REAL DATA' : 'DEMO MODE'}</span>
            </button>
          )}

          {/* PWA Home Screen Install Button */}
          <PWAInstallButton />

          {/* Judge Guided Walkthrough Trigger */}
          {onOpenGuidedDemo && (
            <button
              type="button"
              onClick={onOpenGuidedDemo}
              className="hidden items-center gap-1.5 rounded-lg border border-[#0B2545]/20 bg-[#FAF8F3] px-2.5 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-[#EFECE3] dark:border-[#243C61] dark:bg-[#13253F] dark:text-slate-100 dark:hover:bg-[#1B3354] whitespace-nowrap lg:inline-flex"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#D97706]" />
              <span>Guided Demo</span>
            </button>
          )}

          {/* Citizen Easy Mode vs Officer Portal Switcher */}
          <div
            className="hidden items-center rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-0.5 text-[11px] font-semibold dark:border-[#1D3250] dark:bg-[#091322] md:flex"
            role="group"
            aria-label="Switch portal experience"
          >
            <button
              type="button"
              onClick={() => {
                setAudienceMode('citizen');
                onSelectView('overview');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors whitespace-nowrap ${
                audienceMode === 'citizen'
                  ? 'bg-[#D97706] text-white'
                  : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{t.citizenMode}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAudienceMode('officer');
                onSelectView('overview');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors whitespace-nowrap ${
                audienceMode === 'officer'
                  ? 'bg-[#0B2545] text-white dark:bg-[#15803D]'
                  : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-300'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>{t.officerMode}</span>
            </button>
          </div>

          {/* All 22 Scheduled Indian Languages + English Selector */}
          <div className="relative flex items-center">
            <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#0B2545] dark:text-slate-300" />
            <select
              aria-label={t.websiteLanguage}
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value as IndianLanguageCode)}
              className="max-w-[125px] rounded-lg border border-[#E2DDD2] bg-white py-1.5 pr-2 pl-7 text-xs font-semibold text-[#0B2545] focus:border-[#D97706] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-slate-100 sm:max-w-[155px]"
            >
              {INDIAN_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.englishName})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextMode =
                themeMode === 'light' ? 'dark' : themeMode === 'dark' ? 'system' : 'light';
              onChangeThemeMode(nextMode);
            }}
            aria-label={`Theme mode: ${themeMode}. Click to switch.`}
            title={`Theme mode: ${themeMode}. Click to switch.`}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2DDD2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-slate-200"
          >
            {themeMode === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-amber-300" />
            ) : themeMode === 'light' ? (
              <Sun className="h-3.5 w-3.5 text-[#D97706]" />
            ) : (
              <span className="font-mono text-[10px] font-bold text-[#0B2545] dark:text-amber-300">
                AUTO
              </span>
            )}
            <span className="hidden capitalize xl:inline">{themeMode}</span>
          </button>

          {/* Alert Bell Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setBellOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-label="Open alert notifications"
              className="relative rounded-lg border border-[#E2DDD2] bg-white p-2 text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-slate-200"
            >
              <Bell className="h-4 w-4" />
              {openAlerts.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C1C] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                  {openAlerts.length}
                </span>
              )}
            </button>

            {bellOpen && (
              <div className="civic-card absolute right-0 mt-2 w-80 rounded-xl p-3.5 shadow-xl">
                <div className="flex items-center justify-between border-b border-[#E2DDD2] pb-2 dark:border-[#1D3250]">
                  <span className="text-xs font-bold text-[#0B2545] dark:text-white">
                    Active Alerts ({openAlerts.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      onSelectView('alerts');
                    }}
                    className="text-[11px] font-semibold text-[#15803D] hover:underline dark:text-emerald-300"
                  >
                    Open Queue
                  </button>
                </div>
                <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                  {openAlerts.slice(0, 4).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        onSelectView('alerts');
                      }}
                      className="w-full rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-2.5 text-left text-xs hover:bg-[#F1EDE2] dark:border-[#1D3250] dark:bg-[#091322] dark:hover:bg-white/5"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#475569] dark:text-slate-400">
                        <span>{al.alertCode}</span>
                        <span>{al.district}</span>
                      </div>
                      <div className="mt-0.5 font-semibold text-[#0B2545] dark:text-slate-100">
                        {al.title}
                      </div>
                    </button>
                  ))}
                  {openAlerts.length === 0 && (
                    <p className="py-4 text-center text-xs text-[#475569]">
                      No open alerts awaiting review.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setBellOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg border border-[#E2DDD2] bg-white py-1 pr-2 pl-1 text-xs font-semibold text-[#0B2545] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:bg-[#0F1D32] dark:text-white"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  className="h-7 w-7 rounded-md object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0B2545] font-display text-[11px] font-bold text-white dark:bg-[#D97706]">
                  {initials}
                </span>
              )}
              <span className="hidden max-w-[95px] truncate sm:inline">
                {user?.displayName || previewLabel || 'Preview'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#475569]" />
            </button>

            {profileOpen && (
              <div className="civic-card absolute right-0 mt-2 w-68 rounded-xl p-2.5 shadow-xl">
                <div className="border-b border-[#E2DDD2] px-2.5 py-2 dark:border-[#1D3250]">
                  <div className="truncate text-xs font-bold text-[#0B2545] dark:text-white">
                    {user
                      ? user.displayName || user.email
                      : audienceMode === 'citizen'
                        ? 'Citizen Easy Mode'
                        : 'Officer Preview Mode'}
                  </div>
                  <div className="truncate text-[11px] text-[#475569] dark:text-slate-400">
                    {user?.email || previewLabel || 'JanSetu MP Governance'}
                  </div>
                </div>

                <div className="mt-1.5 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAudienceMode(audienceMode === 'citizen' ? 'officer' : 'citizen');
                      setProfileOpen(false);
                      onSelectView('overview');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0B2545] hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-white/10"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                    <span>
                      Switch to {audienceMode === 'citizen' ? t.officerMode : t.citizenMode}
                    </span>
                  </button>

                  {onOpenGuidedDemo && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenGuidedDemo();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0B2545] hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-[#D97706]" />
                      <span>Open Judge Guided Demo</span>
                    </button>
                  )}

                  {onOpenEnvironmentModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenEnvironmentModal();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0B2545] hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      <Database className="h-3.5 w-3.5 text-[#0B2545] dark:text-amber-300" />
                      <span>Data Mode ({dataMode === 'real' ? 'Real Data' : 'Demo Mode'})</span>
                    </button>
                  )}

                  {onResetDemo && (
                    <button
                      type="button"
                      disabled={resetBusy}
                      onClick={() => {
                        setProfileOpen(false);
                        void handleResetDemoClick();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#B45309] hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-white/10"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{resetBusy ? 'Resetting Demo...' : 'Reset Demo Scenario'}</span>
                    </button>
                  )}

                  {!user && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        setProfileOpen(false);
                        void signInWithGoogle();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#15803D] hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-white/10"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Sign in with Google SSO</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSelectView('auth-portal');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[#0F172A] hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-white/10"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                    <span>Account &amp; RBAC Security</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onReturnToGate();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[#0F172A] hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-white/10"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>Return to Welcome Gate</span>
                  </button>

                  {user && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        setProfileOpen(false);
                        void signOutOfficer();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[#B91C1C] hover:bg-red-50 dark:text-rose-400 dark:hover:bg-red-950/30"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
