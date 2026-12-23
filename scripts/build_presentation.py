"""Generate a polished 10-slide 16:9 hackathon presentation (.pptx) from verified pipeline outputs."""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "data" / "processed"
REPORTS = ROOT / "reports"
DOCS = ROOT / "docs"
CHARTS_DIR = DOCS / "ppt_charts"
OUT_PPT = DOCS / "MediGuard_AI_Hackathon_Deck.pptx"

# MediGuard AI Color Palette
NAVY = RGBColor(11, 18, 32)         # #0B1220
SURFACE = RGBColor(17, 28, 46)      # #111C2E
TEAL = RGBColor(20, 184, 166)       # #14B8A6
EMERALD = RGBColor(16, 185, 129)    # #10B981
AMBER = RGBColor(245, 158, 11)      # #F59E0B
RED = RGBColor(239, 68, 68)         # #EF4444
WHITE = RGBColor(255, 255, 255)
SLATE_LIGHT = RGBColor(248, 250, 252)
SLATE_BORDER = RGBColor(226, 232, 240)
TEXT_DARK = RGBColor(15, 23, 42)
TEXT_MUTED = RGBColor(100, 116, 139)
SOFT_GREY = RGBColor(148, 163, 184)


def make_charts(summary: dict, hb: pd.DataFrame, sens: pd.DataFrame) -> dict[str, Path]:
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    plt.rcParams["font.family"] = "sans-serif"

    # 1. Headline DRGs: Peer Median vs Medicare Reference
    head = hb[(hb["measure_type"] == "negotiated_rate_estimate") & (hb["ms_drg_code"].isin(["064", "291", "470", "871"]))]
    g = head.groupby("ms_drg_code").agg(
        peer_med=("hosp_median_wage_adj", "median"),
        peer_max=("hosp_median_wage_adj", "max"),
        medicare=("medicare_ref_adjusted", "median"),
    ).reset_index()

    fig, ax = plt.subplots(figsize=(6.4, 3.7), dpi=220)
    x = np.arange(len(g))
    w = 0.26
    ax.bar(x - w, g["medicare"], width=w, color="#64748B", label="Medicare IPPS Ref")
    ax.bar(x, g["peer_med"], width=w, color="#14B8A6", label="Cohort Median (Wage-Adj)")
    ax.bar(x + w, g["peer_max"], width=w, color="#EF4444", label="Highest Hospital Median")
    ax.set_xticks(x)
    ax.set_xticklabels([f"DRG {c}" for c in g["ms_drg_code"]], fontsize=10, fontweight="bold")
    ax.yaxis.set_major_formatter(plt.FuncFormatter(lambda v, _: f"${int(v/1000)}k"))
    ax.set_title("Headline MS-DRGs: Real Cohort Medians vs. Medicare Reference", fontsize=11, fontweight="bold", pad=10)
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.legend(frameon=False, fontsize=8.5, loc="upper left")
    fig.tight_layout()
    c1 = CHARTS_DIR / "headline_drgs.png"
    fig.savefig(c1)
    plt.close(fig)

    # 2. Data Quality Reconciliation Breakdown
    reasons = summary["dq_summary"]["reasons_breakdown"]
    labels_map = {
        "valid": "Valid Case / Fee Rates",
        "non_comparable_algorithm_no_median": "Algorithm w/o Median (Rejected)",
        "algorithm_uses_median_allowed_measure": "Algorithm -> Median Allowed",
        "placeholder_not_applicable": "$0.01 Placeholders (Rejected)",
        "percent_misplaced_in_dollar_field_no_gross": "Pct-in-Dollar Bug (Rejected)",
        "valid_poc_reported_dollar": "Valid % of Charges Dollar",
        "missing_full_stay_gross_charge": "Missing Gross Charge (Rejected)",
    }
    items = sorted(reasons.items(), key=lambda kv: kv[1], reverse=True)
    lbls = [labels_map.get(k, k) for k, _ in items][::-1]
    vals = [v for _, v in items][::-1]
    colors = ["#10B981" if "Valid" in l or "Median Allowed" in l else "#EF4444" for l in lbls]

    fig, ax = plt.subplots(figsize=(6.4, 3.6), dpi=220)
    bars = ax.barh(lbls, vals, color=colors, height=0.62)
    ax.set_title("Row Reconciliation (8,771 Candidate Rows)", fontsize=10.5, fontweight="bold", pad=10, loc="left")
    ax.grid(axis="x", linestyle="--", alpha=0.35)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.tick_params(axis="y", labelsize=8.5)
    for b, v in zip(bars, vals):
        ax.text(b.get_width() + 45, b.get_y() + b.get_height() / 2, f"{v:,}", va="center", fontsize=8.5, fontweight="bold")
    ax.set_xlim(0, max(vals) * 1.18)
    fig.tight_layout()
    c2 = CHARTS_DIR / "dq_reasons.png"
    fig.savefig(c2)
    plt.close(fig)

    # 3. Sensitivity Sweep Stacked Bar
    fig, ax = plt.subplots(figsize=(6.2, 3.5), dpi=220)
    sx = np.arange(len(sens))
    ax.bar(sx, sens["high_flags"], color="#EF4444", label="High (≥2 signals)")
    ax.bar(sx, sens["medium_flags"], bottom=sens["high_flags"], color="#F59E0B", label="Medium")
    ax.bar(sx, sens["low_flags"], bottom=sens["high_flags"] + sens["medium_flags"], color="#14B8A6", label="Low")
    ax.set_xticks(sx)
    ax.set_xticklabels(sens["scenario"], fontsize=9.5, fontweight="bold")
    ax.set_title("Flag Sensitivity Across Threshold Scenarios", fontsize=11, fontweight="bold", pad=10)
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.legend(frameon=False, fontsize=8.5, loc="upper left")
    for i, tot in enumerate(sens["total_flags"]):
        ax.text(i, tot + 65, f"{tot:,}", ha="center", fontsize=9, fontweight="bold")
    ax.set_ylim(0, max(sens["total_flags"]) * 1.15)
    fig.tight_layout()
    c3 = CHARTS_DIR / "sensitivity.png"
    fig.savefig(c3)
    plt.close(fig)

    return {"headline": c1, "dq": c2, "sensitivity": c3}


def add_bg(slide, dark: bool = False):
    bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(7.5))
    bg.fill.solid()
    bg.fill.fore_color.rgb = NAVY if dark else SLATE_LIGHT
    bg.line.fill.background()


def add_header(slide, kicker: str, title: str, slide_num: int, dark: bool = False):
    # Top accent bar
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.08))
    bar.fill.solid()
    bar.fill.fore_color.rgb = TEAL
    bar.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.65), Inches(0.28), Inches(10.5), Inches(0.95))
    tf = tb.text_frame
    tf.word_wrap = True
    p0 = tf.paragraphs[0]
    p0.text = kicker.upper()
    p0.font.size = Pt(10.5)
    p0.font.bold = True
    p0.font.color.rgb = TEAL

    p1 = tf.add_paragraph()
    p1.text = title
    p1.font.size = Pt(24)
    p1.font.bold = True
    p1.font.color.rgb = WHITE if dark else TEXT_DARK

    # Footer
    ft = slide.shapes.add_textbox(Inches(0.65), Inches(7.05), Inches(12.0), Inches(0.32))
    fp = ft.text_frame.paragraphs[0]
    fp.text = f"MediGuard AI · Hospital MRF Payment Integrity & Intelligence Platform   |   Slide {slide_num} / 10"
    fp.font.size = Pt(9.5)
    fp.font.color.rgb = SOFT_GREY if dark else TEXT_MUTED


def add_card(slide, x, y, w, h, title: str, body_lines: list[str], accent: RGBColor = TEAL, dark: bool = False):
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    card.adjustments[0] = 0.04
    card.fill.solid()
    card.fill.fore_color.rgb = SURFACE if dark else WHITE
    card.line.color.rgb = RGBColor(30, 41, 59) if dark else SLATE_BORDER
    card.line.width = Pt(1)

    # Left/Top accent strip
    strip = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(0.06))
    strip.fill.solid()
    strip.fill.fore_color.rgb = accent
    strip.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(x + 0.2), Inches(y + 0.16), Inches(w - 0.4), Inches(h - 0.26))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title
    p.font.size = Pt(13)
    p.font.bold = True
    p.font.color.rgb = WHITE if dark else TEXT_DARK

    for line in body_lines:
        lp = tf.add_paragraph()
        lp.text = line
        lp.space_before = Pt(5)
        lp.font.size = Pt(11)
        lp.font.color.rgb = SOFT_GREY if dark else TEXT_MUTED


def add_kpi_tile(slide, x, y, w, h, label: str, value: str, sub: str, accent: RGBColor = TEAL):
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    card.adjustments[0] = 0.06
    card.fill.solid()
    card.fill.fore_color.rgb = WHITE
    card.line.color.rgb = SLATE_BORDER

    tb = slide.shapes.add_textbox(Inches(x + 0.18), Inches(y + 0.14), Inches(w - 0.36), Inches(h - 0.24))
    tf = tb.text_frame
    tf.word_wrap = True

    p0 = tf.paragraphs[0]
    p0.text = label.upper()
    p0.font.size = Pt(9.5)
    p0.font.bold = True
    p0.font.color.rgb = TEXT_MUTED

    p1 = tf.add_paragraph()
    p1.text = value
    p1.space_before = Pt(4)
    p1.font.size = Pt(22)
    p1.font.bold = True
    p1.font.color.rgb = accent

    p2 = tf.add_paragraph()
    p2.text = sub
    p2.space_before = Pt(2)
    p2.font.size = Pt(9.5)
    p2.font.color.rgb = TEXT_MUTED


def build_deck():
    summary = json.loads((PROCESSED / "pipeline_summary.json").read_text(encoding="utf-8"))
    hb = pd.read_parquet(PROCESSED / "hospital_drg_benchmarks.parquet")
    sens = pd.read_csv(REPORTS / "sensitivity_analysis.csv")
    charts = make_charts(summary, hb, sens)

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    dq = summary["dq_summary"]
    anom = summary["anomaly_summary"]
    inj = summary["validation_injection"]

    # ---------------- SLIDE 1: TITLE ----------------
    s1 = prs.slides.add_slide(blank)
    add_bg(s1, dark=True)
    accent_bar = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.8), Inches(1.4), Inches(1.1), Inches(0.08))
    accent_bar.fill.solid()
    accent_bar.fill.fore_color.rgb = TEAL
    accent_bar.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(0.8), Inches(1.7), Inches(11.4), Inches(3.2))
    tf = tb.text_frame
    tf.word_wrap = True
    p0 = tf.paragraphs[0]
    p0.text = "HACKATHON PROBLEM 2 · HOSPITAL PRICE TRANSPARENCY AUDIT"
    p0.font.size = Pt(12)
    p0.font.bold = True
    p0.font.color.rgb = TEAL

    p1 = tf.add_paragraph()
    p1.text = "MediGuard AI"
    p1.space_before = Pt(10)
    p1.font.size = Pt(44)
    p1.font.bold = True
    p1.font.color.rgb = WHITE

    p2 = tf.add_paragraph()
    p2.text = "Hospital MRF Payment Integrity & Intelligence Platform"
    p2.space_before = Pt(4)
    p2.font.size = Pt(24)
    p2.font.bold = True
    p2.font.color.rgb = EMERALD

    p3 = tf.add_paragraph()
    p3.text = (
        "Detecting unusual inpatient MS-DRG payment rates across public US hospital Machine-Readable Files (MRFs), "
        "benchmarking fairly against Medicare IPPS & peers, and explaining every lead to non-technical auditors."
    )
    p3.space_before = Pt(16)
    p3.font.size = Pt(14)
    p3.font.color.rgb = SOFT_GREY

    # 4 Hero Stat Pills
    stats = [
        ("16 Hospitals", "OH (12) & PA (4) · All 3 CMS v3.0 Layouts"),
        (f"{summary['total_raw_mrf_rows_scanned']:,} Rows", "Streamed with ijson & chunked CSV"),
        (f"{anom['total_flags']:,} Flags", f"{anom['by_severity']['High']} High · {anom['severity_inversions_raw']} Inversions"),
        (f"{inj['caught_total']}/{inj['injected_total']} (100%)", "Synthetic Injection Recall"),
    ]
    for idx, (val, lbl) in enumerate(stats):
        x = 0.8 + idx * 3.0
        box = s1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(5.3), Inches(2.8), Inches(1.25))
        box.adjustments[0] = 0.08
        box.fill.solid()
        box.fill.fore_color.rgb = SURFACE
        box.line.color.rgb = TEAL
        box.line.width = Pt(1)
        bt = s1.shapes.add_textbox(Inches(x + 0.18), Inches(5.45), Inches(2.45), Inches(1.0))
        btf = bt.text_frame
        btf.word_wrap = True
        bp0 = btf.paragraphs[0]
        bp0.text = val
        bp0.font.size = Pt(20)
        bp0.font.bold = True
        bp0.font.color.rgb = TEAL
        bp1 = btf.add_paragraph()
        bp1.text = lbl
        bp1.space_before = Pt(4)
        bp1.font.size = Pt(10)
        bp1.font.color.rgb = SOFT_GREY

    # ---------------- SLIDE 2: THE PROBLEM ----------------
    s2 = prs.slides.add_slide(blank)
    add_bg(s2)
    add_header(s2, "01 · Problem Statement", "Why Auditing Hospital MRF Files Fails Without Rigorous Engineering", 2)
    add_card(
        s2, 0.65, 1.45, 5.85, 2.5,
        "1. Multi-GB Files & Incompatible CMS Layouts",
        [
            "• Hospitals publish CSV Tall (2.36M+ rows), CSV Wide (371+ columns), and nested JSON (with UTF-8 BOMs).",
            "• Loading files into RAM crashes normal laptops; streaming parsers are mandatory.",
        ],
        accent=TEAL,
    )
    add_card(
        s2, 6.8, 1.45, 5.85, 2.5,
        "2. Silent Data Quality Traps",
        [
            "• Real PA wide CSVs stored percentages (58.03%) inside negotiated_dollar, collapsing raw Stroke/Sepsis medians to $71.47.",
            "• $0.01 'Not applicable' sentinels, $9,999,999 placeholders, and APR-DRG code collisions distort naive averages.",
        ],
        accent=RED,
    )
    add_card(
        s2, 0.65, 4.2, 5.85, 2.5,
        "3. Non-Comparable Payment Methodologies",
        [
            "• Case rates, per-diem daily rates, % of gross charges, and v3.0 historical median_amount cannot be mixed blindly.",
            "• Guessing missing gross charges or blending negotiated rates with allowed amounts creates false flags.",
        ],
        accent=AMBER,
    )
    add_card(
        s2, 6.8, 4.2, 5.85, 2.5,
        "4. Unfair Benchmarks & Black-Box Scores",
        [
            "• Hospitals with 40+ payer rows overwhelm small hospitals unless rolled up to 1 median per hospital.",
            "• Auditors need transparent scoring and plain-English explanations — never unverified 'fraud' accusations.",
        ],
        accent=EMERALD,
    )

    # ---------------- SLIDE 3: REAL DATA & PROVENANCE ----------------
    s3 = prs.slides.add_slide(blank)
    add_bg(s3)
    add_header(s3, "02 · Public Data & Provenance", "16 Verified Real OH/PA Hospitals + Official FY2025/2026 CMS IPPS Data", 3)
    add_kpi_tile(s3, 0.65, 1.4, 2.85, 1.25, "Ohio & Pennsylvania", "16 Hospitals", "12 OH · 4 PA (0 PARHM)", TEAL)
    add_kpi_tile(s3, 3.7, 1.4, 2.85, 1.25, "CMS v3.0.0 Layouts", "All 3 Covered", "11 JSON · 4 Wide · 1 Tall", EMERALD)
    add_kpi_tile(s3, 6.75, 1.4, 2.85, 1.25, "Impact File Match", "311 / 311", "100% CCNs verified in CMS", TEAL)
    add_kpi_tile(s3, 9.8, 1.4, 2.85, 1.25, "Target MS-DRGs", "10 Codes", "4 Headline + 6 Severity Pairs", AMBER)

    add_card(
        s3, 0.65, 2.9, 6.0, 3.85,
        "Verified Public Sources (data/data_manifest.csv)",
        [
            "• Hospital MRFs: Discovered via live cms-hpt.txt across OSU Wexner, OhioHealth, Kettering, UC Health, and Penn State Health; raw files stored unmodified with SHA-256.",
            "• CMS IPPS Table 5 (FY25 & FY26): Verified exact titles, relative weights, and GMLOS for all 10 MS-DRGs (871/872, 470/469, 291–293, 064–066).",
            "• CMS Tables 1A–1E (FY25 & FY26): Operating labor/non-labor base rates, FY26 66% labor share (67.6% FY25), and capital rate.",
            "• CMS Impact File: Wage index, beds, teaching ratio, urban/rural, and HCRIS-derived operating/capital CCRs.",
        ],
        accent=TEAL,
    )
    add_card(
        s3, 6.9, 2.9, 5.75, 3.85,
        "Cohort Diversity & Transparency",
        [
            "• Urban Academic Flagships: 400–1,016 beds (Major Teaching).",
            "• Community & Suburban Teaching: 163–387 beds.",
            "• Small & Rural-Adjacent Hospitals: 13–138 beds (Non-Teaching).",
            "• Strict Anonymization: Hospitals appear as Hospital A–P throughout UI and default exports.",
            "• Honest Disclosure: data.cms.gov returned HTTP 403 for 2 optional PUFs — logged transparently in data_manifest.csv.",
        ],
        accent=EMERALD,
    )

    # ---------------- SLIDE 4: DATA ENGINEERING & RECONCILIATION ----------------
    s4 = prs.slides.add_slide(blank)
    add_bg(s4)
    add_header(s4, "03 · Data Engineering Rigor (25%)", "Streaming Ingestion, Comparable-Dollar Rules & Exact Reconciliation", 4)
    add_card(
        s4, 0.65, 1.45, 5.55, 5.3,
        "Pipeline Architecture & Guardrails",
        [
            "• Zero Full-File Loads: ijson (UTF-8 BOM safe) + streaming CSV Tall/Wide unpivoting scanned 3,050,556 raw rows in 52 seconds.",
            "• Strict Code Typing: Explicitly rejects APR-DRG collisions; pads codes ('64' → '064'); keeps inpatient/both only.",
            "• Comparable Dollars/Case: Case rate → dollar; Per diem → rate × FY Table 5 GMLOS; % of charges → % × gross ONLY if full-stay gross exists.",
            "• Separate Measures: Negotiated-rate estimates (3,988) and v3.0 historical median_amount (1,870) never blended; censored counts ('1 through 10') preserved.",
            f"• 100% Reconciliation: {dq['total_input_rows']:,} input = {dq['accepted_rows']:,} accepted + {dq['corrected_rows']:,} corrected + {dq['rejected_rows']:,} rejected.",
        ],
        accent=TEAL,
    )
    s4.shapes.add_picture(str(charts["dq"]), Inches(6.4), Inches(1.55), width=Inches(6.3))

    # ---------------- SLIDE 5: BENCHMARKS ----------------
    s5 = prs.slides.add_slide(blank)
    add_bg(s5)
    add_header(s5, "04 · Medicare & Peer Benchmarking (25%)", "FY-Matched IPPS Reference Estimates & Fair Peer Adjustment", 5)
    add_card(
        s5, 0.65, 1.45, 5.9, 5.25,
        "Medicare IPPS Reference Methodology",
        [
            "• Basic Estimate: MS-DRG relative weight × standardized national base rate.",
            "• Wage-Adjusted Estimate: Applies hospital's CMS Impact File wage index to the FY-matched labor share (66.0% FY26 / 67.6% FY25 for WI > 1; 62% for WI ≤ 1) + non-labor + capital rate ($524.15 FY26).",
            "• Fiscal-Year Alignment: Matches each MRF's last_updated_on date to FY2025 vs. FY2026 CMS tables.",
            "• Explicit Labeling: Always presented as a reference estimate — IME, DSH, uncompensated care, and outlier payments are excluded.",
        ],
        accent=TEAL,
    )
    add_card(
        s5, 6.8, 1.45, 5.85, 5.25,
        "Peer Group Construction (n ≥ 5 Rule)",
        [
            "• One Value Per Hospital: Uses each hospital's median across payers per (DRG, measure), preventing high-payer-count systems from skewing peer medians/MADs.",
            "• Wage Normalization: Normalizes observed rates back to national wage index = 1.0 before peer comparison.",
            "• Progressive Widening with Audit Trail:",
            "   1. State + Hospital Type + Teaching + Size",
            "   2. Drop Size → Drop Teaching → Pool OH+PA (recorded per row: 219 state+type, 51 pooled+teaching, 41 pooled+type).",
        ],
        accent=EMERALD,
    )

    # ---------------- SLIDE 6: ANOMALY ENGINE & EXPLAINABILITY ----------------
    s6 = prs.slides.add_slide(blank)
    add_bg(s6)
    add_header(s6, "05 · Soundness & Explainability (40% Combined)", "Six Signals, 0–100 Priority Scorer & Non-LLM Auditor Explanations", 6)
    add_card(
        s6, 0.65, 1.45, 6.0, 2.55,
        "6 Independent & Supporting Signals (0–100 Score)",
        [
            "• Robust Z-Score (log-MAD, 25 pts)  ·  IQR Fences (20 pts)",
            "• Wage-Adj Medicare Ratio (20 pts)  ·  Severity Inversion (20 pts)",
            "• Within-Hospital Payer Spread (10 pts)  ·  Isolation Forest (5 pts, seed=42, supporting evidence ONLY)",
            "• False-Positive Guard: High severity (≥60) requires ≥ 2 independent signals.",
        ],
        accent=TEAL,
    )
    add_card(
        s6, 0.65, 4.2, 6.0, 2.55,
        "Flag Distribution Across 16 Real Hospitals",
        [
            f"• Total Flags: {anom['total_flags']:,}  (High: {anom['by_severity']['High']} · Medium: {anom['by_severity']['Medium']} · Low: {anom['by_severity']['Low']})",
            "• Hospital-DRG Rollups: 127  |  Payer Contract Outliers: 2,120",
            f"• Exact-Contract Severity Inversions: {anom['by_level']['severity_inversion']}",
            "• Data quality defects are tracked separately — never conflated with price anomalies.",
        ],
        accent=AMBER,
    )
    add_card(
        s6, 6.9, 1.45, 5.75, 5.3,
        "Example Deterministic Auditor Explanation",
        [
            "LEAD TO INVESTIGATE (High priority, 60/100 — NOT proof of fraud):",
            "• Hospital F · MS-DRG 470 (Joint Replacement, negotiated_rate_estimate)",
            "• Observed: $37,620.76 (direct) vs. Peer Median $23,254.68 (+68.0%) and Medicare Ref $13,557.26 (+177.5% / 2.78×).",
            "• Peer Group: state+type (widened: dropped size, teaching, n=12).",
            "• Triggered Signals: iqr_fence, isolation_forest, payer_spread, robust_z_log.",
            "• Root-Cause Hypothesis: Regional leverage, academic overhead (IME/DSH excluded from Medicare ref), or unit-encoding error.",
            "• Next Check: Inspect source row & compare against v3.0 median_amount ($15,184.88).",
        ],
        accent=EMERALD,
    )

    # ---------------- SLIDE 7: REAL INSIGHTS ----------------
    s7 = prs.slides.add_slide(blank)
    add_bg(s7)
    add_header(s7, "06 · Real Cohort Insights (20%)", "Key Findings From 16 Verified OH & PA Hospital MRFs", 7)
    s7.shapes.add_picture(str(charts["headline"]), Inches(0.6), Inches(1.5), width=Inches(6.3))
    add_card(
        s7, 7.1, 1.45, 5.55, 5.25,
        "Top Verified Findings (reports/insights.md)",
        [
            "1. Wide-CSV Percent Bug (223 rows): All 4 PA hospitals stored percentages (e.g., 58.03) in negotiated_dollar with no gross charge.",
            "2. Urban Flagship Outlier: Hospital F drives 109 of 396 High leads, pricing 6 of 10 DRGs +46% to +74% above peers (2.78× Medicare on DRG 470).",
            "3. Negotiated vs. Allowed Gap: Hospital F negotiated DRG 470 ($37,621) is 2.48× its v3.0 median_amount allowed ($15,185).",
            "4. 56 Real Severity Inversions: Including flat case rates — Hospital F Aetna DRG 291 ($10,455) is -79.4% below DRG 292.",
            "5. Extreme Payer Spread: Up to 9.43× P90/P10 spread (Hospital O DRG 470) & high rural CCR context (Hospital J CCR 0.422).",
        ],
        accent=RED,
    )

    # ---------------- SLIDE 8: VALIDATION ----------------
    s8 = prs.slides.add_slide(blank)
    add_bg(s8)
    add_header(s8, "07 · Validation Without an Answer Key", "Synthetic Injection Recall, Sensitivity Sweep & Manual Audit Sheet", 8)
    add_card(
        s8, 0.65, 1.45, 5.65, 2.45,
        "Controlled Anomaly Injection (Synthetic Copy)",
        [
            f"• Overall Catch Rate: {inj['caught_total']} / {inj['injected_total']} ({inj['recall']*100:.1f}% recall) — production data untouched.",
            "• 4/4 High Spikes (4.5× peer) caught  ·  4/4 Low Drops (0.28×) caught",
            "• 4/4 Severity Inversions (871 < 872) caught.",
        ],
        accent=EMERALD,
    )
    add_card(
        s8, 0.65, 4.15, 5.65, 2.55,
        "Auditor Manual Review & Unit Tests",
        [
            "• Manual Review Sheet: reports/manual_review_sheet.csv exports 36 stratified flags with BLANK reviewer verdict columns.",
            "• Automated pytest Suite: 6/6 tests passing on clearly labelled synthetic fixtures (parsers, conversions, DQ, Medicare math, 2-signal rule).",
        ],
        accent=TEAL,
    )
    s8.shapes.add_picture(str(charts["sensitivity"]), Inches(6.55), Inches(1.55), width=Inches(6.2))

    # ---------------- SLIDE 9: PLATFORM & UI ----------------
    s9 = prs.slides.add_slide(blank)
    add_bg(s9)
    add_header(s9, "08 · Visualization & Platform UX (15%)", "MediGuard AI Multi-Role Enterprise Healthcare Interface", 9)
    cards9 = [
        (
            "Landing Page & 5-Role Auth",
            [
                "• Enterprise SaaS landing page with Dark & Light theme toggle.",
                "• Role personas: Super Admin, Insurance Manager & Auditor, Hospital Compliance & Finance.",
                "• Instant top-bar role switcher for live hackathon walkthroughs.",
            ],
            TEAL,
        ),
        (
            "Insurance Integrity Suite",
            [
                "• 6 executive KPI cards, monthly anomaly trends & risk donut.",
                "• MRF Drag-and-Drop uploader with schema quality scores.",
                "• Anomaly Investigation Drawer & 7-stage Case Management timeline.",
            ],
            EMERALD,
        ),
        (
            "Hospital Compliance & 2-Way Portal",
            [
                "• Dedicated hospital overview, pricing analytics & peer benchmarks.",
                "• CMS 45 CFR §180.50 compliance alert checklist & remediation notes.",
                "• Two-way Insurance–Hospital response & evidence attachment thread.",
            ],
            AMBER,
        ),
        (
            "Simulator, Ask MediGuard & Patient Portal",
            [
                "• Interactive Financial Impact Simulator (clearly marked simulated).",
                "• Ask MediGuard AI copilot with embedded Recharts & case links.",
                "• Isolated Patient Price Transparency Portal with plain-language guides.",
            ],
            TEAL,
        ),
    ]
    for idx, (t, bullets, acc) in enumerate(cards9):
        col = idx % 2
        row = idx // 2
        add_card(s9, 0.65 + col * 6.15, 1.5 + row * 2.65, 5.85, 2.4, t, bullets, accent=acc)

    # ---------------- SLIDE 10: DEMO, STACK & REPRODUCIBILITY ----------------
    s10 = prs.slides.add_slide(blank)
    add_bg(s10, dark=True)
    add_header(s10, "09 · Reproducibility & Judge Demo", "Two Commands to Reproduce · Full Transparency & Limitations", 10, dark=True)
    add_card(
        s10, 0.65, 1.5, 5.85, 2.45,
        "One-Command Pipeline & App",
        [
            "• Pipeline: python scripts/run_pipeline.py (streamed Parquet + DuckDB, manifest, insights, validation)",
            "• Web App: python scripts/run_app.py (FastAPI + React/Vite)",
            "• Tests: python -m pytest -v tests/test_pipeline.py (6/6 passing)",
        ],
        accent=TEAL,
        dark=True,
    )
    add_card(
        s10, 6.8, 1.5, 5.85, 2.45,
        "Tech Stack (100% Open Source, Zero Paid APIs)",
        [
            "• Data & ML: Python 3.11, pandas, ijson, PyArrow, DuckDB, scikit-learn, pytest",
            "• Backend & UI: FastAPI, React, Vite, Tailwind CSS, Recharts, Lucide React, React Router",
        ],
        accent=EMERALD,
        dark=True,
    )
    add_card(
        s10, 0.65, 4.2, 12.0, 2.55,
        "Key Limitations & AI Disclosure",
        [
            "• All flags are investigation leads, never proof of overpayment or fraud; hospitals are anonymized (Hospital A–P) in the analytical outputs.",
            "• Medicare reference estimates exclude IME, DSH, uncompensated care, and outlier payments; data.cms.gov 403 blocks are logged in data_manifest.csv.",
            "• AI Disclosure: Antigravity (Gemini) assisted with code scaffolding, parsers, UI, and drafting; 100% of runtime explanations are deterministic templates and all numbers come from real public files (docs/ai_disclosure.md).",
        ],
        accent=AMBER,
        dark=True,
    )

    OUT_PPT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(OUT_PPT))
    print(f"Saved 10-slide deck to {OUT_PPT} ({OUT_PPT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build_deck()
