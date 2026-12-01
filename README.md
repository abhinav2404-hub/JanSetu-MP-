# JanSetu MP — Preventive Governance Intelligence Platform

**JanSetu MP** is a full-stack preventive governance intelligence platform engineered for Madhya Pradesh public administration to help collectors, department heads, and nodal officers shift from reactive ticket-by-ticket closure to **proactive, evidence-backed problem prevention**.

> **Environment Separation Disclosure**: JanSetu MP enforces strict separation between **DEMO MODE** (synthetic 5-district pilot demonstration data across Sehore, Raisen, Vidisha, Narmadapuram, and Betul) and **REAL DATA MODE** (validated CSV, Excel `.xlsx`/`.xls`, and JSON batches approved through the Data Quality Lab). Switch modes or reset the demo baseline cleanly from the TopBar.

---

## Core Modules (A–J)

| Module | View / Capability | Highlights |
|---|---|---|
| **A. Executive Governance Dashboard** | `OverviewView` | Pending/resolved KPIs, Department SLA & Quality table, District Risk indicators, Emerging Issue Alerts, Citizen Easy vs. Officer Portal separation |
| **B. Grievance Intelligence** | `GrievanceIntelligenceView` | Search & multi-faceted filtering, NLP confidence badges, near-duplicate complaint chains (`Dups`), distribution bars, lifecycle timeline drawer, CSV export |
| **C. AI Root Cause Explorer** | `ClustersView` | Grouped recurring grievances, explainability signals, confidence %, alternative explanations evaluated, and logged **Officer AI Classification Overrides** |
| **D. Predictive Governance Engine** | `PredictionsView` | Actual vs. Forecast dashed curves with 95% bounds, z-score anomaly spikes, 14d/30d/60d horizons, and 5-fold rolling-origin backtesting (`MAE`, `RMSE`, `MAPE`) |
| **E. District Intelligence Map** | `GeospatialView` | Interactive MP district choropleth & Google Maps Platform, department filter, historical Week 1 vs. Latest Week Δ comparison, and k-anonymous (`k >= 5`) blocks |
| **F. AI Recommendation Center** | `ClustersView` | Structured specifications: problem summary, evidence, root cause, recommended action, department, priority, expected outcome, and verification requirements |
| **G & H. Government Action Center & Tracker** | `OperationsViews` | Complete 7-step workflow (`AI Identified -> Officer Review -> Approval -> Dept Execution -> Progress History -> Supporting Docs -> Supervisor Verification & Outcome`) |
| **I. Data Quality & Validation Lab** | `IntakeView` | Upload `.xlsx`, `.xls`, `.csv`, `.json`; automated 7-check inspection (missing, duplicates, invalid dates, district/dept/category anomalies, suspicious inputs), PII masking, downloadable CSV report |
| **J. Audit & Governance** | `GovernanceView` + Admin | 8-role RBAC matrix, MFA indicators, categorized immutable-style audit logs (`Human Overrides`, `Approvals`, `AI Recommendations`, `Data Access`, `PII/Ingestion`) |

---

## Architecture

- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS v4 (Government Navy `#0B2545`, Ivory `#FAF8F3`, Saffron `#D97706`, Green `#15803D`, light & dark modes, accessible focus rings), D3, Three.js, `@vis.gl/react-google-maps`.
- **Backend**: Express (`server.ts`, `server/v1Router.ts`, port `3000`) serving `/api/*`, `/api/v1/*`, `/api/v1/openapi.json`, and Gemini Live WebSocket `/live`.
- **Persistence**: Drizzle ORM (`src/db/schema.ts`, `src/db/pilotRepo.ts`, `src/db/governanceRepo.ts`) supporting PostgreSQL / Cloud SQL when configured and a parity in-memory MVP fallback when running standalone.
- **Security**: Firebase ID token auth, granular RBAC permissions, server-side PII redaction (`server/piiRedactor.ts`), formula-safe CSV exports, and non-punitive analytical guardrails.

---

## Documentation Suite

- [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md) — Complete REST & OpenAPI reference
- [`docs/SECURITY_AND_COMPLIANCE.md`](./docs/SECURITY_AND_COMPLIANCE.md) — PII redaction, RBAC matrix, audit trail, & integrity guardrails
- [`docs/PILOT_DEPLOYMENT_PLAN.md`](./docs/PILOT_DEPLOYMENT_PLAN.md) — 5-district pilot to 52-district Madhya Pradesh scaling roadmap
- [`docs/SETUP_AND_RUNBOOK.md`](./docs/SETUP_AND_RUNBOOK.md) — Local setup, environment switching, and operational troubleshooting
- [`docs/JUDGE_DEMO_WALKTHROUGH.md`](./docs/JUDGE_DEMO_WALKTHROUGH.md) — 8-stage live evaluation script

---

## Quick Verification

```bash
npm run lint
npx eslint .
npm run build
npx tsx --test tests/verify-jansetu.ts
```
