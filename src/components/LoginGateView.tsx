import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { INDIAN_LANGUAGES, type IndianLanguageCode } from '../i18n/indianLanguages';
import type { RoleCode, RoleDefinition } from '../types/grievance';
import { JanSetuLogoEmblem, LoginHeroArtwork } from './CivicBrandArt';
import { useFirebaseAuth } from './FirebaseProvider';
import { useLanguage } from './LanguageProvider';
import { Login3DBackground } from './Login3DBackground';
import { motion } from 'framer-motion';

interface LoginGateViewProps {
  roles: RoleDefinition[];
  activeRoleCode: RoleCode;
  onChangeRoleCode: (code: RoleCode) => void;
  onEnterPortal: (profileNote?: string) => void;
  darkMode: boolean;
  themeMode: 'light' | 'dark' | 'system';
  onChangeThemeMode: (mode: 'light' | 'dark' | 'system') => void;
}

type GateTab = 'signin' | 'signup' | 'demo';

const DEFAULT_GATE_ROLES: Array<{ code: RoleCode; name: string; desc: string }> = [
  {
    code: 'platform_super_admin',
    name: 'State Governance Admin',
    desc: 'Full analytics, alerts, interventions & audit control',
  },
  {
    code: 'district_officer',
    name: 'District Nodal Officer',
    desc: 'District clusters, field review & intervention milestones',
  },
  {
    code: 'analyst',
    name: 'Policy & NLP Analyst',
    desc: '3D graphs, root-cause exploration & data ingestion',
  },
  {
    code: 'viewer',
    name: 'Read-Only Reviewer',
    desc: 'Aggregate dashboards, maps & outcome review',
  },
];

export const LoginGateView: React.FC<LoginGateViewProps> = ({
  roles,
  activeRoleCode,
  onChangeRoleCode,
  onEnterPortal,
  darkMode,
  themeMode,
  onChangeThemeMode,
}) => {
  const { user, authBusy, authError, signInWithGoogle } = useFirebaseAuth();
  const { languageCode, setLanguageCode, t, setAudienceMode } = useLanguage();

  const [tab, setTab] = useState<GateTab>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupDepartment, setSignupDepartment] = useState('Public Health Engineering (PHE)');
  const [signupDistrict, setSignupDistrict] = useState('Bhopal');
  const [signupSubmitted, setSignupSubmitted] = useState(false);
  const [signupBusy, setSignupBusy] = useState(false);

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormNotice(null);
    if (user) {
      setAudienceMode('officer');
      onEnterPortal(`Signed in as ${user.displayName || user.email}`);
      return;
    }
    if (!emailInput.trim()) {
      setFormNotice(
        'Enter your workspace email, sign in with Google, or use one-click Citizen / Officer Demo below.'
      );
      return;
    }
    setAudienceMode('officer');
    onEnterPortal(`Workspace session for ${emailInput.trim()}`);
  };

  const handleGoogleEnter = async () => {
    setFormNotice(null);
    await signInWithGoogle();
    setAudienceMode('officer');
    onEnterPortal('Authenticated via Google Workspace SSO');
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormNotice(null);
    if (!signupName.trim() || !signupEmail.trim()) {
      setFormNotice('Please enter your full name and email address.');
      return;
    }
    setSignupBusy(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 250));
      setSignupSubmitted(true);
    } finally {
      setSignupBusy(false);
    }
  };

  const handleEnterCitizenEasy = () => {
    setAudienceMode('citizen');
    onChangeRoleCode('viewer');
    onEnterPortal('Citizen Easy Mode');
  };

  const handleEnterOfficerDemo = () => {
    setAudienceMode('officer');
    onEnterPortal(`Officer Preview (${activeRoleCode})`);
  };

  const availableRoles =
    roles.length > 0
      ? roles.map((r) => ({ code: r.code, name: r.name, desc: r.description }))
      : DEFAULT_GATE_ROLES;

  return (
    <div className="relative flex min-h-screen flex-col lg:grid lg:grid-cols-12">
      {/* LEFT PANEL: Deep Forest Teal Civic Storytelling (Mimicking Reference Screenshot) */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#123B40] via-[#0E2F34] to-[#081F23] px-7 py-8 text-white sm:px-12 sm:py-10 lg:col-span-7 lg:px-14 lg:py-12">
        <Login3DBackground />
        {/* Subtle Concentric Geometric Rings */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute -top-8 -right-8 h-[380px] w-[380px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute bottom-10 -left-24 h-[340px] w-[340px] rounded-full border border-white/[0.04]" />

        {/* Left Top Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <JanSetuLogoEmblem className="h-11 w-11 shrink-0 shadow-md" />
            <div>
              <div className="font-display text-lg font-extrabold tracking-tight text-white">
                JanSetu <span className="text-[#E4A86E]">MP</span>
              </div>
              <div className="text-[11px] font-medium tracking-wider text-teal-100/75 uppercase">
                Madhya Pradesh · Public Service Insights
              </div>
            </div>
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-teal-50 backdrop-blur-md transition-colors hover:bg-white/20"
          >
            {themeMode === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-indigo-300" />
            ) : themeMode === 'light' ? (
              <Sun className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <span className="font-mono text-[10px] font-bold text-teal-200">AUTO</span>
            )}
            <span className="hidden capitalize sm:inline">{themeMode}</span>
          </button>
        </div>

        {/* Center Hero Typography + Visual Card with Glassmorphic Bar Overlay */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative z-10 my-8 max-w-2xl lg:my-10"
        >
          <div className="text-[11px] font-semibold tracking-[0.16em] text-teal-200/80 uppercase">
            Public Service · Human Review · All 22 Indian Languages
          </div>

          <h1 className="mt-4 font-display text-4xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl">
            {t.heroTitleTop}
            <br />
            <span className="text-[#E4A86E]">{t.heroTitleAccent}</span>
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-teal-50/85 sm:text-base">
            {t.heroSubtitle}
          </p>

          {/* Visual Civic Showcase Card with 3D Depth & Floating Glassmorphism Widget */}
          <div className="group relative mt-7 overflow-hidden rounded-2xl border border-white/20 shadow-2xl transition-all duration-700 hover:scale-[1.01] hover:shadow-[0_25px_50px_-12px_rgba(27,107,70,0.35)]" style={{ transformStyle: 'preserve-3d', perspective: '1200px' }}>
            <img
              src="/assets/aistudio/Screenshot_2026-11-30_222744_241a031f.png"
              alt="JanSetu MP Governance & Public Service Administration Facility"
              className="h-44 w-full object-cover transition-transform duration-700 group-hover:scale-105 group-hover:rotate-1 sm:h-52"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081F23]/85 via-[#081F23]/20 to-transparent" />

            {/* Floating Glassmorphism Rising Bars Widget */}
            <div className="absolute right-4 bottom-4 rounded-xl border border-white/25 bg-white/15 p-3.5 backdrop-blur-md shadow-lg sm:right-6 sm:bottom-5">
              <div className="mb-2 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
              </div>
              <div className="flex items-end gap-2">
                {[18, 26, 32, 42, 50].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}px` }}
                    className="w-5 rounded-md bg-gradient-to-t from-[#75B79E] via-[#C3DFAD] to-[#FBE3A4] opacity-95 sm:w-6"
                  />
                ))}
              </div>
              <div className="mt-2 h-1 w-24 rounded-full bg-white/30" />
            </div>

            <div className="absolute bottom-3.5 left-4 text-[11px] font-medium text-white/85">
              Authentic documentary photograph · MP Public Service Facility
            </div>
          </div>

          {/* 3 Quiet Unboxed Pillars */}
          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-teal-100/90">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-[#E4A86E]" />
              <span>Original public-service mark</span>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 backdrop-blur-sm">
              <Users className="h-3.5 w-3.5 text-emerald-300" />
              <span>Human review · Zero auto-punishment</span>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 backdrop-blur-sm">
              <Globe className="h-3.5 w-3.5 text-teal-200" />
              <span>23 Indian languages supported</span>
            </span>
          </div>
        </motion.div>

        {/* Left Footer Note */}
        <div className="relative z-10 text-xs text-teal-200/65">
          Independent preventive governance prototype · Synthetic sample data only
        </div>
      </section>

      {/* RIGHT PANEL: Warm Ivory Surface + Elevated Login / Language Card */}
      <section className="flex flex-col items-center justify-center bg-[#FAF8F3] px-5 py-10 text-[#142A2E] dark:bg-[#081518] dark:text-slate-100 sm:px-10 lg:col-span-5 lg:px-12">
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
          className="civic-card w-full max-w-md rounded-2xl p-6 sm:p-8"
        >
          {/* Card Top Bar */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-[0.12em] text-[#5A6E72] uppercase dark:text-teal-200/70">
              Madhya Pradesh Workspace
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#1B6B46] dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              <span>SECURE ACCESS</span>
            </span>
          </div>

          {/* Website Language Selector (All 22 Indian Languages + English) */}
          <div className="mt-4">
            <label
              htmlFor="gate-language-select"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#142A2E] dark:text-slate-200"
            >
              <Globe className="h-3.5 w-3.5 text-[#1B6B46]" />
              <span>{t.websiteLanguage}</span>
            </label>
            <select
              id="gate-language-select"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value as IndianLanguageCode)}
              className="w-full rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2.5 text-sm font-medium text-[#142A2E] shadow-2xs transition-colors focus:border-[#D9823B] focus:outline-none focus:ring-2 focus:ring-[#D9823B]/20 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
            >
              {INDIAN_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} — {lang.englishName} ({lang.regionHint})
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F353A] dark:text-white">
              {tab === 'signup'
                ? t.createAccountTab
                : tab === 'demo'
                  ? t.quickDemoTab
                  : t.welcomeBack}
            </h2>
            <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
              {t.signInSubtitle}
            </p>
          </div>

          {/* Segmented Tab Control */}
          <div className="mt-5 grid grid-cols-3 rounded-xl bg-[#EFECE3] p-1 text-xs font-semibold dark:bg-[#0D2126]">
            {(
              [
                { id: 'signin', label: t.signInTab },
                { id: 'signup', label: t.createAccountTab },
                { id: 'demo', label: t.quickDemoTab },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setFormNotice(null);
                }}
                className={`rounded-lg py-2 transition-all whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white text-[#0F353A] shadow-xs dark:bg-[#1B6B46] dark:text-white'
                    : 'text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {(authError || formNotice) && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
              {authError || formNotice}
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {tab === 'signin' && (
            <form onSubmit={handleSignInSubmit} className="mt-5 space-y-4">
              {user && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-[#1B6B46]" />
                    Signed in: {user.displayName || user.email}
                  </span>
                  <button
                    type="button"
                    onClick={handleEnterOfficerDemo}
                    className="font-bold text-[#1B6B46] underline"
                  >
                    Open
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#142A2E] dark:text-slate-300">
                  {t.emailLabel}
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@example.org"
                  className="w-full rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2.5 text-sm text-[#142A2E] placeholder:text-slate-400 focus:border-[#D9823B] focus:outline-none focus:ring-2 focus:ring-[#D9823B]/25 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#142A2E] dark:text-slate-300">
                  {t.passphraseLabel}
                </label>
                <div className="relative">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Optional for preview access"
                    className="w-full rounded-xl border border-[#DDD7C8] bg-white py-2.5 pr-16 pl-3.5 text-sm text-[#142A2E] placeholder:text-slate-400 focus:border-[#D9823B] focus:outline-none focus:ring-2 focus:ring-[#D9823B]/25 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Hide passphrase' : 'Show passphrase'}
                    className="absolute top-1/2 right-3 inline-flex -translate-y-1/2 items-center gap-1 text-xs font-semibold text-[#5A6E72] hover:text-[#0F353A] dark:text-slate-300"
                  >
                    {showPasscode ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>{showPasscode ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B46] py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#145338]"
              >
                <span>{t.signInSecurely}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {/* Effortless 1-Click Paths for Normal People & Government People */}
              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleEnterCitizenEasy}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#D9823B]/45 bg-[#FDF7EE] px-3 py-2.5 text-xs font-bold text-[#9A4D12] transition-colors hover:bg-[#F9EBD6] dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300"
                >
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.enterCitizenEasy}</span>
                </button>

                <button
                  type="button"
                  onClick={handleEnterOfficerDemo}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#0F353A]/25 bg-white px-3 py-2.5 text-xs font-bold text-[#0F353A] transition-colors hover:bg-[#F0F4F3] dark:border-[#2B4E56] dark:bg-[#0D2126] dark:text-teal-200"
                >
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#1B6B46]" />
                  <span className="truncate">{t.enterOfficerPortal}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleEnter()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DDD7C8] bg-white px-3 py-2 text-xs font-semibold text-[#142A2E] transition-colors hover:bg-[#F7F5EE] disabled:opacity-60 dark:border-[#24434A] dark:bg-[#0D2126] dark:text-slate-200"
              >
                {authBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1B6B46]" />
                )}
                <span>Continue with Google SSO</span>
              </button>
            </form>
          )}

          {/* TAB 2: CREATE ACCOUNT */}
          {tab === 'signup' && (
            <div className="mt-5">
              {signupSubmitted ? (
                <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-4 w-4 text-[#1B6B46]" />
                    <span>Workspace Profile Prepared</span>
                  </div>
                  <p className="leading-relaxed">
                    Profile created for <strong>{signupName}</strong> ({signupEmail}) ·{' '}
                    {signupDepartment}, {signupDistrict}. Enter the portal immediately.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAudienceMode('officer');
                      onEnterPortal(`Registered ${signupName} (${signupDistrict})`);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B46] py-2.5 text-sm font-bold text-white hover:bg-[#145338]"
                  >
                    <span>Enter Main Portal</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSignupSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#142A2E] dark:text-slate-300">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      placeholder="e.g., Dr. Kavita Sharma"
                      className="w-full rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2 text-sm text-[#142A2E] focus:border-[#D9823B] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#142A2E] dark:text-slate-300">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="name@mp.gov.in"
                      className="w-full rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2 text-sm text-[#142A2E] focus:border-[#D9823B] focus:outline-none dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#142A2E] dark:text-slate-300">
                        Department
                      </label>
                      <select
                        value={signupDepartment}
                        onChange={(e) => setSignupDepartment(e.target.value)}
                        className="w-full rounded-xl border border-[#DDD7C8] bg-white px-2.5 py-2 text-xs text-[#142A2E] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                      >
                        <option>Public Health Engineering (PHE)</option>
                        <option>Energy / DISCOM</option>
                        <option>Urban Administration &amp; Housing</option>
                        <option>Revenue Department</option>
                        <option>Food &amp; Civil Supplies</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#142A2E] dark:text-slate-300">
                        District
                      </label>
                      <select
                        value={signupDistrict}
                        onChange={(e) => setSignupDistrict(e.target.value)}
                        className="w-full rounded-xl border border-[#DDD7C8] bg-white px-2.5 py-2 text-xs text-[#142A2E] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-white"
                      >
                        <option>Bhopal</option>
                        <option>Sehore</option>
                        <option>Raisen</option>
                        <option>Vidisha</option>
                        <option>Narmadapuram</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={signupBusy}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B46] py-2.5 text-sm font-bold text-white hover:bg-[#145338] disabled:opacity-60"
                  >
                    {signupBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    <span>Create Account &amp; Enter</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB 3: QUICK DEMO */}
          {tab === 'demo' && (
            <div className="mt-5 space-y-3">
              <div className="space-y-2">
                {availableRoles.slice(0, 4).map((role) => {
                  const isSelected = activeRoleCode === role.code;
                  return (
                    <button
                      key={role.code}
                      type="button"
                      onClick={() => onChangeRoleCode(role.code)}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-[#1B6B46] bg-emerald-50/70 dark:border-emerald-400 dark:bg-emerald-950/35'
                          : 'border-[#E5E0D5] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:hover:bg-[#0D2126]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-[#0F353A] dark:text-white">
                          {role.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#5A6E72] dark:text-slate-400">
                          {role.desc}
                        </div>
                      </div>
                      <span
                        className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${
                          isSelected
                            ? 'border-[#1B6B46] bg-[#1B6B46]'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleEnterCitizenEasy}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D9823B]/50 bg-[#FDF7EE] py-2.5 text-xs font-bold text-[#9A4D12] hover:bg-[#F9EBD6]"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{t.enterCitizenEasy}</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnterOfficerDemo}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1B6B46] py-2.5 text-xs font-bold text-white hover:bg-[#145338]"
                >
                  <span>{t.enterOfficerPortal}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Warm Cream Privacy Callout (Mimicking Reference Screenshot) */}
          <div className="civic-callout-warm mt-6 rounded-xl p-3.5">
            <div className="text-xs font-bold text-[#0F353A] dark:text-teal-100">
              {t.privacyHeading}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#4F5D5A] dark:text-slate-300">
              {t.privacyBody}
            </p>
          </div>
        </motion.div>
      </section>
    </div>
  );
};
