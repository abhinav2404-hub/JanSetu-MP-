import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type {
  AiModelRecord,
  AlertLifecycleStatus,
  AnalyticsContract,
  ExportJobRecord,
  GovernanceAlertRecord,
  IngestionBatchRecord,
  InterventionLifecycleStatus,
  InterventionMilestone,
  InterventionStatus,
  NlpAnalysisResult,
  OfficerAccountRecord,
  PermissionCode,
  PilotStatePayload,
  PreventiveInterventionRecord,
  ReviewDecision,
  RoleCode,
  RoleDefinition,
  TaxonomyCategoryRecord,
  ViewId,
} from './types/grievance';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { AnalyticsView } from './components/AnalyticsView';
import { ClustersView } from './components/ClustersView';
import { GeospatialView } from './components/GeospatialView';
import { ThreeSceneView } from './components/ThreeSceneView';
import { AlertsView, InterventionsView, OutcomesView } from './components/OperationsViews';
import { IntakeView } from './components/IntakeView';
import { ModelAndFeedbackView } from './components/ModelAndFeedbackView';
import { AssistantView } from './components/AssistantView';
import { AdminView, ReportsView } from './components/ReportsAndAdminViews';
import { AuthPortalView } from './components/AuthPortalViews';
import { GovernanceView } from './components/GovernanceView';
import { LoginGateView } from './components/LoginGateView';
import { LanguageProvider } from './components/LanguageProvider';
import { FirebaseProvider, useFirebaseAuth } from './components/FirebaseProvider';
import { ErrorBoundary } from './components/ErrorBoundary';

interface SuiteSummaryContracts {
  clusterOverview?: AnalyticsContract<
    Array<{
      id: string;
      clusterCode: string;
      title: string;
      department: string;
      district: string;
      volume: number;
      growthRatePct: number;
      recurrenceRatePct: number;
      affectedDistrictCount: number;
      firstDetected: string;
      lastDetected: string;
      confidenceScore: number;
      reviewStatus: string;
    }>
  >;
  alertMatrix?: AnalyticsContract<
    Array<{
      id: string;
      alertCode: string;
      title: string;
      potentialImpact: string;
      impactScore: number;
      confidenceScore: number;
      volume: number;
      status: string;
      assignedOfficer: string;
    }>
  >;
  interventionFunnel?: AnalyticsContract<Array<{ stage: string; count: number }>>;
  outcomes?: AnalyticsContract<
    Array<{
      interventionCode: string;
      title: string;
      department: string;
      approvalStatus: string;
      baselineRepeatPct: number;
      postRepeatPct: number;
      baselineReopenPct: number;
      postReopenPct: number;
      baselineResolutionDays: number;
      postResolutionDays: number;
    }>
  >;
  dataQuality?: AnalyticsContract<
    Array<{ metric: string; scorePct: number; targetPct: number }>
  >;
  feedback?: AnalyticsContract<{
    summary: Array<{ decision: string; count: number }>;
    reasons: Array<{ reason: string; count: number }>;
  }>;
}

function PilotWorkspace({
  activeRoleCode,
  onChangeRoleCode,
  mapsReady,
  darkMode,
  themeMode,
  onChangeThemeMode,
}: {
  activeRoleCode: RoleCode;
  onChangeRoleCode: (role: RoleCode) => void;
  mapsReady: boolean;
  darkMode: boolean;
  themeMode: 'light' | 'dark' | 'system';
  onChangeThemeMode: (mode: 'light' | 'dark' | 'system') => void;
}) {
  const { user, signInWithGoogle, getFreshIdToken } = useFirebaseAuth();

  const [pilotState, setPilotState] = useState<PilotStatePayload | null>(null);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [alerts, setAlerts] = useState<GovernanceAlertRecord[]>([]);
  const [interventions, setInterventions] = useState<PreventiveInterventionRecord[]>([]);
  const [batches, setBatches] = useState<IngestionBatchRecord[]>([]);
  const [models, setModels] = useState<AiModelRecord[]>([]);
  const [exportsList, setExportsList] = useState<ExportJobRecord[]>([]);
  const [officerAccounts, setOfficerAccounts] = useState<OfficerAccountRecord[]>([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyCategoryRecord[]>([]);
  const [settings, setSettings] = useState<
    Array<{ key: string; value: Record<string, unknown>; updatedBy: string }>
  >([]);
  const [suiteContracts, setSuiteContracts] = useState<SuiteSummaryContracts>({});
  const [backendPermissions, setBackendPermissions] = useState<PermissionCode[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [selectedClusterId, setSelectedClusterId] = useState<string>('rc-phe-01');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hasEnteredPortal, setHasEnteredPortal] = useState<boolean>(false);
  const [previewLabel, setPreviewLabel] = useState<string | null>(null);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const activeRoleLabel =
    roles.find((r) => r.code === activeRoleCode)?.name ?? activeRoleCode;

  const fetchAllWorkspaceData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [
        pilotRes,
        suiteRes,
        rolesRes,
        alertsRes,
        intRes,
        batchesRes,
        modelsRes,
        reportsRes,
        usersRes,
        taxRes,
        settingsRes,
      ] = await Promise.all([
        fetch('/api/pilot/state'),
        fetch('/api/v1/analytics/suite'),
        fetch('/api/v1/roles'),
        fetch('/api/v1/alerts'),
        fetch('/api/v1/interventions'),
        fetch('/api/v1/ingestion/batches'),
        fetch('/api/v1/models'),
        fetch('/api/v1/reports'),
        fetch('/api/v1/users'),
        fetch('/api/v1/taxonomy'),
        fetch('/api/v1/settings'),
      ]);

      if (!pilotRes.ok) {
        throw new Error('Unable to load JanSetu MP workspace state.');
      }

      const [
        pilotData,
        suiteData,
        rolesData,
        alertsData,
        intData,
        batchesData,
        modelsData,
        reportsData,
        usersData,
        taxData,
        settingsData,
      ] = await Promise.all([
        pilotRes.json(),
        suiteRes.ok ? suiteRes.json() : {},
        rolesRes.ok ? rolesRes.json() : { roles: [] },
        alertsRes.ok ? alertsRes.json() : { alerts: [] },
        intRes.ok ? intRes.json() : { interventions: [] },
        batchesRes.ok ? batchesRes.json() : { batches: [] },
        modelsRes.ok ? modelsRes.json() : { models: [] },
        reportsRes.ok ? reportsRes.json() : { exports: [] },
        usersRes.ok ? usersRes.json() : { users: [] },
        taxRes.ok ? taxRes.json() : { taxonomy: [] },
        settingsRes.ok ? settingsRes.json() : { settings: [] },
      ]);

      setPilotState(pilotData);
      setSuiteContracts(suiteData);
      setRoles(rolesData.roles ?? []);
      setAlerts(alertsData.alerts ?? []);
      setInterventions(intData.interventions ?? []);
      setBatches(batchesData.batches ?? []);
      setModels(modelsData.models ?? []);
      setExportsList(reportsData.exports ?? []);
      setOfficerAccounts(usersData.users ?? []);
      setTaxonomy(taxData.taxonomy ?? []);
      setSettings(settingsData.settings ?? []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to connect to JanSetu MP server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllWorkspaceData();
  }, [fetchAllWorkspaceData]);

  const refreshAuthMe = useCallback(async () => {
    try {
      const token = await getFreshIdToken();
      const res = await fetch('/api/v1/auth/me', {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'x-officer-role': activeRoleCode,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setBackendPermissions(data.permissions ?? []);
      }
    } catch {
      // ignore initial auth poll failure
    }
  }, [activeRoleCode, getFreshIdToken]);

  useEffect(() => {
    void refreshAuthMe();
  }, [refreshAuthMe, user]);

  const authorizedPost = useCallback(
    async (url: string, body: Record<string, unknown>) => {
      if (!user) {
        await signInWithGoogle();
      }
      const token = await getFreshIdToken();
      if (!token) {
        throw new Error('Officer sign-in is required to save changes.');
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-officer-role': activeRoleCode,
        },
        body: JSON.stringify({ ...body, actorRole: activeRoleLabel }),
      });
      const data = await res.json();
      if (res.status === 403) {
        const msg = data.error || 'Access denied by RBAC policy.';
        setAccessDeniedMsg(msg);
        throw new Error(msg);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Request failed.');
      }
      return data;
    },
    [activeRoleCode, activeRoleLabel, getFreshIdToken, signInWithGoogle, user]
  );

  const handleInspectCluster = (clusterId: string) => {
    setSelectedClusterId(clusterId);
    setActiveView('clusters');
  };

  const handleSubmitReview = async (
    clusterId: string,
    decision: ReviewDecision,
    officerFeedbackNote: string
  ) => {
    const data = await authorizedPost(`/api/clusters/${clusterId}/review`, {
      decision,
      officerFeedbackNote,
    });
    setPilotState(data);
  };

  const handleUpdateInterventionStatus = async (
    clusterId: string,
    status: InterventionStatus,
    notes: string
  ) => {
    const data = await authorizedPost(`/api/interventions/${clusterId}/status`, {
      status,
      notes,
    });
    setPilotState(data);
  };

  const handleGenerateBrief = async (
    clusterId: string,
    officerFeedbackNote: string
  ) => {
    const data = await authorizedPost(`/api/clusters/${clusterId}/brief`, {
      officerFeedbackNote,
    });
    setPilotState(data.state);
  };

  const handleCommitGrievance = async (
    analysis: NlpAnalysisResult,
    district: string,
    block: string
  ) => {
    const data = await authorizedPost('/api/pilot/commit-grievance', {
      analysis,
      district,
      block,
    });
    setPilotState(data);
  };

  const refreshAnalyticsAndAudit = async () => {
    const [suiteRes, pilotRes] = await Promise.all([
      fetch('/api/v1/analytics/suite'),
      fetch('/api/pilot/state'),
    ]);
    if (suiteRes.ok) setSuiteContracts(await suiteRes.json());
    if (pilotRes.ok) setPilotState(await pilotRes.json());
  };

  const pendingClusterCount =
    pilotState?.clusters.filter((c) => c.reviewDecision === 'pending').length ?? 0;
  const openAlertsCount = alerts.filter((a) => !a.status.startsWith('closed')).length;
  const departments = Array.from(
    new Set((pilotState?.departmentSignals ?? []).map((d) => d.department))
  );

  const openAlerts = alerts.filter((a) => !a.status.startsWith('closed'));

  if (!hasEnteredPortal) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key="login-gate-view"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="min-h-screen w-full"
        >
          <LoginGateView
            roles={roles}
            activeRoleCode={activeRoleCode}
            onChangeRoleCode={onChangeRoleCode}
            onEnterPortal={(note) => {
              if (note) setPreviewLabel(note);
              setHasEnteredPortal(true);
            }}
            darkMode={darkMode}
            themeMode={themeMode}
            onChangeThemeMode={onChangeThemeMode}
          />
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <motion.div
      key="main-dashboard-container"
      initial={{ opacity: 0, scale: 0.995 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="flex min-h-screen flex-col bg-[#F7F5EE] text-[#142A2E] dark:bg-[#081518] dark:text-slate-100"
    >
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {accessDeniedMsg && (
        <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-[#B54747]/40 bg-red-50 px-4 py-2.5 text-xs text-[#B54747] dark:bg-red-950/80 dark:text-rose-200">
          <span className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {accessDeniedMsg}
          </span>
          <button
            type="button"
            onClick={() => setAccessDeniedMsg(null)}
            className="rounded border border-[#B54747]/30 px-2 py-0.5 text-[11px] font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Full-Width Top Navigation Bar matching Screenshot */}
      <TopBar
        activeView={activeView}
        openAlerts={openAlerts}
        previewLabel={previewLabel}
        onSelectView={setActiveView}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onReturnToGate={() => setHasEnteredPortal(false)}
        darkMode={darkMode}
        themeMode={themeMode}
        onChangeThemeMode={onChangeThemeMode}
      />

      <div className="flex min-w-0 flex-1">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          activeRoleCode={activeRoleCode}
          roles={roles}
          onChangeRoleCode={onChangeRoleCode}
          pendingClusterCount={pendingClusterCount}
          openAlertsCount={openAlertsCount}
          isOpenMobile={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-8">
            {loading && !pilotState ? (
              <div className="civic-card flex flex-col items-center justify-center rounded-2xl py-20">
                <Loader2 className="h-6 w-6 animate-spin text-[#176B87]" />
                <p className="mt-3 text-sm font-medium text-[#153653] dark:text-slate-200">
                  Loading JanSetu MP preventive governance intelligence...
                </p>
              </div>
            ) : loadError && !pilotState ? (
              <div className="rounded-lg border border-[#B54747]/40 bg-white p-8 text-center dark:bg-[#121D2D]">
                <p className="text-sm font-semibold text-[#B54747]">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void fetchAllWorkspaceData()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-[#263746] hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : pilotState ? (
              <>
                {activeView === 'overview' && (
                  <OverviewView
                    metrics={pilotState.metrics}
                    districts={pilotState.districts}
                    clusters={pilotState.clusters}
                    departmentSignals={pilotState.departmentSignals}
                    alerts={alerts}
                    interventions={interventions}
                    auditLog={pilotState.auditLog}
                    onNavigateView={setActiveView}
                    onInspectCluster={handleInspectCluster}
                  />
                )}

                {activeView === 'analytics' && (
                  <AnalyticsView
                    districts={pilotState.districts}
                    departments={departments}
                    clusters={pilotState.clusters}
                    onOpen3DGraphs={() => setActiveView('three3d')}
                    onInspectCluster={handleInspectCluster}
                  />
                )}

                {activeView === 'clusters' && (
                  <ClustersView
                    clusters={pilotState.clusters}
                    selectedClusterId={selectedClusterId}
                    onSelectCluster={setSelectedClusterId}
                    actorRole={activeRoleLabel}
                    clusterOverviewContract={suiteContracts.clusterOverview}
                    onSubmitReview={handleSubmitReview}
                    onUpdateInterventionStatus={handleUpdateInterventionStatus}
                    onGenerateBrief={handleGenerateBrief}
                  />
                )}

                {activeView === 'geospatial' && (
                  <GeospatialView
                    districts={pilotState.districts}
                    clusters={pilotState.clusters}
                    mapsReady={mapsReady}
                    onInspectCluster={handleInspectCluster}
                  />
                )}

                {activeView === 'three3d' && (
                  <ThreeSceneView
                    districts={pilotState.districts}
                    clusters={pilotState.clusters}
                    departmentSignals={pilotState.departmentSignals}
                    onInspectCluster={handleInspectCluster}
                  />
                )}

                {activeView === 'alerts' && (
                  <AlertsView
                    alerts={alerts}
                    matrixContract={suiteContracts.alertMatrix}
                    onInspectCluster={handleInspectCluster}
                    onTransitionAlert={async (params) => {
                      const data = await authorizedPost(
                        `/api/v1/alerts/${params.id}/transition`,
                        {
                          status: params.status as AlertLifecycleStatus,
                          assignedOfficer: params.assignedOfficer,
                          comment: params.comment,
                        }
                      );
                      setAlerts(data.alerts);
                      await refreshAnalyticsAndAudit();
                    }}
                  />
                )}

                {activeView === 'interventions' && (
                  <InterventionsView
                    interventions={interventions}
                    funnelContract={suiteContracts.interventionFunnel}
                    onTransitionIntervention={async (params) => {
                      const data = await authorizedPost(
                        `/api/v1/interventions/${params.id}/transition`,
                        {
                          approvalStatus: params.approvalStatus as
                            | InterventionLifecycleStatus
                            | undefined,
                          milestones: params.milestones as
                            | InterventionMilestone[]
                            | undefined,
                          actualOutcome: params.actualOutcome,
                        }
                      );
                      setInterventions(data.interventions);
                      await refreshAnalyticsAndAudit();
                    }}
                  />
                )}

                {activeView === 'outcomes' && (
                  <OutcomesView
                    interventions={interventions}
                    outcomesContract={suiteContracts.outcomes}
                    onOpenReports={() => setActiveView('reports')}
                  />
                )}

                {activeView === 'intake' && (
                  <IntakeView
                    districts={pilotState.districts}
                    actorRole={activeRoleLabel}
                    batches={batches}
                    dataQualityContract={suiteContracts.dataQuality}
                    onUploadBatch={async (payload) => {
                      const data = await authorizedPost('/api/v1/ingestion/batches', payload);
                      setBatches(data.batches);
                      await refreshAnalyticsAndAudit();
                    }}
                    onApproveBatch={async (id, decision) => {
                      const data = await authorizedPost(
                        `/api/v1/ingestion/batches/${id}/approve`,
                        { decision }
                      );
                      setBatches(data.batches);
                      await refreshAnalyticsAndAudit();
                    }}
                    onCommitGrievance={handleCommitGrievance}
                  />
                )}

                {activeView === 'models' && (
                  <ModelAndFeedbackView
                    models={models}
                    feedbackContract={suiteContracts.feedback}
                    onUpdateModel={async (params) => {
                      const data = await authorizedPost(
                        `/api/v1/models/${params.id}/status`,
                        params
                      );
                      setModels(data.models);
                      await refreshAnalyticsAndAudit();
                    }}
                    onExploreClusters={() => setActiveView('clusters')}
                  />
                )}

                {activeView === 'assistant' && <AssistantView />}

                {activeView === 'reports' && (
                  <ReportsView
                    exportsList={exportsList}
                    pilotState={pilotState}
                    onGenerateExport={async (params) => {
                      const data = await authorizedPost('/api/v1/reports/generate', params);
                      setExportsList(data.exports);
                      await refreshAnalyticsAndAudit();
                    }}
                  />
                )}

                {activeView === 'governance' && (
                  <GovernanceView auditLog={pilotState.auditLog} />
                )}

                {activeView === 'admin' && (
                  <AdminView
                    users={officerAccounts}
                    roles={roles}
                    taxonomy={taxonomy}
                    districts={pilotState.districts}
                    settings={settings}
                    onInviteUser={async (payload) => {
                      const data = await authorizedPost('/api/v1/users/invite', payload);
                      setOfficerAccounts(data.users);
                      await refreshAnalyticsAndAudit();
                    }}
                    onUpdateUserStatus={async (id, status) => {
                      const data = await authorizedPost(`/api/v1/users/${id}/status`, {
                        status,
                      });
                      setOfficerAccounts(data.users);
                      await refreshAnalyticsAndAudit();
                    }}
                    onUpdateRolePermissions={async (code, permissions) => {
                      const data = await authorizedPost(
                        `/api/v1/roles/${code}/permissions`,
                        { permissions }
                      );
                      setRoles(data.roles);
                      await refreshAuthMe();
                      await refreshAnalyticsAndAudit();
                    }}
                    onCreateTaxonomy={async (payload) => {
                      const data = await authorizedPost('/api/v1/taxonomy', payload);
                      setTaxonomy(data.taxonomy);
                      await refreshAnalyticsAndAudit();
                    }}
                    onUpdateSetting={async (key, value) => {
                      const data = await authorizedPost(`/api/v1/settings/${key}`, {
                        value,
                      });
                      setSettings(data.settings);
                      await refreshAnalyticsAndAudit();
                    }}
                  />
                )}

                {activeView === 'auth-portal' && (
                  <AuthPortalView
                    activeRoleCode={activeRoleCode}
                    roles={roles}
                    officerAccounts={officerAccounts}
                    backendPermissions={backendPermissions}
                    lastAccessDeniedMsg={accessDeniedMsg}
                    onClearAccessDenied={() => setAccessDeniedMsg(null)}
                    onLogoutAllDevices={async () => {
                      await authorizedPost('/api/v1/auth/logout-all', {});
                    }}
                  />
                )}
              </>
            ) : null}
          </main>
        </div>
      </div>
    </motion.div>
  );
}

export default function App() {
  const [activeRoleCode, setActiveRoleCode] = useState<RoleCode>('platform_super_admin');
  const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('jansetu_theme_mode') as 'light' | 'dark' | 'system') || 'system';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    localStorage.setItem('jansetu_theme_mode', themeMode);
    const computeDark = () => {
      if (themeMode === 'dark') return true;
      if (themeMode === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    };
    const isDark = computeDark();
    setDarkMode(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, [themeMode]);

  useEffect(() => {
    if (themeMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setDarkMode(e.matches);
      document.documentElement.classList.toggle('dark', e.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themeMode]);

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );

  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/maps/client-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mapsApiKey?: string } | null) => {
        if (data?.mapsApiKey) {
          setMapsApiKey(data.mapsApiKey);
        }
      })
      .catch(() => {
        // fallback cleanly to SVG choropleth if key not configured
      });
  }, [mapsApiKey]);

  const workspace = (
    <ErrorBoundary>
      <LanguageProvider>
        <FirebaseProvider actorRole={activeRoleCode}>
          <PilotWorkspace
            activeRoleCode={activeRoleCode}
            onChangeRoleCode={setActiveRoleCode}
            mapsReady={Boolean(mapsApiKey)}
            darkMode={darkMode}
            themeMode={themeMode}
            onChangeThemeMode={setThemeMode}
          />
        </FirebaseProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );

  if (!mapsApiKey) {
    return workspace;
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      libraries={['marker']}
      language="en"
      region="IN"
    >
      {workspace}
    </APIProvider>
  );
}
