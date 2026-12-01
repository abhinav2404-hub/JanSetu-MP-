# JanSetu MP — Judge-Ready Guided Demo Walkthrough

JanSetu MP includes an interactive **Guided Demo** drawer (`JudgeGuidedDemoModal`) directly in the TopBar so evaluators can jump straight to every module live. Before starting, optionally click **Reset Demo Scenario** in the TopBar Environment Modal to ensure a clean baseline.

---

## 8-Stage Live Walkthrough (~4 Minutes)

### Stage 1: Citizen Portal vs. Authorized Officer Separation & Executive Dashboard (**Module A**)
- **Where**: TopBar Audience Toggle (`Citizen Easy` vs `Officer Portal`) & **Overview (`overview`)**.
- **Point Out**: Clean Indian Government UI (Navy `#0B2545`, Ivory `#FAF8F3`, Saffron & Green accents, tricolor top bar), zero glowing gradients, realistic **Department-Wise SLA & Quality Table**, **District-Level Risk Table**, and transparent **DEMO MODE** banner.

### Stage 2: Grievance Intelligence & Duplicate Detection (**Module B**)
- **Where**: Sidebar -> **Grievance Intelligence (`grievances`)**.
- **Action**: Toggle the **Dups** filter or search `"handpump"`, then select a row to open the **Complaint Lifecycle Timeline** drawer and show NLP classification confidence + near-duplicate group codes.

### Stage 3: AI Root Cause Explorer & Human Override (**Modules C & F**)
- **Where**: Sidebar -> **Root Cause Clusters (`clusters`)**.
- **Action**: Inspect confidence %, **Alternative Explanations Evaluated**, and the structured **Module F Recommendation Card** (department, priority, preventive action, expected outcome, verification requirements). Click **Override AI Classification** to update a root cause and record a `HUMAN_OVERRIDE` audit trace, or click **Approve & Assign to Action Center**.

### Stage 4: Predictive Governance Engine & Honest Backtesting (**Module D**)
- **Where**: Sidebar -> **Predictive Engine (`predictions`)**.
- **Point Out**: Solid Navy **Actual** weekly curve strictly separated from dashed Saffron **Forecast** curve with shaded 95% confidence bounds, z-score anomaly spike alerts, and **5-Fold Rolling-Origin Historical Backtesting** (`MAE`, `RMSE`, `MAPE`, `95% PI Coverage`)—proving model accuracy is never fabricated.

### Stage 5: District Intelligence Map & Historical Comparison (**Module E**)
- **Where**: Sidebar -> **District Map (`geospatial`)**.
- **Action**: Filter by Department and toggle **Show Historical Comparison** to compare Week 1 Baseline vs. Latest Week Δ alongside block-level choropleth and Google Maps service grounding.

### Stage 6: 7-Step Government Action Center & Intervention Tracker (**Modules G & H**)
- **Where**: Sidebar -> **Interventions (`interventions`)**.
- **Action**: Inspect the 7-step workflow stepper (`AI Identifies` -> `Officer Reviews` -> `Approved` -> `Assigned` -> `Dept Progress` -> `Supervisor Reviews` -> `Outcome Verified`), attach a **Supporting Document**, update a milestone, or click **New Intervention**.

### Stage 7: Data Quality & Validation Lab + Environment Separation (**Module I**)
- **Where**: Sidebar -> **Data Quality Lab (`intake`)** & TopBar **Environment Switcher**.
- **Action**: Load a sample batch or upload `.xlsx`/`.csv`/`.json` to inspect the **7 Automated Quality Checks** (Missing Values, Duplicates, Invalid Dates, Bad Districts, Bad Departments, Bad Categories, Suspicious Entries, PII Redacted) and **Data Quality Score %**, then switch between `DEMO MODE` and validated `REAL DATA MODE`.

### Stage 8: RBAC, Approvals & Immutable Audit Trail (**Module J**)
- **Where**: Sidebar -> **Audit & Governance (`governance`)**.
- **Action**: Filter audit events across `Human Overrides`, `AI Recommendations`, `Approvals & Reviews`, and `Data Access & RBAC`, verifying every action taken during the live demo was recorded.
