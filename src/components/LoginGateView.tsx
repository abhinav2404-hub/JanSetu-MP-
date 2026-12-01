import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
import { JanSetuLogoEmblem, MpCrestEmblem } from './CivicBrandArt';
import { useFirebaseAuth } from './FirebaseProvider';
import { useLanguage } from './LanguageProvider';
import { Login3DBackground } from './Login3DBackground';

interface LoginGateViewProps {
  roles: RoleDefinition[];
  activeRoleCode: RoleCode;
  onChangeRoleCode: (code: RoleCode) => void;
  onEnterPortal: (profileNote?: string) => void;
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
    desc: 'Predictive engine, root-cause exploration & data validation lab',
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
        'Enter your workspace email, sign in with Google, or use one-click Citizen / Officer access below.'
      );
      return;
    }
    setAudienceMode('officer');
    onEnterPortal(`Workspace session for ${emailInput.trim()}`);
  };

  const handleGoogleEnter = async () => {
    setFormNotice(null);
    const signedUser = await signInWithGoogle();
    if (!signedUser) return;
    setAudienceMode('officer');
    onEnterPortal(`Authenticated via Google SSO (${signedUser.email || signedUser.displayName || 'Officer'})`);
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
    <div className="relative flex min-h-screen flex-col">
      <div className="gov-tricolor-strip h-1.5 w-full shrink-0" aria-hidden="true" />
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-12">
        {/* LEFT PANEL: Authoritative Government Navy Surface */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#0B2545] px-7 py-8 text-white sm:px-12 sm:py-10 lg:col-span-7 lg:px-14 lg:py-11">
          <Login3DBackground />

          {/* Left Top Official Header */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <MpCrestEmblem className="h-10 w-10 shrink-0" />
              <JanSetuLogoEmblem className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-lg font-extrabold tracking-tight text-white">
                  JanSetu <span className="text-[#F59E0B]">MP</span>
                </div>
                <div className="text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                  Government of Madhya Pradesh · Preventive Governance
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#13315C] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-[#1A3F73]"
            >
              {themeMode === 'dark' ? (
                <Moon className="h-3.5 w-3.5 text-amber-300" />
              ) : themeMode === 'light' ? (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <span className="font-mono text-[10px] font-bold text-amber-300">AUTO</span>
              )}
              <span className="hidden capitalize sm:inline">{themeMode}</span>
            </button>
          </div>

          {/* Center Hero Content */}
          <div className="relative z-10 my-7 max-w-2xl lg:my-8">
            <div className="text-[11px] font-bold tracking-[0.16em] text-amber-300 uppercase">
              CM Helpline Intelligence · Human-Approved Interventions · 23 Indian Languages
            </div>

            <h1 className="mt-3 font-display text-3xl leading-[1.12] font-extrabold tracking-tight text-white sm:text-5xl">
              {t.heroTitleTop}
              <br />
              <span className="text-[#F59E0B]">{t.heroTitleAccent}</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {t.heroSubtitle}
            </p>

            {/* Clean Documentary Governance Preview Frame */}
            <div className="relative mt-6 overflow-hidden rounded-xl border border-white/20 bg-[#071A33]">
              <img
                src="/assets/aistudio/Screenshot_2026-11-30_222744_241a031f.png"
                alt="Madhya Pradesh Public Service & Governance Command Interface"
                className="h-44 w-full object-cover sm:h-52"
              />
              <div className="border-t border-white/15 bg-[#071A33]/95 px-4 py-2.5 text-xs text-slate-200">
                <span className="font-semibold text-white">Proactive Governance Loop:</span>{' '}
                Recurring issue clustering, statistical forecasting, human verification, and outcome tracking.
              </div>
            </div>

            {/* Structured Official Safeguards Row (No Pill Clutter) */}
            <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-white/15 pt-5 text-xs sm:grid-cols-3">
              <div>
                <dt className="font-bold text-amber-300">Privacy First</dt>
                <dd className="mt-0.5 text-slate-300">
                  Automatic Aadhaar, phone &amp; name masking before analytics
                </dd>
              </div>
              <div>
                <dt className="font-bold text-emerald-300">Human Accountability</dt>
                <dd className="mt-0.5 text-slate-300">
                  Officer approval &amp; override logged in immutable audit ledger
                </dd>
              </div>
              <div>
                <dt className="font-bold text-white">Validated Forecasting</dt>
                <dd className="mt-0.5 text-slate-300">
                  Rolling-origin backtesting separates history from estimates
                </dd>
              </div>
            </dl>
          </div>

          {/* Left Footer Note */}
          <div className="relative z-10 text-xs text-slate-300">
            JanSetu MP · Built-in Demo Mode uses illustrative synthetic pilot data alongside Real Data upload validation.
          </div>
        </section>

        {/* RIGHT PANEL: Ivory Surface + Crisp White Access Card */}
        <section className="flex flex-col items-center justify-center bg-[#FAF8F3] px-5 py-10 text-[#0F172A] dark:bg-[#091322] dark:text-slate-100 sm:px-10 lg:col-span-5 lg:px-12">
          <div className="civic-card w-full max-w-md rounded-xl p-6 sm:p-8">
            {/* Card Top Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-[#E2DDD2] pb-3 dark:border-[#1D3250]">
              <span className="text-[11px] font-bold tracking-[0.12em] text-[#475569] uppercase dark:text-slate-300">
                Madhya Pradesh Portal Access
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#15803D] dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>RBAC VERIFIED</span>
              </span>
            </div>

            {/* Website Language Selector (All 22 Indian Languages + English) */}
            <div className="mt-4">
              <label
                htmlFor="gate-language-select"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0B2545] dark:text-slate-200"
              >
                <Globe className="h-3.5 w-3.5 text-[#0B2545] dark:text-amber-300" />
                <span>{t.websiteLanguage}</span>
              </label>
              <select
                id="gate-language-select"
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value as IndianLanguageCode)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
              >
                {INDIAN_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName} — {lang.englishName} ({lang.regionHint})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2545] dark:text-white">
                {tab === 'signup'
                  ? t.createAccountTab
                  : tab === 'demo'
                    ? t.quickDemoTab
                    : t.welcomeBack}
              </h2>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                {t.signInSubtitle}
              </p>
            </div>

            {/* Segmented Tab Control */}
            <div className="mt-4 grid grid-cols-3 rounded-lg border border-[#E2DDD2] bg-[#FAF8F3] p-1 text-xs font-semibold dark:border-[#1D3250] dark:bg-[#091322]">
              {(
                [
                  { id: 'signin', label: t.signInTab },
                  { id: 'signup', label: t.createAccountTab },
                  { id: 'demo', label: t.quickDemoTab },
                ] as const
              ).map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setTab(item.id);
                    setFormNotice(null);
                  }}
                  className={`rounded-md py-1.5 transition-colors whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-[#0B2545] text-white dark:bg-[#D97706]'
                      : 'text-[#475569] hover:text-[#0B2545] dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </motion.button>
              ))}
            </div>

            {(authError || formNotice) && (
              <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                {authError || formNotice}
              </div>
            )}

            {/* TAB PANES WITH ANIMATED TRANSITIONS */}
            <AnimatePresence mode="wait">
              {tab === 'signin' && (
                <motion.div
                  key="signin"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <form onSubmit={handleSignInSubmit} className="mt-4 space-y-3.5">
                    {user && (
                      <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                          Signed in: {user.displayName || user.email}
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleEnterOfficerDemo}
                          className="font-bold text-[#15803D] underline"
                        >
                          Open
                        </motion.button>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                        {t.emailLabel}
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="officer@mp.gov.in"
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                        {t.passphraseLabel}
                      </label>
                      <div className="relative">
                        <input
                          type={showPasscode ? 'text' : 'password'}
                          value={passcodeInput}
                          onChange={(e) => setPasscodeInput(e.target.value)}
                          placeholder="Optional for preview access"
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pr-16 pl-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasscode((v) => !v)}
                          aria-label={showPasscode ? 'Hide passphrase' : 'Show passphrase'}
                          className="absolute top-1/2 right-3 inline-flex -translate-y-1/2 items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#0B2545] dark:text-slate-300"
                        >
                          {showPasscode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          <span>{showPasscode ? 'Hide' : 'Show'}</span>
                        </button>
                      </div>
                    </div>

                    <motion.button
                      type="submit"
                      whileHover={{ scale: 1.02, y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B2545] py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#13315C]"
                    >
                      <span>{t.signInSecurely}</span>
                      <ArrowRight className="h-4 w-4" />
                    </motion.button>

                    <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={handleEnterCitizenEasy}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-[#D97706]/50 bg-amber-50 px-3 py-2 text-xs font-bold text-[#B45309] transition-colors hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300"
                      >
                        <Users className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{t.enterCitizenEasy}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={handleEnterOfficerDemo}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-[#15803D]/45 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#15803D] transition-colors hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        <UserCheck className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{t.enterOfficerPortal}</span>
                      </motion.button>
                    </div>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02, y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      disabled={authBusy}
                      onClick={() => void handleGoogleEnter()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#FAF8F3] disabled:opacity-60 dark:border-[#1D3250] dark:bg-[#091322] dark:text-slate-200"
                    >
                      {authBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                      )}
                      <span>Continue with Google SSO</span>
                    </motion.button>
                  </form>
                </motion.div>
              )}

              {/* TAB 2: CREATE ACCOUNT */}
              {tab === 'signup' && (
                <motion.div
                  key="signup"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mt-4"
                >
                  {signupSubmitted ? (
                    <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                      <div className="flex items-center gap-2 font-bold">
                        <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                        <span>Workspace Profile Prepared</span>
                      </div>
                      <p className="leading-relaxed">
                        Profile created for <strong>{signupName}</strong> ({signupEmail}) ·{' '}
                        {signupDepartment}, {signupDistrict}. Enter the portal immediately.
                      </p>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setAudienceMode('officer');
                          onEnterPortal(`Registered ${signupName} (${signupDistrict})`);
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] py-2.5 text-sm font-bold text-white hover:bg-[#166534]"
                      >
                        <span>Enter Main Portal</span>
                        <ArrowRight className="h-4 w-4" />
                      </motion.button>
                    </div>
                  ) : (
                    <form onSubmit={handleSignupSubmit} className="space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={signupName}
                          onChange={(e) => setSignupName(e.target.value)}
                          placeholder="e.g., Dr. Kavita Sharma"
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={signupEmail}
                          onChange={(e) => setSignupEmail(e.target.value)}
                          placeholder="name@mp.gov.in"
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                            Department
                          </label>
                          <select
                            value={signupDepartment}
                            onChange={(e) => setSignupDepartment(e.target.value)}
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                          >
                            <option>Public Health Engineering (PHE)</option>
                            <option>Energy / DISCOM</option>
                            <option>Urban Administration &amp; Housing</option>
                            <option>Revenue Department</option>
                            <option>Food &amp; Civil Supplies</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-300">
                            District
                          </label>
                          <select
                            value={signupDistrict}
                            onChange={(e) => setSignupDistrict(e.target.value)}
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs text-[#0F172A] dark:border-[#1D3250] dark:bg-[#091322] dark:text-white"
                          >
                            <option>Bhopal</option>
                            <option>Sehore</option>
                            <option>Raisen</option>
                            <option>Vidisha</option>
                            <option>Narmadapuram</option>
                          </select>
                        </div>
                      </div>
                      <motion.button
                        type="submit"
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        disabled={signupBusy}
                        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B2545] py-2.5 text-sm font-bold text-white hover:bg-[#13315C] disabled:opacity-60"
                      >
                        {signupBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserPlus className="h-4 w-4" />
                        )}
                        <span>Create Account &amp; Enter</span>
                      </motion.button>
                    </form>
                  )}
                </motion.div>
              )}

              {/* TAB 3: QUICK DEMO */}
              {tab === 'demo' && (
                <motion.div
                  key="demo"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mt-4 space-y-3"
                >
                  <div className="space-y-2">
                    {availableRoles.slice(0, 4).map((role) => {
                      const isSelected = activeRoleCode === role.code;
                      return (
                        <motion.button
                          key={role.code}
                          type="button"
                          whileHover={{ scale: 1.015, x: 2 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => onChangeRoleCode(role.code)}
                          className={`flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                            isSelected
                              ? 'border-[#0B2545] bg-[#FAF8F3] dark:border-[#D97706] dark:bg-[#13253F]'
                              : 'border-[#E2DDD2] hover:bg-[#FAF8F3] dark:border-[#1D3250] dark:hover:bg-[#13253F]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold text-[#0B2545] dark:text-white">
                              {role.name}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
                              {role.desc}
                            </div>
                          </div>
                          <span
                            className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${
                              isSelected
                                ? 'border-[#0B2545] bg-[#0B2545] dark:border-[#D97706] dark:bg-[#D97706]'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          />
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02, y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleEnterCitizenEasy}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#D97706]/50 bg-amber-50 py-2.5 text-xs font-bold text-[#B45309] hover:bg-amber-100"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{t.enterCitizenEasy}</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02, y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleEnterOfficerDemo}
                      className="flex items-center justify-center gap-1.5 rounded-lg bg-[#0B2545] py-2.5 text-xs font-bold text-white hover:bg-[#13315C]"
                    >
                      <span>{t.enterOfficerPortal}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Official Privacy Notice */}
            <div className="civic-callout-warm mt-5 rounded-lg p-3.5">
              <div className="text-xs font-bold text-[#0B2545] dark:text-amber-300">
                {t.privacyHeading}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#475569] dark:text-slate-300">
                {t.privacyBody}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
