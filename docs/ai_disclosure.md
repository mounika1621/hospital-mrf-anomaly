# Disclosure of AI Tool Usage

In accordance with hackathon transparency guidelines, this document discloses how AI assistance was used in building **Hospital MRF Payment Anomaly Detection**.

## Tools Used
- **Antigravity (AI coding assistant, powered by Gemini Helium)** — used under human review and approval for workspace scaffolding, code authoring, documentation drafting, and interactive verification.

## Where AI Was Used
1. **Architecture & Planning:** Drafting the 7-phase implementation plan and repository layout (Phase 1, human-approved before coding).
2. **Source Discovery & Parsing Code:** Writing Python scripts to fetch official CMS specifications (`CMSgov/hospital-price-transparency`), download official CMS IPPS FY 2025/FY 2026 ZIPs, inspect live hospital `cms-hpt.txt` files, and build streaming parsers for CSV Tall, CSV Wide, and JSON v2.x/v3.0 layouts.
3. **Normalization, Benchmarking & Anomaly Engine:** Writing deterministic Python/pandas/DuckDB/scikit-learn code implementing comparable-dollar conversions, data quality reconciliation, Medicare IPPS reference calculations, peer-group widening (`n ≥ 5`), 6 anomaly signals, configurable 0–100 priority scoring, and non-LLM template explanations.
4. **Tests & Frontend/Backend Code:** Writing `pytest` tests (clearly labelled synthetic fixtures only), FastAPI read-only endpoints, and the React/Vite/Tailwind/Recharts 4-page dashboard.
5. **Documentation & Draft Findings:** Drafting `README.md`, `docs/demo_script.md`, and `reports/insights.md` using **only actual computed pipeline outputs** from downloaded real public CMS and hospital MRF files.

## Where AI Was **NOT** Used
- **No fabricated data, rates, weights, URLs, or results.** Every payment rate, DRG weight, GMLOS, wage index, CCR, file size, and SHA-256 hash comes directly from official downloaded public files.
- **No LLM inside the runtime anomaly explanation engine.** Every flag explanation is 100% deterministic and template-based from computed metrics.
- **No automated filling of the manual audit review sheet.** `reports/manual_review_sheet.csv` leaves all human verdict columns blank for the team/judges to verify against source files.
- **No bypass of access controls.** When `data.cms.gov` returned HTTP 403 to automated requests, it was logged transparently in `data/data_manifest.csv` and disclosed in the UI and README.
