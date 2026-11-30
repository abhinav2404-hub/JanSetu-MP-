# JanSetu MP — Preventive Governance Intelligence Platform

**JanSetu MP** is a full-stack preventive governance analytics platform prototype designed to detect recurring public-grievance patterns, diagnose likely service-delivery root causes, and track human-approved preventive interventions across central Madhya Pradesh pilot districts.

> **Important Disclosure — Illustrative Demo Data**: All grievance counts, trend metrics, alerts, clusters, and outcomes rendered in the workspace are synthetic shadow-mode demonstration data (`isDemoData: true`). JanSetu MP is an independent decision-support prototype and does not represent live Government of Madhya Pradesh or CM Helpline 181 production feeds.

## Key Capabilities
- **Executive & Intelligence Views**: 6 core KPIs, standardized Analytics Data Contracts (`M-VOL-01` through `M-FBK-15`), CSV/table dual view, and strict separation of Repeat Grievance Rate vs. Reopened Ticket Rate.
- **Root-Cause & Evidence Workbench**: De-identified Hindi/English evidence, signal contribution explainability bars, bilingual advisory action briefs, and officer review loops (`accepted`, `refined`, `rejected`).
- **Geospatial & 3D Corridor Twin**: Block/Tehsil-aggregated Google Maps Platform & choropleth views (`k >= 5` anonymity), nearby service facility grounding, and an interactive Three.js 3D corridor twin.
- **Data Ingestion & PII Redaction**: CSV/JSON staging pipeline with ISO date validation, duplicate detection, malformed-row quarantine, Data Steward approval, and server-side PII masking (mobile numbers, Aadhaar, Samagra ID, IFSC).
- **Governance, RBAC & Safety Guardrails**: 8 RBAC roles (`Platform Super Admin`, `State Admin`, `Department Admin`, `District Officer`, `Analyst`, `Auditor`, `Data Steward`, `Viewer`), Cloud SQL audit ledger, AI model approval/rollback registry, and non-punitive advisory guardrails.

## Architecture
- **Frontend**: React 19, Vite, Tailwind CSS v4 (Light & Dark Indian governance portal themes), Three.js, `@vis.gl/react-google-maps`.
- **Backend**: Express (`server.ts`, port `3000`) serving `/api/*`, `/api/v1/*`, `/api/v1/openapi.json`, and Gemini Live WebSocket `/live` (free-tier bounded models).
- **Databases & Identity**: Cloud SQL PostgreSQL via Drizzle ORM (`src/db/schema.ts`, `src/db/governanceRepo.ts`, `src/db/pilotRepo.ts`), Firebase Authentication (Google SSO) + Firestore officer notes/bookmarks.

## Verification
```bash
npm run lint
npm run build
npx tsx --test tests/verify-jansetu.ts
```
