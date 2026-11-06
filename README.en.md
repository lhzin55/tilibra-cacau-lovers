# Forest Trace AI 🌳🔎

**Territorial Intelligence in the Amazon**  
A decision-support platform for environmental and land due diligence, rural-property assessments, and the prevention of socio-environmental risks.

**Languages:** [🇧🇷 Português (Brasil)](README.md) | 🇺🇸 **English**

> **Project status: demonstration MVP under development.** Historical satellite imagery is real, but the sample property boundaries, land-cover trends, land registrations, ownership histories, and several alerts are **simulated**. This system **does not yet certify legal compliance** or automatically query all official government databases.

## 1. The challenge

Brazilian and multinational companies purchase, finance, and operate rural properties, agricultural businesses, mining projects, and forest concessions. Before and after a transaction, they must review extensive documents and environmental and land-use obligations distributed across different authorities and information systems.

Brazil already has government bodies and relevant databases, including **SICAR/CAR, INPE/PRODES, MapBiomas, IBAMA, and INCRA/SIGEF**. However, collecting this information, reconstructing a property's history, and comparing self-reported statements with supporting evidence can require considerable technical and legal effort.

**Forest Trace AI aims to make these cross-checks easier and reveal potential risks before a decision is made.** Its long-term goal is to automate authorized, traceable checks while respecting the role of competent government agencies and professional auditors.

## 2. Our proposed solution

Forest Trace AI is designed to support **environmental and territorial compliance checks before the purchase, sale, financing, or use of rural land**, with future capabilities for continuous monitoring after a transaction.

In the envisioned full platform, users will submit a property boundary and relevant documents and receive source-backed alerts, historical evidence, and an explainable report. **The current MVP instead offers four fictional demonstration areas in Altamira, Pará, Brazil.** Custom property registration, real-time document validation, and automated continuous monitoring remain roadmap items.

### Example: evaluating a 5,000-hectare farm in Pará

Imagine a company considering the acquisition of a **5,000-hectare rural property**:

| Stage | Planned verification | Potential issue |
| --- | --- | --- |
| **1. Territorial validation** | Compare the declared boundary with land registers, title deeds, and survey documents | Overlapping properties or inconsistent land area |
| **2. Environmental assessment** | Compare satellite imagery and official land-cover time series | Evidence suggesting deforestation or land-use change |
| **3. Legal Reserve and APP** | Locate legally protected areas and compare them with observed occupation | Potentially incompatible use of protected land |
| **4. Document compliance** | Check CAR registration, applicable authorizations, and permits | Inconsistent registration or missing authorization |
| **5. Environmental restrictions** | Cross-check embargoes and legally protected territories | Intersection with an embargoed or protected area |
| **6. Ongoing monitoring** | Repeat assessments after acquisition | New alerts, land-cover changes, or compliance issues |

**Important:** this table describes the **intended full-product workflow**, not six official integrations that are already operational.

## 3. Brazilian legal context — illustrative examples

### Legal Reserve in the Legal Amazon

Under **Brazil's Forest Code (Law No. 12,651/2012, Article 12)**, as a **general rule**, properties located in **forest areas within the Legal Amazon** must maintain **80% as Legal Reserve (Reserva Legal)**. Different percentages apply to other vegetation types, and there are statutory exceptions, specific regimes, and transitional rules.

**Educational example:** a hypothetical **1,000-hectare** property entirely located in a forest area of the Legal Amazon could have the following general reference:

- **800 hectares** allocated as Legal Reserve (80%).
- **200 hectares** remaining (20%). These hectares **are not automatically cleared for any use**; Permanent Preservation Areas (APP), licensing, authorizations, registration requirements, and other legal restrictions may still apply.

**Legal Reserve is not interchangeable with all existing vegetation**, and satellite imagery alone cannot establish an area's legal status. A proper assessment must consider the relevant vegetation classification, historical context, legal exceptions, property boundaries, and official records.

Source: [Law No. 12,651/2012 — Brazilian Forest Code (updated Portuguese text, Chamber of Deputies)](https://www2.camara.leg.br/legin/fed/lei/2012/lei-12651-25-maio-2012-613076-normaatualizada-pl.html).

### Environmental licensing

**Law No. 15,190/2025 (Brazil's General Environmental Licensing Law)** sets general rules for environmental licensing under applicable legislation. **Whether licensing is required, which procedure applies, and which authority is competent depend on the activity, its impacts, and the applicable rules.** Forest Trace AI cannot issue or replace permits, licenses, or official authorizations.

Source: [Law No. 15,190/2025 — Brazilian Chamber of Deputies (Portuguese)](https://www2.camara.leg.br/legin/fed/lei/2025/lei-15190-8-agosto-2025-797833-norma-pl.html).

> **Legal disclaimer:** these examples are informational, not legal advice. Before concluding that a violation occurred, professionals must examine the current legislation, exceptions, authority jurisdiction, and case-specific official documentation.

## 4. What the current prototype can do

| Capability | Current status |
| --- | --- |
| Select four sample boundaries around Altamira, Pará | ✅ **Working — fictional areas** |
| Explore an interactive map and change the historical year | ✅ **Working** |
| Display Esri Wayback and Landsat historical imagery | ✅ **Real external services**, subject to image quality and availability |
| View land-cover proportions and vegetation trends | ✅ **Working with simulated data** |
| Compare years and review period highlights | ✅ **Working with simulated series** |
| Generate deterministic risk alerts | ✅ **Working with fictional demonstration records** |
| Explore an illustrative ownership and activity history | ✅ **Working for the demo** |
| Display an immediate, rules-based preliminary report | ✅ **Working without external AI** |
| Request optional Azure/OpenAI interpretation | ✅ **Optional**, subject to valid configuration and provider availability |
| Reuse successfully generated AI reports in the session | ✅ **Working** |
| Download a formatted A4 PDF report | ✅ **Working**, with data provenance and limitations |
| Upload a real property boundary and company documents | 🔜 **Planned** |
| Query CAR, PRODES, IBAMA, and SIGEF official records in real time | 🔜 **Integrations pending** |
| Assess Legal Reserve, APP, and applicable licenses from official data | 🔜 **Planned, subject to legal and technical validation** |
| Run continuous post-acquisition monitoring and alerts | 🔜 **Planned** |

### Data sources and integrity

| Data source | Role in the MVP | Data status |
| --- | --- | --- |
| **Esri World Imagery Wayback** | Historical imagery versions from 2014 onward | **Real imagery**; publication date does not necessarily equal capture date |
| **Landsat / USGS / NASA via Microsoft Planetary Computer** | Historical imagery from 1985–2013 and fallback/alternative imagery for other years | **Real 30 m imagery**; clouds and scan gaps may occur |
| **MapBiomas land cover** | Modeled vegetation and land-use changes in charts and reports | **Simulated**; no official MapBiomas data integration yet |
| **PRODES / INPE** | Example forest-clearing alerts | **Simulated** |
| **CAR / SICAR** | Illustrative land-registration status and discrepancies | **Simulated**; fictional identifiers |
| **IBAMA** | Example embargo records | **Simulated** |
| **INCRA / SIGEF / ownership history** | Illustrative title and historic activity records | **Simulated**; fictional names and records |
| **Brazil's Ministry of Labor (MTE)** | Illustrative labor-related risk indicators | **Simulated** |
| **United Nations SDGs** | Reference framework for positive practices | Real goals; association with fictional initiatives is illustrative |

**Do not treat a simulated alert as a real-world violation.** Similarly, an absence of alerts does not establish compliance. Official records and valid supporting documents must be reviewed before making a real-property decision.

## 5. Prototype walkthrough

1. Select one of the **four demonstration areas** in the left-hand panel.
2. Use the **historical land-cover timeline** to select a year and inspect imagery.
3. Switch between satellite-only, simulated coverage, and hybrid layers; adjust overlay transparency.
4. Choose the **comparison period** and **intended use**.
5. Review **Alerts and Indicators**, **Ownership & Activities**, and **Positive Practices & SDGs**.
6. Open **Relatório** (Report). The rules-based preview appears immediately.
7. Optionally select **Aprimorar com IA** (Enhance with AI). If the provider fails, the preview remains available.
8. Select **Exportar PDF** (Export PDF) to download a formatted A4 report containing the summary, findings, recommendations, and limitations.

The PDF identifies the analysis source and retains the demonstration disclaimer. Its last page includes the footer **“Inteligência Territorial na Amazônia” — “Gerado por usuário teste”**.

> The application interface currently uses **Brazilian Portuguese**. The English README is a separate, maintained document; switching README language does **not** translate the application itself.

## 6. Technical architecture

**Main stack:** React 19, TypeScript, TanStack Start, Vite, Tailwind CSS v4, Leaflet, Vitest, and jsPDF.

- **Frontend:** interactive maps, sample areas, historical comparisons, alerts, and reports.
- **Imagery service:** server-side logic resolves Esri Wayback or Landsat scenes and returns map-tile URLs.
- **Assessment engine:** deterministic risk rules provide evidence, sources, confidence levels, and distinctions between stated records and hypotheses.
- **Demonstration data:** fictional boundaries, land-cover models, registrations, and owner histories.
- **Optional AI:** server functions submit structured findings to the configured model, validate the response, and fall back to deterministic rules.
- **Report generation:** jsPDF creates a downloadable document locally in the user's browser from the displayed report.

Alert thresholds are **MVP heuristics**, not legally binding compliance criteria. **This version does not include user authentication or organization-level access control.**

### Project structure

~~~text
src/
  components/SatMap.tsx       # Leaflet map and overlays
  data/                       # sample areas and data-source catalog
  lib/                        # rules, simulations, reports, PDF, and server functions
  routes/index.tsx            # main user interface
  server/                     # imagery and AI integrations
  test/                       # automated tests
scripts/check-imagery.mjs     # real-tile diagnostic script
~~~

## 7. Run locally on Windows

**Requirements:** Node.js **22 LTS recommended** (the project declares Node >= 20.12 support), npm, Git, and internet access for real satellite imagery.

### Clone the repository

~~~cmd
git clone https://github.com/lhzin55/forest-trace-ai.git
cd forest-trace-ai
npm ci
npm run dev
~~~

Open **http://localhost:3000**, or the address shown by Vite.

### Update an existing installation

Open a terminal inside the project folder, check for local changes, and run:

~~~cmd
git status
git pull --ff-only origin main
npm ci
npm run dev
~~~

> If Git reports that a local change would be overwritten, **do not force the pull or delete files**. Save or review local changes first.

### Configure AI (optional)

The app works **without AI credentials**, because the rules-based report is always available. To enable AI services, create an environment file based on **.env.example**.

In Windows Command Prompt:

~~~cmd
copy .env.example .env
~~~

Example Azure OpenAI configuration:

~~~env
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_KEY=your-private-key
AZURE_OPENAI_DEPLOYMENT=your-deployment
~~~

**Never commit credentials to GitHub.** Keys belong on the server. For OpenAI configuration alternatives, see **src/server/ai.ts** and **.env.example**.

## 8. Quality checks

~~~cmd
npm run typecheck
npm run lint
npm run test
npm run build
npm run check:imagery -- 2010,2022
~~~

Imagery verification requires internet access and working external imagery providers. **Passing automated tests does not mean that all official integrations or legal assessments are complete.** GitHub Actions configuration lives in **.github/workflows/verificar-projeto.yml**.

## 9. Development roadmap

**Phase 1 — Demonstration MVP:** historical maps, fictional areas, deterministic alerts, AI fallback, timeline comparison, and PDF export. **Implemented.**

**Phase 2 — Trusted data and real auditing:** user-submitted property boundaries, authorized integrations with CAR, PRODES/MapBiomas, embargo and land-registration data, document ingestion, data provenance, access controls, and quality verification. **Planned.**

**Phase 3 — Assisted legal verification:** spatial checks for Legal Reserve and APP, applicable permit and document verification, expert-reviewed audit logic, and clear separation between missing evidence, risk indicators, and substantiated violations. **Planned.**

**Phase 4 — Post-acquisition monitoring:** recurring assessments, change notifications, permit-condition tracking, and comparative reports. **Planned.**

## 10. Intended differentiators

1. **Before the purchase:** surface risks and required evidence before a transaction or investment.
2. **After the purchase:** monitor environmental change and risks once integrations are available.
3. **Traceable reports:** show what was found, where, when, using which sources, and under which limitations.
4. **Responsible AI:** assist analysts without replacing evidence, competent authorities, or qualified professionals.
5. **Recognition of positive practices:** highlight restoration and responsible land management.

The long-term vision is to foster **transparency, compliance, and accountability**, reduce incentives for unlawful environmental practices, and support sustainable development.

### Alignment with the UN 2030 Agenda

- **SDG 15 — Life on Land:** conservation, ecosystem restoration, and action against land degradation.
- **SDG 13 — Climate Action:** support for forest-loss prevention and climate resilience.
- **SDG 12 — Responsible Consumption and Production:** transparency and due diligence across supply chains.
- **SDG 8 — Decent Work and Economic Growth:** consideration of socio-environmental and labor risks.

---

### Important notice

**Forest Trace AI is currently an educational/demonstration prototype.** Some property boundaries, owners, identifiers, and environmental records shown in the UI are **fictional**. It does not issue official legal or environmental opinions, replace site inspections, licensing, or certified professional audits, and it must not be used on its own to decide whether to buy, sell, or operate rural land.

**GitHub repository:** https://github.com/lhzin55/forest-trace-ai
