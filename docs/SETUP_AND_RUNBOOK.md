# JanSetu MP — Setup, Architecture & Operational Runbook

## 1. Architecture Overview
- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS v4, Lucide icons, D3 & SVG visualizations, Google Maps Platform (`@vis.gl/react-google-maps`), Three.js 3D corridor twin.
- **Backend**: Node.js v22 + Express (`server.ts`, `server/v1Router.ts`) running on port `3000`.
- **Database Layer**: Drizzle ORM (`src/db/schema.ts`, `src/db/pilotRepo.ts`, `src/db/governanceRepo.ts`).
  - **PostgreSQL / Cloud SQL Mode**: Activated automatically when `DATABASE_URL` or `SQL_HOST` environment variables are configured.
  - **Zero-Setup MVP Fallback Mode**: When no external SQL host is configured, the repositories automatically operate on a seeded, stateful in-memory store with full parity for reviews, overrides, interventions, batches, environment switching, and demo resets.
- **AI Services**: `@google/genai` server-side integration (`server/geminiService.ts`) with Gemini Live WebSocket bridge (`/live`).

---

## 2. Local Development Setup

### Prerequisites
- Node.js `>= 20` (tested on Node v22)
- npm `>= 10`

### Installation & Commands
```bash
# 1. Install dependencies
npm install

# 2. TypeScript type-check & ESLint
npm run lint
npx eslint .

# 3. Run automated test suite (Node test runner + tsx)
npx tsx --test tests/verify-jansetu.ts

# 4. Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# 5. Production build & run
npm run build
NODE_ENV=production npm start
```

### Environment Variables (`.env.example`)
| Variable | Purpose | Required? |
|---|---|---|
| `GEMINI_API_KEY` | Enables Gemini bilingual NLP analysis, preventive memo drafting, and live assistant | Optional (graceful fallback/errors if unset) |
| `DATABASE_URL` / `SQL_HOST` | PostgreSQL / Cloud SQL connection string | Optional (in-memory MVP fallback active if unset) |
| `VITE_GOOGLE_MAPS_API_KEY` / `GOOGLE_MAPS_API_KEY` | Google Maps tile & grounding view in District Map | Optional (SVG District Choropleth always available) |
| `FIREBASE_PROJECT_ID` | Server-side Firebase ID token verification | Configured via `firebase-applet-config.json` |

---

## 3. Operational Runbook: Demo Mode vs. Real Data Mode

1. **Verifying Active Environment**:
   - Inspect the top navigation bar badge: **`DEMO MODE`** (amber) vs. **`REAL DATA`** (green).
   - Or query `GET /api/v1/environment`.
2. **Ingesting Departmental Data (Real Data Mode)**:
   - Open **Module I (`Data Quality Lab`)**.
   - Select **Excel (`.xlsx`/`.xls`)**, **CSV**, or **JSON**, set `Target Environment = real`, specify `Department / Source Name` and `Reporting Period`, and click **Run Inspection & PII Masking**.
   - Inspect the **7-Check Quality Score %** and download the CSV Inspection Report if any rows were quarantined.
   - Approve the batch via **Approve Batch** (requires `approve_datasets`).
3. **Switching Environments**:
   - Click the environment badge in the TopBar -> select **Switch to REAL DATA MODE** (choosing any ingested batch) or revert to **DEMO MODE**.
4. **Resetting for Clean Presentations**:
   - Open the TopBar profile menu or Environment Modal and click **Reset Demo Scenario** (`POST /api/v1/demo/reset`) to restore clean initial pilot metrics, clusters, alerts, and interventions.

---

## 4. Troubleshooting
- **401 Unauthorized on mutations**: Sign in via the Login Gate (`Sign in with Google`) or ensure a valid Firebase Bearer token is passed on `/api/v1/*` and `/api/clusters/*` POST calls.
- **403 Access Denied**: Verify the active role in Admin -> Roles & RBAC holds the required capability (`upload_datasets`, `approve_datasets`, `assign_interventions`, `approve_interventions`, etc.).
- **Build or Port Issues**: Ensure port `3000` is free (`PORT=3000`) and run `npm run lint` + `npm run build`.
