# JanSetu MP — Madhya Pradesh Pilot & State Scaling Plan

## Objective
Transition district governance from **reactive ticket-by-ticket closure** to **proactive, evidence-backed preventive administration**, reducing recurring citizen complaints across rural drinking water, power distribution, revenue records, social pensions, and municipal sanitation.

---

## Phase 1: Central MP 5-District Controlled Pilot (Months 1–3)
**Target Districts**: Sehore, Raisen, Vidisha, Narmadapuram (Narmada Valley), Betul.  
**Target Departments**: Public Health Engineering (PHE), Energy (MPMKVVCL DISCOM), Revenue & Land Records, Urban Development & Housing, Social Justice & Empowerment.

### Key Milestones
1. **Shadow Ingestion & Data Quality Gate**:
   - Ingest historical de-identified CM Helpline 181 / Lok Seva Kendra CSV & Excel exports into **Module I (Data Quality & Validation Lab)**.
   - Enforce PII redaction and resolve inconsistent district/department spellings prior to switching from `DEMO MODE` to `REAL DATA MODE`.
2. **District Collector & Nodal Officer Calibration**:
   - Weekly review of **Module C (AI Root Cause Explorer)** clusters (`repeatRatePct >= 18%` or `emerging_spike`).
   - Officers validate or override AI root causes (`HUMAN_OVERRIDE` logged) before dispatching field crews.
3. **7-Step Government Action Center Execution**:
   - Track approved interventions in **Modules G & H** with supporting documents (pump inspection logs, transformer load sheets, outfall desilting photos) and supervisor sign-off.

### Success Exit Criteria for Phase 1
- `>= 95%` Data Quality validation pass rate across uploaded departmental batches.
- `100%` PII masking verification with zero raw Aadhaar/phone leakage.
- Measurable reduction (`>= 20%` observational improvement) in 30-day repeat complaint rate across closed intervention blocks.

---

## Phase 2: Divisional Expansion (Months 4–6)
**Scope**: Expand from 5 districts to 18 districts across Bhopal, Narmadapuram, Indore, and Ujjain divisions.
- **Connector Integration**: Automated scheduled CSV/SFTP/API bridges with CM Helpline 181 & CPGRAMS staging tables, backed by Cloud SQL PostgreSQL (`src/db/schema.ts`).
- **Seasonal Pre-Emptive Playbooks**: Activate **Module D (Predictive Engine)** 30-day & 60-day horizon alerts ahead of Summer peak water demand (April–June), Monsoon drainage congestion (July–September), and Rabi irrigation load spikes (October–December).
- **Citizen Transparency Portal**: Roll out the simplified **Citizen Easy View** with Hindi and 10+ regional Indian languages so citizens can inspect block-level preventive progress without exposing individual ticket details.

---

## Phase 3: State-Wide 52-District Production Rollout (Months 7–12)
- Full 52-district Madhya Pradesh deployment with dedicated District Collector (`district_officer`), Department HOD (`department_admin`), and State Secretariat (`state_admin`) dashboards.
- Quarterly independent evaluation by **Auditor** accounts using immutable audit exports and rolling-origin forecast calibration reports.
- Continuous taxonomy maintenance via Module J Admin & Taxonomy controls.
