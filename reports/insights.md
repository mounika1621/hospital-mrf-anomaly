# Key Insights — Hospital MRF Payment Anomaly Detection (OH & PA Cohort)

> **Scope & Framing:** Computed directly from **16 verified real public OH & PA acute-care hospital MRFs** (12 OH, 4 PA; all CMS v3.0.0 covering `json`, `csv_wide`, and `csv_tall`), matched against official **FY 2026 CMS IPPS Table 5, Tables 1A–1E, and the Impact File** (`3,050,556` raw rows/items scanned → `8,771` target MS-DRG candidate rows reconciled). Hospitals are anonymized (`Hospital A`–`Hospital P`). **Every finding is a lead to investigate, never proof of overpayment or fraud.**

---

## Finding 1 — Systemic Percentage-in-Dollar-Field Errors Across All 4 PA Hospitals (`223` Rows)
- **Evidence:** In `Hospital M`, `Hospital N`, `Hospital O`, and `Hospital P` (all `csv_wide` v3.0.0), **`223` target MS-DRG rows** placed percentage values (e.g., `58.03`, `53.36`, `60.56`, `80.00`) directly into `negotiated_dollar` under `methodology = "Percent of Total Billed Charges"` — with **no full-stay `gross_charge` present**. An additional **`390` rows** carried `$0.01` placeholders annotated `"Not applicable to this payer"`.
- **Impact if uncleaned:** Raw median negotiated rates for Stroke (`064`) and Sepsis (`871`) collapsed to **`$71.47`** at `Hospital N` (initial wide-CSV pilot inspection) even though its historical `median_amount` allowed amounts were **`$17,071.70`** (`064`) and **`$15,598.46`** (`871`).
- **Root-cause hypothesis:** Vendor wide-CSV export mapping bug writing percent-of-charges contract parameters into the `negotiated_dollar` column and using `$0.01` as a sentinel for non-applicable plans.
- **Next check:** Reject from negotiated-rate comparisons (never guess missing gross charges) and flag as filing-quality defects alongside valid `median_amount` values.

## Finding 2 — Large Urban Flagship (`Hospital F`) Drives 27.5% of High Leads (`109 / 396`) at 2.5×–2.8× Medicare Ref
- **Evidence:** `Hospital F` (OH, Major Teaching, `1,016` beds, `csv_tall`) generates **`109` of `396` High-priority flags** and triggers `High (60/100)` hospital-DRG leads on 6 of 10 target MS-DRGs (`064`, `291`, `292`, `469`, `470`, `871`), sitting **`+45.9%` to `+73.5%` above wage-adjusted peer medians**:
  - DRG `470` (Joint Replacement): `$37,620.76` vs. peer median `$23,254.68` (`+68.0%`) and Medicare ref `$13,557.26` (**`2.78×`**)
  - DRG `871` (Sepsis w/ MCC): `$37,633.91` vs. peer median `$23,621.54` (`+65.4%`) and Medicare ref `$13,652.85` (**`2.76×`**)
  - DRG `469` (Joint Replacement w/ MCC): `$61,652.82` vs. peer median `$36,897.68` (`+73.5%`) and Medicare ref `$21,318.83` (**`2.89×`**)
- **Root-cause hypothesis:** Regional market leverage and quaternary academic overhead — **Medicare reference estimates intentionally exclude IME, DSH, and outlier payments**, so major teaching centers legitimately exceed base IPPS rates, though commercial negotiated dispersion (`5.9×`–`7.2×` P90/P10) warrants contract-level audit.
- **Next check:** Compare `Hospital F` specifically against other Major Teaching academic peers (`IME` / `operating_ccr = 0.240`) and examine payer-mix share in `median_amount`.

## Finding 3 — Negotiated-Rate Estimates Run 1.6×–2.5× Higher Than Actual v3.0 `median_amount` Allowed Amounts
- **Evidence:** Keeping negotiated rates and historical allowed amounts **strictly separated** reveals wide structural gaps:
  - `Hospital F`, DRG `470`: negotiated median **`$37,620.77`** vs. `median_amount` allowed **`$15,184.88`** (**`2.48×`**)
  - `Hospital F`, DRG `291`: negotiated median **`$22,536.94`** vs. `median_amount` allowed **`$11,110.03`** (**`2.03×`**)
  - `Hospital G`, DRG `064`: negotiated median **`$24,319.08`** vs. `median_amount` allowed **`$12,200.01`** (**`1.99×`**)
  - `Hospital D`, DRG `871`: negotiated median **`$18,641.85`** vs. `median_amount` allowed **`$10,033.50`** (**`1.86×`**)
- **Root-cause hypothesis:** Unweighted negotiated-rate tables include many small commercial plans, whereas actual historical `median_amount` reflects claim volume dominated by Medicare Advantage and Medicaid managed care — or discounts/edits applied at adjudication.
- **Next check:** Never blend the two measures; verify `count` (including censored `"1 through 10"` ranges) before interpreting a single payer's `median_amount`.

## Finding 4 — 56 Real Severity Inversions (Higher Severity Priced Below Lower Severity)
- **Evidence:** Across the exact same hospital, payer, plan, methodology, and measure, **`56` severity inversions** were detected — including **flat `case rate` contracts**:
  - `Hospital F` (OH), Aetna, `case rate`: DRG `291` (Heart Failure w/ MCC) = **`$10,454.98`**, **`-79.4%` below** DRG `292` (w/ CC) `[csv_row:1632504]`.
  - `Hospital P` (PA), Aetna Medicare, `case rate`: DRG `064` (Stroke w/ MCC) = **`$3,051.18`**, **`-56.2%` below** DRG `065` (w/ CC/tPA) `[csv_row:44|payer:Aetna|plan:Medicare]`.
  - In `median_amount` (`other` methodology): `Hospital C` Aetna `064` = `$3,106.83` (`-95.5%` vs `065`); `Hospital A` CareSource `291` = `$694.20` (`-92.9%` vs `292`).
- **Root-cause hypothesis:** For `case rate` contracts, stale carve-outs, grouper mismatches, or transposed rows during MRF generation. For `median_amount`, partial/transfer stays, short-stay outliers, or censored low-volume claims.
- **Next check:** Audit the paired source row references side-by-side (`reports/manual_review_sheet.csv`).

## Finding 5 — Extreme Within-Hospital Payer Spread (`5.9×`–`9.4×` P90/P10)
- **Evidence:** Within the exact same facility and MS-DRG, payers span nearly an order of magnitude:
  - `Hospital O` (PA, 82 beds), DRG `470` (`median_allowed_amount`): **`9.43×`** (`$7,192` P10 vs. `$67,830` P90)
  - `Hospital O`, DRG `871` (`negotiated_rate_estimate`): **`8.87×`** (`$14,624` P10 vs. `$129,767` P90)
  - `Hospital D` (OH, 13 beds), DRG `291` (`median_allowed_amount`): **`8.62×`** (`$2,292` P10 vs. `$19,763` P90)
  - `Hospital G` (OH, 138 beds), DRG `292` (`median_allowed_amount`): **`8.08×`** (`$913` P10 vs. `$7,374` P90)
- **Root-cause hypothesis:** High-end percent-of-charges contracts with uncapped stop-loss vs. low Medicaid/Medicare Advantage base rates, amplified at small-bed hospitals by low claim counts.
- **Next check:** Stratify by payer line of business (Commercial vs. Medicare Advantage vs. Medicaid) when payer plan labels permit.

## Finding 6 — Highest-Scoring Single Hospital-DRG Low Outlier: `Hospital O` DRG `469` (`65/100 High`)
- **Evidence:** `Hospital O` (PA, Small Non-Teaching, 82 beds) on `median_allowed_amount` for MS-DRG `469` (Major Joint Replacement w/ MCC) sits at **`$6,048.84`** — **`-73.5%` below** peer median (`$23,876.81`) and **`-71.4%` below** Medicare reference (`$21,153.74`), triggering `iqr_fence`, `medicare_ratio`, and `robust_z_log`.
- **Root-cause hypothesis:** Potential transfer/short-stay claim dilution or partial-component allowed amount at a small community facility without full tertiary joint-replacement case mix.
- **Next check:** Verify `count_raw` and payer notes in `Hospital O`'s wide CSV before drawing any pricing conclusion.

## Finding 7 — Small Rural-Adjacent Hospital (`Hospital J`) Exceeds Peer Allowed Amounts by `+68.6%` on DRG `470`
- **Evidence:** `Hospital J` (OH, 83 beds, highest `operating_ccr = 0.422` in the cohort — roughly **2×** urban systems at `~0.21`) triggers a **`High (60/100)`** flag on DRG `470` `median_allowed_amount`: **`$27,291.76`** vs. peer median `$17,180.79` (`+68.6%`) and Medicare ref `$13,279.46` (`2.06×`).
- **Root-cause hypothesis:** Higher unit fixed costs at lower-volume hospitals (reflected directly in its `0.422` HCRIS-derived operating CCR) and limited local competition can produce elevated commercial allowed amounts even relative to major urban teaching centers.

## Finding 8 — 30.3% of Candidate Rows Are Non-Comparable Algorithm Rows (`2,656 / 8,771`)
- **Evidence:** **`2,656` rows** (`30.3%` of all target MS-DRG candidate rows) carry `other`/algorithm methodology with **no `median_amount`**, making them un-auditable in dollar terms without guessing. Only `1,384` `other` rows supplied usable v3.0 `median_amount` values.
- **Validation Context:** Synthetic anomaly injection on a **copy** of the dataset achieved **`12/12` (`100.0%`) recall**. Threshold sensitivity sweeps shift total flags smoothly from **`1,474`** (*Stricter*) → **`2,303`** (*Baseline*) → **`2,859`** (*Relaxed*) → **`3,168`** (*Very Relaxed*). `36` stratified flags are staged in [manual_review_sheet.csv](file:///C:/Users/Madhumitha/.gemini/antigravity/scratch/hospital-mrf-anomaly/reports/manual_review_sheet.csv) with blank reviewer columns awaiting human audit.
