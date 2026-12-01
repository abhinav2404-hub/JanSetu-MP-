# JanSetu MP — Security, Privacy & Governance Compliance

JanSetu MP is engineered around **privacy-by-design**, **human-in-the-loop authority**, and **verifiable auditability** for Madhya Pradesh public-administration deployments.

---

## 1. Citizen Privacy & PII Redaction Pipeline

Before any citizen grievance text is sent to Gemini NLP services, committed to storage, or previewed in the Data Quality Lab, `server/piiRedactor.ts` applies deterministic regex and bilingual pattern masking:

| Sensitive Entity | Redaction Token | Scope |
|---|---|---|
| 10-digit & `+91` Indian mobile numbers | `[REDACTED_PHONE]` | Text, Intake, Batch Ingestion |
| 12-digit Aadhaar identifiers | `[REDACTED_AADHAAR]` | Text, Intake, Batch Ingestion |
| 8–9 digit Samagra IDs | `[REDACTED_SAMAGRA_ID]` | Text, Intake, Batch Ingestion |
| Bank IFSC codes | `[REDACTED_IFSC]` | Text, Intake, Batch Ingestion |
| Email addresses | `[REDACTED_EMAIL]` | Text, Intake, Batch Ingestion |
| Hindi/English citizen names | `[REDACTED_NAME]` | Text, Intake, Batch Ingestion |
| House/Plot/Ward street addresses | `[BLOCK_LEVEL_ONLY]` | Collapses spatial granularity to Block/Tehsil |

- **Consented Voice Intake**: `/api/nlp/transcribe` enforces `consentConfirmed === true`, processes audio in-memory, redacts PII from the transcript immediately, and discards raw audio without storage.
- **Spatial k-Anonymity**: District and block maps (`GeospatialView.tsx`) aggregate counts at the Tehsil/Block tier (`k >= 5` threshold) rather than exposing household coordinates.
- **CSV Formula Injection Defense**: All CSV exports (`server.ts`, `server/v1Router.ts`, `AnalyticsCharts.tsx`) neutralize cells beginning with `=`, `+`, `-`, or `@`.

---

## 2. Authentication & Role-Based Access Control (RBAC)

- **Identity Verification**: Protected API routes verify Firebase ID tokens via `requireAuth` (`src/middleware/auth.ts` + `src/lib/firebase-admin.ts`).
- **8 Granular Roles** (`ROLE_SEED` in `src/db/governanceSeeds.ts`):
  1. `platform_super_admin` — Full system & RBAC governance (MFA required)
  2. `state_admin` — State-wide approvals, user administration, dataset governance (MFA required)
  3. `department_admin` — Department intervention approval & AI model review
  4. `district_officer` — District alert triage, cluster overrides, action assignment
  5. `analyst` — Read dashboards, NLP intake analysis, reports
  6. `auditor` — Read-only audit ledger, approvals, and export inspection
  7. `data_steward` — Upload CSV/JSON/Excel batches & approve validated datasets
  8. `viewer` — Strict read-only aggregates (`read_dashboards`, `read_aggregates`)
- **Two-Stage Action Center Authorization**: Creating or progressing an intervention requires `assign_interventions`, while final human approval (`approved`, `rejected`, `evaluated`) explicitly checks `approve_interventions` on the backend.

---

## 3. Immutable-Style Audit Trail & Human Override Accountability

Every sensitive read/write action records an append-only audit entry (`auditLogs` table / ledger) containing UTC timestamp, actor role/UID, `eventType`, target entity ID, summary, and guardrail verification check:
- `HUMAN_OVERRIDE`: Captures officer corrections to AI department, taxonomy, or root-cause classifications.
- `AI_RECOMMENDATION` & `NLP_TAXONOMY_CLUSTER`: Logs advisory model findings separately from human approvals.
- `OFFICER_REVIEW`, `INTERVENTION_STATUS`, `ALERT_LIFECYCLE`: Tracks complete 7-step accountability history.
- `DATA_ACCESS`, `REPORT_EXPORT`, `AUTH_SESSION`: Records environment switches (`DEMO` ↔ `REAL`), exports, and global session revocations.
- `DATA_INGESTION`, `PII_REDACTION`, `CONSENTED_STT`: Documents privacy masking counts and dataset validation outcomes.

---

## 4. Analytical Integrity & Non-Punitive Guardrails

- **No Fabricated Model Accuracy**: Module D (`PredictionsView.tsx` & `server/predictionService.ts`) reports true out-of-sample rolling-origin errors (`MAE`, `RMSE`, `MAPE`, `95% PI Coverage`) alongside explicit disclaimers distinguishing forecasts from observed actuals.
- **Repeat vs. Reopened Separation**: Chronic repeat citizen issues (`repeatRatePct`) are tracked strictly separately from administrative ticket reopenings (`reopenedRatePct`).
- **Non-Punitive Advisory Design**: AI briefs diagnose systemic infrastructure, staffing, or process bottlenecks—never automated staff scoring or disciplinary ranking.
