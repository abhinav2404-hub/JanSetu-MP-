import React, { useState } from 'react';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Globe,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { INDIAN_LANGUAGES, type IndianLanguageCode } from '../i18n/indianLanguages';
import type { GovernanceAlertRecord, ViewId } from '../types/grievance';
import { JanSetuLogoEmblem, MpCrestEmblem } from './CivicBrandArt';
import { useFirebaseAuth } from './FirebaseProvider';
import { useLanguage } from './LanguageProvider';

interface TopBarProps {
  activeView: ViewId;
  openAlerts: GovernanceAlertRecord[];
  previewLabel?: string | null;
  onSelectView: (view: ViewId) => void;
  onOpenMobileMenu: () => void;
  onReturnToGate: () => void;
  darkMode: boolean;
  themeMode: 'light' | 'dark' | 'system';
  onChangeThemeMode: (mode: 'light' | 'dark' | 'system') => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  openAlerts,
  previewLabel,
  onSelectView,
  onOpenMobileMenu,
  onReturnToGate,
  darkMode,
  themeMode,
  onChangeThemeMode,
}) => {
  const { user, authBusy, signInWithGoogle, signOutOfficer } = useFirebaseAuth();
  const { languageCode, setLanguageCode, t, audienceMode, setAudienceMode } = useLanguage();
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const viewTitles: Record<ViewId, string> = {
    overview: t.navOverview,
    analytics: t.navRecords,
    clusters: t.navClusters,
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
  };

  const initials = (user?.displayName || user?.email || 'JS')
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <header className="civic-toolbar-glass sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-x-0 border-t-0 px-4 sm:px-6 lg:px-8">
      {/* Left: Mobile Menu + Brand Mark + Current Section */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-[#0F353A] hover:bg-[#EFECE3] dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => onSelectView('overview')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <MpCrestEmblem className="hidden h-8 w-8 shrink-0 sm:block" />
          <JanSetuLogoEmblem className="h-8 w-8 shrink-0" />
          <div className="leading-tight">
            <div className="font-display text-sm font-extrabold tracking-tight text-[#0F353A] dark:text-white">
              JanSetu <span className="text-[#D9823B]">MP</span>
            </div>
            <div className="hidden text-[10px] font-medium text-[#5A6E72] dark:text-teal-200/70 sm:block">
              Madhya Pradesh · Public Service Insights
            </div>
          </div>
        </button>

        <div className="hidden h-6 w-px bg-[#DDD7C8] dark:bg-[#1E3B42] xl:block" />

        <span className="hidden truncate text-xs font-semibold text-[#1B6B46] dark:text-emerald-300 xl:inline">
          {viewTitles[activeView]}
        </span>
      </div>

      {/* Right: Audience Mode Switch, 23 Indian Languages Selector, Theme, Alerts, Profile */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        {/* Citizen Easy Mode vs Officer Portal Switcher */}
        <div
          className="hidden items-center rounded-xl border border-[#DDD7C8] bg-[#F3EFE6]/80 p-0.5 text-[11px] font-semibold dark:border-[#1E3B42] dark:bg-[#0A1C20] md:flex"
          role="group"
          aria-label="Switch user mode"
        >
          <button
            type="button"
            onClick={() => {
              setAudienceMode('citizen');
              onSelectView('overview');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-all whitespace-nowrap ${
              audienceMode === 'citizen'
                ? 'bg-white text-[#9A4D12] shadow-2xs dark:bg-[#D9823B] dark:text-white'
                : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-300'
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-all whitespace-nowrap ${
              audienceMode === 'officer'
                ? 'bg-[#1B6B46] text-white shadow-2xs'
                : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-300'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>{t.officerMode}</span>
          </button>
        </div>

        {/* All 22 Scheduled Indian Languages + English Selector */}
        <div className="relative flex items-center">
          <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#1B6B46] dark:text-emerald-300" />
          <select
            aria-label={t.websiteLanguage}
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value as IndianLanguageCode)}
            className="max-w-[140px] rounded-xl border border-[#DDD7C8] bg-white/90 py-1.5 pr-2 pl-7 text-xs font-semibold text-[#0F353A] focus:border-[#D9823B] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-100 sm:max-w-[175px]"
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
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-[#0F353A] hover:bg-white dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
        >
          {themeMode === 'dark' ? (
            <Moon className="h-4 w-4 text-indigo-400" />
          ) : themeMode === 'light' ? (
            <Sun className="h-4 w-4 text-amber-500" />
          ) : (
            <span className="font-mono text-[10px] font-bold text-teal-600 dark:text-teal-300">
              AUTO
            </span>
          )}
          <span className="hidden capitalize sm:inline">{themeMode}</span>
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
            className="relative rounded-xl border border-[#DDD7C8] bg-white/80 p-2 text-[#0F353A] hover:bg-white dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
          >
            <Bell className="h-4 w-4" />
            {openAlerts.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B54747] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                {openAlerts.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="civic-card absolute right-0 mt-2 w-80 rounded-2xl p-3.5 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-2 dark:border-[#1E3B42]">
                <span className="text-xs font-bold text-[#0F353A] dark:text-white">
                  Active Alerts ({openAlerts.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    onSelectView('alerts');
                  }}
                  className="text-[11px] font-semibold text-[#1B6B46] hover:underline dark:text-emerald-300"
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
                    className="w-full rounded-xl bg-[#F7F5EE] p-2.5 text-left text-xs hover:bg-[#EFECE3] dark:bg-[#0A181B] dark:hover:bg-white/5"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#5A6E72] dark:text-slate-400">
                      <span>{al.alertCode}</span>
                      <span>{al.district}</span>
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0F353A] dark:text-slate-100">
                      {al.title}
                    </div>
                  </button>
                ))}
                {openAlerts.length === 0 && (
                  <p className="py-4 text-center text-xs text-[#5A6E72]">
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
            className="flex items-center gap-2 rounded-xl border border-[#DDD7C8] bg-white/85 py-1 pr-2.5 pl-1 text-xs font-semibold text-[#0F353A] hover:bg-white dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                className="h-7 w-7 rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B6B46] font-display text-[11px] font-bold text-white">
                {initials}
              </span>
            )}
            <span className="hidden max-w-[105px] truncate sm:inline">
              {user?.displayName || previewLabel || 'Preview'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#5A6E72]" />
          </button>

          {profileOpen && (
            <div className="civic-card absolute right-0 mt-2 w-64 rounded-2xl p-2.5 shadow-xl">
              <div className="border-b border-[#E5E0D5] px-2.5 py-2 dark:border-[#1E3B42]">
                <div className="truncate text-xs font-bold text-[#0F353A] dark:text-white">
                  {user
                    ? user.displayName || user.email
                    : audienceMode === 'citizen'
                      ? 'Citizen Easy Mode'
                      : 'Officer Preview Mode'}
                </div>
                <div className="truncate text-[11px] text-[#5A6E72] dark:text-slate-400">
                  {user?.email || previewLabel || 'JanSetu MP Showcase'}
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
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-medium text-[#0F353A] hover:bg-[#F7F5EE] dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#1B6B46]" />
                  <span>
                    Switch to {audienceMode === 'citizen' ? t.officerMode : t.citizenMode}
                  </span>
                </button>

                {!user && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setProfileOpen(false);
                      void signInWithGoogle();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-medium text-[#1B6B46] hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-white/10"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign in with Google</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectView('auth-portal');
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[#142A2E] hover:bg-[#F7F5EE] dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1B6B46]" />
                  <span>Account &amp; RBAC Security</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onReturnToGate();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[#142A2E] hover:bg-[#F7F5EE] dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <Lock className="h-3.5 w-3.5 text-[#D9823B]" />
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
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[#B54747] hover:bg-red-50 dark:text-rose-400 dark:hover:bg-red-950/30"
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
    </header>
  );
};
