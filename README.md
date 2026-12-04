# JanSetu MP
### Preventive Governance Intelligence Platform for Madhya Pradesh

<p align="center">
  <strong>From reactive grievance handling to proactive, evidence-led governance.</strong>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="Three.js" src="https://img.shields.io/badge/3D-Three.js-black?logo=threedotjs&logoColor=white" />
  <img alt="D3.js" src="https://img.shields.io/badge/Charts-D3.js-F9A03C?logo=d3&logoColor=white" />
</p>

**JanSetu MP** is a full-stack governance intelligence platform concept designed to help public administrators in Madhya Pradesh identify recurring citizen grievances, understand their underlying causes, anticipate emerging issues, and coordinate preventive action.

Instead of treating every complaint as an isolated ticket, JanSetu MP brings together grievance intelligence, predictive analytics, district-level insights, AI-assisted recommendations, human approvals, and auditability in one workspace.

> **Project status:** This repository contains an application/MVP. The included five-district pilot scenario uses synthetic demonstration data. It is not an official Government of Madhya Pradesh service, and demo data must not be interpreted as live government statistics.

---

## Contents

- [Platform preview](#platform-preview)
- [Why JanSetu MP?](#why-jansetu-mp)
- [Platform capabilities](#platform-capabilities)
- [Visual analytics and graph views](#visual-analytics-and-graph-views)
- [Interactive 3D governance experience](#interactive-3d-governance-experience)
- [How the workflow works](#how-the-workflow-works)
- [Demo data and real-data separation](#demo-data-and-real-data-separation)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Available scripts](#available-scripts)
- [Documentation](#documentation)
- [Security and responsible AI](#security-and-responsible-ai)
- [API overview](#api-overview)
- [Verification](#verification)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Project information](#project-information)

---

## Platform preview

<p align="center">
  <a href="https://jansetu-mp.ai.studio/">
    <strong>Open the JanSetu MP application</strong>
  </a>
  &nbsp; · &nbsp;
  <a href="https://github.com/abhinav2404-hub/JanSetu-MP-">
    <strong>Explore the source code</strong>
  </a>
</p>

The repository includes supporting visual assets used by the application. These are product illustrations and outcome visuals, not a substitute for a fresh screenshot of every application screen.

<p align="center">
  <img src="./public/images/jansetu-executive-dashboard.webp" alt="JanSetu MP Executive Governance Dashboard showing demo-mode KPIs, grievance volume trend, and department distribution" width="100%" />
</p>

<p align="center">
  <em>Executive Governance Dashboard · DEMO MODE · Illustrative synthetic five-district pilot data.</em>
</p>

## Why JanSetu MP?

Public grievance systems can generate large volumes of information, but recurring issues are difficult to address when data remains fragmented across departments, districts, and workflows.

JanSetu MP is designed to help teams:

- Detect repeated and related grievances instead of viewing each complaint in isolation.
- Explore possible systemic causes behind recurring issues.
- Identify unusual trends and forecast potential grievance volumes.
- Prioritize preventive actions using evidence and transparent recommendations.
- Track departmental action, approvals, progress, and verification.
- Preserve human authority over decisions made with AI assistance.

## Platform capabilities

The platform is organized around ten connected capability areas.

| Area | Module | What it does |
|---|---|---|
| A | Executive Governance Dashboard | Summarizes key indicators, department performance signals, district risks, and emerging alerts. |
| B | Grievance Intelligence | Supports grievance search, filters, lifecycle views, NLP signals, and near-duplicate identification. |
| C | AI Root Cause Explorer | Groups recurring grievances and presents possible causes, confidence signals, and officer review/override controls. |
| D | Predictive Governance Engine | Displays forecasts, anomaly signals, prediction intervals, and historical backtesting metrics. |
| E | District Intelligence Map | Visualizes district-level patterns and comparisons, with map integration when configured. |
| F | AI Recommendation Center | Organizes evidence, root-cause hypotheses, proposed actions, priorities, and verification requirements. |
| G–H | Government Action Center & Tracker | Supports review, approval, execution, progress updates, supporting documents, and outcome verification. |
| I | Data Quality & Validation Lab | Inspects CSV, Excel, and JSON uploads for common data-quality issues and masks detected personal information. |
| J | Audit & Governance | Provides role-based permissions, administrative controls, and traceable governance events. |

### Key design principles

- **Human-in-the-loop:** AI output is advisory. Authorized officers review, refine, accept, or reject recommendations.
- **Evidence-led decisions:** Recommendations are intended to be connected to supporting grievance patterns and analytical signals.
- **Privacy by design:** Personal information is masked in supported processing and ingestion flows.
- **Operational accountability:** Actions move through defined review, approval, execution, and verification stages.
- **Clear data provenance:** Demonstration data and uploaded real-data batches are kept in separate operating modes.

## Visual analytics and graph views

JanSetu MP includes data-driven chart components rather than relying only on static infographic images.

| Visualization | What it communicates | Implementation |
|---|---|---|
| District trend lines | Compares repeat-grievance trajectories across pilot districts over a 12-week window. | D3.js |
| Forecast vs. actual | Separates observed weekly values from forecast values and prediction intervals. | Predictive Governance Engine |
| Anomaly signals | Highlights unusual changes that may need officer attention. | Prediction service |
| District choropleth | Shows geographic variation in district/block-level indicators. | SVG / Google Maps integration |
| Department comparison | Compares closure, repeat, and near-duplicate indicators. | Dashboard and 3D department matrix |
| Intervention lifecycle | Shows movement from recommendation through approval, execution, and verification. | Action Center workflow |

### Governance intelligence workflow graph

```mermaid
flowchart TD
    A[Citizen Grievance / Data Upload] --> B[Data Quality Checks]
    B --> C[PII Masking and Validation]
    C --> D[Grievance Classification]
    D --> E[Duplicate and Recurrence Detection]
    E --> F[Root Cause Exploration]
    F --> G[Trend and Forecast Analysis]
    G --> H[AI-Assisted Recommendation]
    H --> I{Officer Review}
    I -->|Accept / Refine| J[Approval Workflow]
    I -->|Reject| K[Record Review Decision]
    J --> L[Department Action]
    L --> M[Progress and Evidence]
    M --> N[Supervisor Verification]
    N --> O[Outcome and Audit Trail]
```

### System architecture graph

```mermaid
flowchart TB
    subgraph UI[Presentation Layer]
      A[React 19 + TypeScript]
      B[D3.js Charts]
      C[Three.js 3D Scene]
      D[District Map]
    end
    subgraph API[Application Layer]
      E[Express API]
      F[Grievance and NLP Services]
      G[Prediction and Analytics]
      H[Action and Governance Services]
    end
    subgraph DATA[Data Layer]
      I[Drizzle ORM]
      J[(PostgreSQL / Cloud SQL)]
      K[In-memory MVP Fallback]
      L[Audit Ledger]
    end
    subgraph EXT[External Services]
      M[Gemini API]
      N[Firebase Authentication]
      O[Google Maps Platform]
    end
    A --> E
    B --> E
    C --> E
    D --> O
    E --> F
    E --> G
    E --> H
    F --> M
    E --> N
    F --> I
    G --> I
    H --> I
    I --> J
    I --> K
    H --> L
```

### Intervention lifecycle graph

```mermaid
stateDiagram-v2
    [*] --> Proposed
    Proposed --> PendingApproval
    PendingApproval --> Approved
    PendingApproval --> Rejected
    Approved --> InProgress
    InProgress --> Completed
    Completed --> Evaluated
    Rejected --> [*]
    Evaluated --> [*]
```

> Charts and maps are populated by the application from the active dataset. The README intentionally avoids publishing invented performance percentages or presenting synthetic pilot values as official statistics.

## Interactive 3D governance experience

The application contains a dedicated Three.js scene in `src/components/ThreeSceneView.tsx`. It uses WebGL rendering, camera presets, orbit controls, lighting, and interactive scene selections.

### 3D visualization modes

| Mode | Purpose |
|---|---|
| **Department Matrix** (`dept_matrix`) | Explore department-level service quality and recurring grievance signals. |
| **Cluster Galaxy** (`cluster_galaxy`) | Explore related root-cause clusters as a spatial intelligence view. |
| **Trend Tubes** (`trend_tubes`) | Compare multi-week trajectories through 3D trend ribbons. |
| **Corridor Twin** (`corridor_twin`) | Inspect district/block hotspots and service infrastructure in a 3D corridor-style scene. |

<p align="center">
  <a href="https://github.com/abhinav2404-hub/JanSetu-MP-/blob/main/src/components/ThreeSceneView.tsx">
    <strong>View the Three.js scene implementation</strong>
  </a>
  &nbsp; · &nbsp;
  <a href="https://github.com/abhinav2404-hub/JanSetu-MP-/tree/main/src/components/three">
    <strong>Explore 3D scene builders</strong>
  </a>
</p>

<p align="center">
  <a href="https://jansetu-mp.ai.studio/">
    <strong>Open the application to explore the live 3D experience</strong>
  </a>
</p>

**README limitation:** GitHub sanitizes README content and does not run embedded React, JavaScript, WebGL, or Three.js code. The links above open the actual application/source. A GIF or video capture can be embedded here once a real capture of the running scene is added to the repository.

## How the workflow works

1. **Collect:** Grievance information is entered or uploaded through supported workflows.
2. **Validate:** The Data Quality Lab checks incoming datasets and applies supported PII masking.
3. **Understand:** NLP and clustering features help organize similar grievances and surface possible root causes.
4. **Anticipate:** Trend analysis, anomaly detection, and forecasting highlight issues that may need attention.
5. **Recommend:** The platform prepares structured, evidence-linked preventive action suggestions.
6. **Review and approve:** Authorized human users decide whether a recommendation should proceed.
7. **Track and verify:** Departments record progress and supporting information; supervisors review outcomes.
8. **Audit:** Relevant actions and overrides are recorded for accountability.

## Demo data and real-data separation

JanSetu MP provides two distinct operating modes:

### Demo mode

- Uses a synthetic five-district pilot scenario: Sehore, Raisen, Vidisha, Narmadapuram, and Betul.
- Intended for product walkthroughs, testing, and demonstrations.
- Can be reset to restore the demonstration baseline.

### Real-data mode

- Supports validated CSV, Excel (`.xlsx`, `.xls`), and JSON batches through the Data Quality Lab.
- Uploaded batches go through inspection and an approval workflow.
- Switching to a real-data workspace depends on a validated batch and the relevant permissions.

**Important:** Do not upload sensitive citizen records unless you are authorized to do so and have completed the required privacy, security, and organizational approvals. The application should be security-reviewed before any production use.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling and UI | Tailwind CSS v4, Lucide React, Framer Motion |
| Data visualization | D3.js, SVG |
| 3D visualization | Three.js, React Three Fiber, Drei |
| Maps | Google Maps Platform integration through `@vis.gl/react-google-maps` |
| Backend | Node.js, Express |
| AI integration | Google GenAI SDK / Gemini services |
| Database layer | Drizzle ORM, PostgreSQL / Cloud SQL when configured |
| Authentication | Firebase Authentication and server-side Firebase token verification |
| Data import | SheetJS (`xlsx`) for spreadsheet processing |
| Testing | Node.js test runner with `tsx` |

## Architecture

The application is served through the Express server. In development, Express mounts Vite middleware; in production, it serves the built frontend from `dist`.

When a SQL connection is not configured, the repository layer can use the in-memory MVP fallback described in the operational runbook. This fallback is useful for local demonstrations and should not be treated as durable production storage.

## Getting started

### Prerequisites

- Node.js 22 recommended (Node.js 20 or newer is specified in the project runbook).
- npm 10 or newer.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/abhinav2404-hub/JanSetu-MP-.git
cd JanSetu-MP-
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local `.env` file using the [Environment configuration](#environment-configuration) section below. Keep credentials private and never commit your populated `.env` file.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Create a production build

```bash
npm run build
npm start
```

For production hosting, configure `NODE_ENV=production` and the required service credentials in your deployment environment.

## Environment configuration

The repository includes an `.env.example` file. Copy it to `.env` and fill in only the credentials for integrations you intend to use.

| Variable | Purpose | Notes |
|---|---|---|
| `GEMINI_API_KEY` | Enables supported Gemini-powered analysis and assistant features. | Optional for basic/demo flows; add it to your local `.env` when using Gemini features. |
| `DATABASE_URL` | PostgreSQL connection string. | Optional; SQL-backed persistence requires a valid database configuration. |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | Alternative SQL connection settings. | Use the configuration supported by your deployment. |
| `GOOGLE_MAPS_API_KEY` | Server-side Google Maps integration. | Optional; map-related features may have reduced functionality without it. |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps key exposed to the frontend build. | Optional; restrict this key to the required website origins and APIs. |
| Firebase app configuration | Client authentication configuration. | Configure using the Firebase app configuration expected by the project. |

Example local setup:

```bash
cp .env.example .env
```

Do not place private server credentials in variables prefixed with `VITE_`; Vite exposes those values to client-side code. Never commit API keys, service-account files, database passwords, or real citizen data.

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the full-stack development server. |
| `npm run build` | Builds the frontend for production. |
| `npm start` | Starts the Node.js server. |
| `npm run preview` | Runs Vite's production preview server. |
| `npm run lint` | Runs the TypeScript compiler in no-emit type-check mode. |
| `npm test` | Runs the automated verification test using Node's test runner and `tsx`. |

## Documentation

- [Setup & Operational Runbook](./docs/SETUP_AND_RUNBOOK.md) — installation, environment configuration, operating modes, and troubleshooting.
- [API Documentation](./docs/API_DOCUMENTATION.md) — REST API overview, endpoints, request expectations, and OpenAPI endpoint.
- [Security & Compliance](./docs/SECURITY_AND_COMPLIANCE.md) — privacy controls, PII redaction, authentication, RBAC, audit events, and analytical guardrails.
- [Pilot Deployment Plan](./docs/PILOT_DEPLOYMENT_PLAN.md) — proposed pilot and scaling approach.
- [Judge Demo Walkthrough](./docs/JUDGE_DEMO_WALKTHROUGH.md) — guided product demonstration.

## Security and responsible AI

The project documents and implements several safeguards in supported application flows:

- Firebase ID-token verification for protected operations.
- Role-based permissions for sensitive actions.
- PII masking for supported grievance and data-ingestion workflows.
- Explicit consent checks for voice transcription.
- Human review and override of AI-generated classifications.
- Audit events for important governance actions.
- CSV formula-injection mitigation in supported exports.
- Separation of observed values from forecast values in predictive views.

These safeguards do not by themselves establish legal compliance or production readiness. A real deployment requires independent security testing, privacy/legal review, access-policy validation, operational monitoring, backup and recovery planning, and approval by the responsible government organization.

## API overview

Local API base URL:

```text
http://localhost:3000
```

OpenAPI specification:

```text
GET /api/v1/openapi.json
```

See [API Documentation](./docs/API_DOCUMENTATION.md) for endpoint details. Protected mutation routes require a valid Firebase bearer token and the relevant role permission.

## Verification

Run the following checks from the repository root:

```bash
npm run lint
npx eslint .
npm test
npm run build
```

The `lint` script currently performs TypeScript type checking; ESLint is a separate command.

## Roadmap

- Add a recorded 3D scene GIF/video to the README media gallery.
- Capture current, real application screenshots for the dashboard, analytics, map, and action center.
- Expand automated tests for API permissions, ingestion validation, and environment switching.
- Add deployment-specific setup guides and a safe secrets-management workflow.
- Improve observability, structured logging, and operational health checks.
- Validate forecasting and clustering approaches against representative, approved datasets.
- Conduct accessibility, security, and privacy reviews before any real-world pilot.

## Contributing

Contributions, suggestions, and issue reports are welcome.

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-feature`.
3. Make focused changes and add or update tests where appropriate.
4. Run the verification commands.
5. Open a pull request with a clear description of the change.

Please do not include credentials, private citizen information, or production datasets in issues, commits, or pull requests.

## Project information

- **Project:** JanSetu MP
- **Category:** GovTech / AI-assisted governance / Grievance intelligence
- **Repository:** [abhinav2404-hub/JanSetu-MP-](https://github.com/abhinav2404-hub/JanSetu-MP-)
- **Maintainer:** [Abhinav Kumar Mishra](https://github.com/abhinav2404-hub)
- **Primary focus:** Madhya Pradesh, India

---

<p align="center">
  Built to explore how data, responsible AI, and accountable workflows can support more preventive public service delivery.
</p>
