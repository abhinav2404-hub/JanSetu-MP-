import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import type {
  AiModelRecord,
  AlertLifecycleStatus,
  AnalyticsContract,
  DataEnvironmentMode,
  EnvironmentStatePayload,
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
  PriorityLevel,
  ReviewDecision,
  RoleCode,
  RoleDefinition,
  TaxonomyCategoryRecord,
  ViewId,
} from './types/grievance';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { GrievanceIntelligenceView } from './components/GrievanceIntelligenceView';
import { AnalyticsView } from './components/AnalyticsView';
import { ClustersView } from './components/ClustersView';
import { PredictionsView } from './components/PredictionsView';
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
import {
  EnvironmentControlModal,
  JudgeGuidedDemoModal,
} from './components/GuidedDemoModal';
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
  themeMode,
  onChangeThemeMode,
}: {
  activeRoleCode: RoleCode;
  onChangeRoleCode: (role: RoleCode) => void;
  mapsReady: boolean;
  themeMode: 'light' | 'dark' | 'system';
  onChangeThemeMode: (mode: 'light' | 'dark' | 'system') => void;
}) {
  const { user, authError, signInWithGoogle, getFreshIdToken } = useFirebaseAuth();

  const [pilotState, setPilotState] = useState<PilotStatePayload | null>(null);
  const [environmentState, setEnvironmentState] =
    useState<EnvironmentStatePayload | null>(null);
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
  const [guidedDemoOpen, setGuidedDemoOpen] = useState<boolean>(false);
  const [envModalOpen, setEnvModalOpen] = useState<boolean>(false);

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
        envRes,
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
        fetch('/api/v1/environment'),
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
        envData,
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
        envRes.ok ? envRes.json() : null,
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
      if (envData) setEnvironmentState(envData);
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
      let token = await getFreshIdToken();
      if (!token) {
        const signedUser = user ?? (await signInWithGoogle());
        if (signedUser) {
          token = await getFreshIdToken();
        }
      }
      if (!token) {
        const msg =
          authError ||
          'Officer Google sign-in is required to persist changes. Please allow sign-in popups and retry.';
        setAccessDeniedMsg(msg);
        throw new Error(msg);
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
    [activeRoleCode, activeRoleLabel, authError, getFreshIdToken, signInWithGoogle, user]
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

  const handleOverrideClassification = async (
    clusterId: string,
    payload: {
      department: string;
      taxonomyCategory: string;
      rootCauseHypothesis: string;
      reason: string;
    }
  ) => {
    const data = await authorizedPost(`/api/clusters/${clusterId}/override`, payload);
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

  const handleCreateIntervention = async (payload: {
    clusterId: string;
    department: string;
    district: string;
    responsibleOfficer: string;
    priority: PriorityLevel;
    title: string;
    proposedAction: string;
    verificationRequirements: string;
    expectedOutcome: string;
  }) => {
    const data = await authorizedPost('/api/v1/interventions', payload);
    setInterventions(data.interventions);
    await refreshAnalyticsAndAudit();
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
    const [suiteRes, pilotRes, envRes] = await Promise.all([
      fetch('/api/v1/analytics/suite'),
      fetch('/api/pilot/state'),
      fetch('/api/v1/environment'),
    ]);
    if (suiteRes.ok) setSuiteContracts(await suiteRes.json());
    if (pilotRes.ok) setPilotState(await pilotRes.json());
    if (envRes.ok) setEnvironmentState(await envRes.json());
  };

  const handleSwitchEnvironment = async (
    mode: DataEnvironmentMode,
    batchId?: string
  ) => {
    const data = await authorizedPost('/api/v1/environment', {
      mode,
      activeBatchId: batchId,
    });
    const nextEnv = data.environment ?? (data.mode ? data : null);
    if (nextEnv) setEnvironmentState(nextEnv);
    if (data.state) setPilotState(data.state);
    await refreshAnalyticsAndAudit();
  };

  const handleResetDemo = async () => {
    try {
      const data = await authorizedPost('/api/v1/demo/reset', {});
      setAccessDeniedMsg(null);
      if (data.environment) setEnvironmentState(data.environment);
      await fetchAllWorkspaceData();
    } catch (err) {
      setAccessDeniedMsg(
        err instanceof Error ? err.message : 'Sign in required to reset demo state.'
      );
    }
  };

  const pendingClusterCount =
    pilotState?.clusters.filter((c) => c.reviewDecision === 'pending').length ?? 0;
  const openAlertsCount = alerts.filter((a) => !a.status.startsWith('closed')).length;
  const departments = Array.from(
    new Set((pilotState?.departmentSignals ?? []).map((d) => d.department))
  );
  const districtNames = (pilotState?.districts ?? []).map((d) => d.name);

  const openAlerts = alerts.filter((a) => !a.status.startsWith('closed'));

  if (!hasEnteredPortal) {
    return (
      <div className="min-h-screen w-full">
        <LoginGateView
          roles={roles}
          activeRoleCode={activeRoleCode}
          onChangeRoleCode={onChangeRoleCode}
          onEnterPortal={(note) => {
            if (note) setPreviewLabel(note);
            setHasEnteredPortal(true);
          }}
          themeMode={themeMode}
          onChangeThemeMode={onChangeThemeMode}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F3] text-[#0F172A] dark:bg-[#091322] dark:text-slate-100">
      {/* WCAG 2.2 AA: Accessible skip-to-content bypass link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-[#0B2545] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-xl focus:ring-2 focus:ring-[#D97706] focus:outline-none"
      >
        Skip to main content
      </a>
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 md:text-sm">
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

      {(accessDeniedMsg || authError) && (
        <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-red-300 bg-red-50 px-4 py-2.5 text-xs text-[#B91C1C] dark:bg-red-950/80 dark:text-rose-200">
          <span className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {accessDeniedMsg || authError}
          </span>
          {accessDeniedMsg && (
            <button
              type="button"
              onClick={() => setAccessDeniedMsg(null)}
              className="rounded border border-red-300 px-2 py-0.5 text-[11px] font-bold"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      <TopBar
        activeView={activeView}
        openAlerts={openAlerts}
        previewLabel={previewLabel}
        environmentState={environmentState}
        onSelectView={setActiveView}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onReturnToGate={() => setHasEnteredPortal(false)}
        onOpenGuidedDemo={() => setGuidedDemoOpen(true)}
        onOpenEnvironmentModal={() => setEnvModalOpen(true)}
        onResetDemo={handleResetDemo}
        themeMode={themeMode}
        onChangeThemeMode={onChangeThemeMode}
      />

      <JudgeGuidedDemoModal
        open={guidedDemoOpen}
        onClose={() => setGuidedDemoOpen(false)}
        onNavigate={(view, clusterId) => {
          if (clusterId) setSelectedClusterId(clusterId);
          setActiveView(view);
        }}
      />

      <EnvironmentControlModal
        open={envModalOpen}
        environmentState={environmentState}
        onClose={() => setEnvModalOpen(false)}
        onSwitchMode={handleSwitchEnvironment}
        onResetDemo={handleResetDemo}
        onOpenDataLab={() => setActiveView('intake')}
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
          <main
            id="main-content"
            tabIndex={-1}
            aria-label="JanSetu MP Dashboard Workspace"
            className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-8 focus:outline-none"
          >
            {loading && !pilotState ? (
              <div className="civic-card flex flex-col items-center justify-center rounded-xl py-20">
                <Loader2 className="h-6 w-6 animate-spin text-[#0B2545] dark:text-amber-300" />
                <p className="mt-3 text-sm font-semibold text-[#0B2545] dark:text-slate-200">
                  Loading JanSetu MP preventive governance intelligence...
                </p>
              </div>
            ) : loadError && !pilotState ? (
              <div className="rounded-xl border border-red-300 bg-white p-8 text-center dark:bg-[#0F1D32]">
                <p className="text-sm font-semibold text-[#B91C1C]">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void fetchAllWorkspaceData()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0B2545] hover:bg-[#FAF8F3]"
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
                    dataMode={environmentState?.mode ?? pilotState.dataMode}
                    activeDatasetLabel={
                      environmentState?.activeDataset?.sourceName ??
                      pilotState.activeDatasetLabel
                    }
                    onNavigateView={setActiveView}
                    onInspectCluster={handleInspectCluster}
                  />
                )}

                {activeView === 'grievances' && (
                  <GrievanceIntelligenceView
                    districts={districtNames}
                    departments={departments}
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
                    onOverrideClassification={handleOverrideClassification}
                    onCreateInterventionFromCluster={handleCreateIntervention}
                  />
                )}

                {activeView === 'predictions' && (
                  <PredictionsView
                    districts={districtNames}
                    departments={departments}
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
                    dataMode={environmentState?.mode ?? pilotState.dataMode}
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
                    clusters={pilotState.clusters}
                    districts={districtNames}
                    departments={departments}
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
                          progressNote: params.progressNote,
                          supervisorReviewedBy: params.supervisorReviewedBy,
                          supportingDocument: params.supportingDocument,
                        }
                      );
                      setInterventions(data.interventions);
                      await refreshAnalyticsAndAudit();
                    }}
                    onCreateIntervention={handleCreateIntervention}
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
    </div>
  );
}

export default function App() {
  const [activeRoleCode, setActiveRoleCode] = useState<RoleCode>('platform_super_admin');
  const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('jansetu_theme_mode') as 'light' | 'dark' | 'system') || 'system';
  });

  useEffect(() => {
    localStorage.setItem('jansetu_theme_mode', themeMode);
    const isDark =
      themeMode === 'dark'
        ? true
        : themeMode === 'light'
          ? false
          : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', isDark);
  }, [themeMode]);

  useEffect(() => {
    if (themeMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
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
