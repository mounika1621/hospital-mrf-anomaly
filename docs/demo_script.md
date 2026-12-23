# 5-Minute Demo Script — Hospital MRF Payment Anomaly Detection

> **Core Message:** Hospitals publish messy, multi-GB price files in incompatible layouts. We turn raw public MRFs into reproducible, auditor-ready **leads to investigate** — never claims of fraud.

## 0:00 – 0:45 | Problem & Framing (Overview Page)
- Open `http://127.0.0.1:5173` on the **Overview** page.
- Point out the KPI row: real OH & PA hospitals spanning **all 3 CMS v3.0.0 layouts** (CSV Tall, CSV Wide, JSON), millions of raw rows streamed without loading multi-GB files into RAM, exact reconciliation count, and High-priority leads requiring ≥ 2 independent signals.
- Emphasize privacy & tone: **Hospital A, B, …** anonymized everywhere; every flag is a **lead to investigate**.

## 0:45 – 1:45 | Data Engineering Rigor (Data Quality & Method Page)
- Click **Data Quality & Method** in the navy sidebar.
- Highlight the exact reconciliation invariant: `total_input = accepted + corrected + rejected` (never silently dropping rows).
- Spotlight real-world bugs we caught:
  - **Percent-in-dollar-field bug:** Hospitals encoding `58.03%` inside `negotiated_dollar` under `Percent of Total Billed Charges`, dragging raw uncleaned medians for Stroke (`064`) / Sepsis (`871`) down to ~$71!
  - **`$0.01` placeholders** labelled `"Not applicable to this payer"`.
  - **APR-DRG vs. MS-DRG collision guard** so overlapping numeric codes never mix.
  - **UTF-8 BOM** in hospital JSON and stripped leading zeros (`64` → `064`).
  - **v3.0 `count` censorship** (`"1 through 10"`) preserved verbatim, and `median_amount` kept strictly **separate** from negotiated-rate estimates.

## 1:45 – 3:00 | Benchmarking & Visual Storytelling (DRG Explorer Page)
- Click **DRG Explorer**.
- Select headline DRG **`871`** (Sepsis w/ MCC) and **`470`** (Joint Replacement w/o MCC).
- Point to the **dashed teal Medicare reference line** (FY-matched IPPS wage-adjusted estimate, explicitly noting IME/DSH/outliers excluded) and explain why we use **one median per hospital** so big-payer-count hospitals don't skew peers.
- Switch **Measure** from *Negotiated Rate Estimate* to *v3.0 Median Allowed Amount* to show the real gap between contracted rates and historical allowed amounts — kept separate, never blended!
- Hover points on the **payer-contract strip plot** to show within-hospital payer spread.

## 3:00 – 4:15 | Explainable Flags & Auditability (Flags Page)
- Click **Flags**.
- Filter by `High` severity and/or `Severity Inversion` (higher-severity DRG priced below lower-severity DRG for the exact same hospital, payer, plan, and methodology!).
- Click a flag to open the right-hand **Detail Panel**:
  - Read the **deterministic non-LLM template explanation** (observed value, peer median, Medicare ref, % diff, peer group & `n`, whether estimated, root-cause hypothesis, what to check next).
  - Show the **0–100 priority score breakdown** (transparent weights; Isolation Forest is supporting-only and worth 5 pts).
  - Point to the **exact `source_file` and `source_row_ref`** (`csv_row:...` or `json_item:...`) so an auditor can verify in seconds.
- Click **Export Anonymized CSV**.

## 4:15 – 5:00 | Validation & Reproducibility
- Return briefly to **Data Quality & Method**:
  - Show the **Anomaly Injection test** (synthetic copy only; production untouched) recall score.
  - Show the **Threshold Sensitivity chart** (Stricter → Very Relaxed).
  - Mention `reports/manual_review_sheet.csv` (36 stratified flags with **blank** reviewer verdict columns for auditors to verify against raw files) and `data/data_manifest.csv` (SHA-256 provenance).
- Close with reproducibility: **one command** to run the pipeline (`python scripts/run_pipeline.py`), **one command** to run the app (`python scripts/run_app.py`), and passing `pytest` tests.
