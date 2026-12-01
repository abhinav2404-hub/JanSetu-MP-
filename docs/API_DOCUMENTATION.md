# JanSetu MP — REST API Documentation

Base URL: `http://localhost:3000` (local/preview)
OpenAPI 3.1 Specification: `GET /api/v1/openapi.json`

All protected mutation endpoints enforce **Firebase Authentication ID token verification** (`Authorization: Bearer <idToken>`) and **Role-Based Access Control (RBAC)** permissions via `server/v1Router.ts` and `src/middleware/auth.ts`.

---

## 1. Environment Separation & Reproducible Demo Reset

### `GET /api/v1/environment`
Returns the active workspace environment (`demo` vs `real`), active validated dataset metadata, and list of available uploaded real-data batches.

### `POST /api/v1/environment` (Auth Required)
Switches between synthetic **DEMO MODE** and **REAL DATA MODE**.
- **Body**: `{ "mode": "demo" | "real", "activeBatchId"?: string, "actorRole"?: string }`
- **Audit Side Effect**: Writes a `DATA_ACCESS` entry (`ENV-DEMO` or `ENV-REAL`) into the audit ledger.

### `POST /api/v1/demo/reset` (Auth Required)
Resets in-memory / Cloud SQL demo clusters, alerts, interventions, and environment state back to the clean reproducible baseline (`mode: "demo"`), while appending a `DEMO-SCENARIO-RESET` record to the audit log.

---

## 2. Core Pilot State & Module B (Grievance Intelligence)

### `GET /api/pilot/state`
Returns aggregated, de-identified pilot state:
- `districts`, `clusters`, `departmentSignals`, `trendAlerts`, `auditLog`, `metrics`
- `dataMode` (`"demo"` | `"real"`), `activeDatasetLabel`

### `GET /api/v1/grievances`
Queries de-identified grievances with lifecycle timelines and near-duplicate chain identifiers.
- **Query Params**:
  - `district`: District name or `"All Districts"`
  - `department`: Department name or `"All Departments"`
  - `status`: `"open"` | `"in_progress"` | `"reopened"` | `"resolved"` | `"closed"`
  - `duplicateOnly`: `"true"` | `"false"`
  - `search`: Free-text substring across ticket ID, block, category, summary, and duplicate group ID
- **Response**:
  ```json
  {
    "grievances": [...],
    "dataMode": "demo",
    "totalBeforeFilter": 24,
    "summary": {
      "totalMatching": 24,
      "duplicateGroupsCount": 4,
      "recurringCount": 9,
      "avgNlpConfidencePct": 89,
      "departmentBreakdown": [{ "department": "Public Health Engineering (PHE)", "count": 6 }],
      "districtBreakdown": [{ "district": "Sehore", "count": 6 }]
    }
  }
  ```

---

## 3. Bilingual NLP Intake, Root Cause Explorer & Human Overrides (Modules C & F)

### `POST /api/nlp/transcribe`
Consented voice grievance speech-to-text via Gemini with immediate server-side PII masking. Requires `consentConfirmed: true`; raw audio is never persisted.

### `POST /api/nlp/analyze`
Runs server-side PII redaction (`redactPii`) before calling Gemini to classify Hindi/Hinglish/English grievances into approved MP taxonomy, detect duplicate likelihood, and hypothesize preventive root causes.

### `POST /api/pilot/commit-grievance` (Auth Required)
Commits an officer-confirmed, de-identified grievance into the cluster ledger.

### `POST /api/clusters/:id/review` (Auth Required)
Persists officer review decision (`accepted` | `refined` | `rejected` | `pending`) and feedback note.

### `POST /api/clusters/:id/override` (Auth Required)
Allows an authorized officer to override AI classification and root-cause hypothesis.
- **Body**: `{ "department": string, "taxonomyCategory": string, "rootCauseHypothesis": string, "reason"?: string, "actorRole"?: string }`
- **Audit Side Effect**: Emits a `HUMAN_OVERRIDE` audit record with original target and rationale.

### `POST /api/clusters/:id/brief` (Auth Required)
Generates and stores a bilingual (English + Hindi) advisory preventive governance memo for the selected cluster.

---

## 4. Predictive Governance Engine & Backtesting (Module D)

### `GET /api/v1/predictions`
Computes statistical weekly grievance forecasts with 95% prediction intervals, z-score anomaly spike alerts, district risk indicators, and 5-fold expanding rolling-origin historical backtesting (`Damped-Trend Holt Exponential Smoothing`).
- **Query Params**: `district`, `department`, `horizonDays` (`14` | `30` | `60`)
- **Integrity Guarantee**: Actual observations (`kind: "actual"`) and probabilistic estimates (`kind: "forecast"`) are strictly separated. Backtest error metrics (`mae`, `rmse`, `mapePct`, `directionalAccuracyPct`, `intervalCoverage95Pct`) are computed directly from out-of-sample folds.

### `GET /api/v1/predictions/backtest-report`
Downloads a formula-safe CSV report containing all rolling-origin backtest folds and historical vs. forecast series intervals.

---

## 5. Standardized Analytics Contracts (Module A)

- `GET /api/v1/analytics/overview`
- `GET /api/v1/analytics/suite`
- Individual contract endpoints (`grievance-trend`, `category-distribution`, `status-by-category`, `district-comparison`, `repeat-trend`, `reopened-trend`, `cluster-overview`, `alert-matrix`, `resolution-time`, `intervention-funnel`, `outcomes`, `data-quality`, `feedback`)

---

## 6. Alerts & 7-Step Government Action Center / Intervention Tracker (Modules G & H)

### `GET /api/v1/alerts` / `POST /api/v1/alerts/:id/transition` (Auth + `review_alerts`)
Transitions emerging issue alerts across `new -> triaged -> assigned -> under_review -> action_recommended -> monitoring -> closed_validated | closed_not_actionable`.

### `GET /api/v1/interventions`
Lists all preventive interventions with milestones, supporting documents, progress history, and before/after repeat rates.

### `POST /api/v1/interventions` (Auth + `assign_interventions`)
Creates a new preventive intervention from an AI Recommendation Center brief or manual officer entry.

### `POST /api/v1/interventions/:id/transition` (Auth + `assign_interventions`; `approve_interventions` required for `approved`, `rejected`, `evaluated`)
Updates lifecycle stage (`proposed -> pending_approval -> approved -> in_progress -> completed -> evaluated`), attaches `supportingDocument` metadata, appends timestamped `progressNote` entries, records `supervisorReviewedBy`, and tracks observational post-intervention repeat metrics.

---

## 7. Data Quality & Validation Lab (Module I)

### `GET /api/v1/ingestion/batches`
Lists uploaded CSV, JSON, and Excel (`.xlsx` / `.xls`) batches with quality scores and 7-check inspection counts.

### `POST /api/v1/ingestion/batches` (Auth + `upload_datasets`)
Accepts `{ fileName, format: "csv" | "json" | "xlsx" | "xls", rawContent, dataMode: "demo" | "real", sourceName, dataPeriod }` (up to 6 MB):
1. Runs 7 automated quality inspections: Missing Values, Duplicate Records, Invalid Dates, Inconsistent Districts, Inconsistent Departments, Incorrect Categories, Suspicious/Test Entries.
2. Applies `redactPii()` to every valid row prior to preview/storage.
3. Computes `qualityScorePct` and registers validated records for **REAL DATA MODE** switching.

### `GET /api/v1/ingestion/batches/:id/report`
Downloads a detailed CSV Data Quality Inspection Report for any batch.

### `POST /api/v1/ingestion/batches/:id/approve` (Auth + `approve_datasets`)
Approves or rejects staged ingestion batches (`decision: "approved" | "rejected"`).

---

## 8. RBAC, Governance, Models, Reports & Audit (Module J)

- `GET /api/v1/auth/me` · `POST /api/v1/auth/logout-all`
- `GET /api/v1/users` · `POST /api/v1/users/invite` (`manage_users`) · `POST /api/v1/users/:id/status` (`manage_users`)
- `GET /api/v1/roles` · `POST /api/v1/roles/:code/permissions` (`manage_permissions`)
- `GET /api/v1/taxonomy` · `POST /api/v1/taxonomy` (`manage_permissions`)
- `GET /api/v1/models` · `POST /api/v1/models/:id/status` (`manage_ai_models`)
- `GET /api/v1/reports` · `POST /api/v1/reports/generate` (`export_reports`)
- `GET /api/v1/audit-events` · `GET /api/audit/export`
