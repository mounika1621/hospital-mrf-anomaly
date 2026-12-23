"""Phase 5: Validation without an answer key.

1. Controlled anomaly injection on a COPY of real data (clearly labelled synthetic injections).
2. Threshold sensitivity table showing how flag counts vary across parameter choices.
3. Stratified sample of >= 30 flags exported to reports/manual_review_sheet.csv
   with BLANK human reviewer columns (never filled by the AI!).
"""
from __future__ import annotations

import copy
import json
from pathlib import Path

import numpy as np
import pandas as pd

from pipeline.anomaly.engine import detect_anomalies, load_scoring_config


def run_injection_test(df_bench: pd.DataFrame, hosp_bench: pd.DataFrame, config: dict | None = None) -> dict:
    """Inject 12 known synthetic anomalies into a COPY of the dataset and measure catch rate."""
    if config is None:
        config = load_scoring_config()

    df_copy = df_bench.copy()
    hb_copy = hosp_bench.copy()
    rng = np.random.default_rng(42)

    injected = []
    # Pick distinct valid hospital/DRG pairs in negotiated_rate_estimate
    cands = hb_copy[
        (hb_copy["measure_type"] == "negotiated_rate_estimate")
        & (hb_copy["peer_count"] >= 5)
    ].head(12)

    if len(cands) < 4:
        return {"status": "insufficient_rows_for_injection", "injected": 0, "caught": 0, "recall": 0.0}

    # Inject 4x high spike (4.5x peer median), 4x low drop (0.28x peer median), 4x severity inversion
    for i, (_, r) in enumerate(cands.iterrows()):
        hid, drg, meas = r["hospital_anon_id"], r["ms_drg_code"], r["measure_type"]
        mask_df = (df_copy["hospital_anon_id"] == hid) & (df_copy["ms_drg_code"] == drg) & (df_copy["measure_type"] == meas)
        mask_hb = (hb_copy["hospital_anon_id"] == hid) & (hb_copy["ms_drg_code"] == drg) & (hb_copy["measure_type"] == meas)

        if i < 4:
            kind = "synthetic_high_spike_4.5x"
            new_val = float(r["peer_median_wage_adj"]) * 4.5
            df_copy.loc[mask_df, "value"] = new_val
            df_copy.loc[mask_df, "value_wage_adjusted"] = new_val
            df_copy.loc[mask_df, "medicare_ratio"] = new_val / float(r["medicare_ref_adjusted"])
            df_copy.loc[mask_df, "peer_ratio"] = new_val / float(r["peer_median_wage_adj"])
            if float(r["peer_mad_log"]) > 0:
                df_copy.loc[mask_df, "robust_z_log"] = 0.6745 * (np.log(new_val) - float(r["peer_median_log"])) / float(r["peer_mad_log"])
            hb_copy.loc[mask_hb, "hosp_median_value"] = new_val
            hb_copy.loc[mask_hb, "hosp_median_wage_adj"] = new_val
            hb_copy.loc[mask_hb, "hosp_medicare_ratio"] = new_val / float(r["medicare_ref_adjusted"])
            hb_copy.loc[mask_hb, "peer_ratio"] = new_val / float(r["peer_median_wage_adj"])
            if float(r["peer_mad_log"]) > 0:
                hb_copy.loc[mask_hb, "robust_z_log"] = 0.6745 * (np.log(new_val) - float(r["peer_median_log"])) / float(r["peer_mad_log"])
            injected.append({"kind": kind, "hospital_anon_id": hid, "ms_drg_code": drg, "measure_type": meas})
        elif i < 8:
            kind = "synthetic_low_drop_0.28x"
            new_val = max(600.0, float(r["peer_median_wage_adj"]) * 0.28)
            df_copy.loc[mask_df, "value"] = new_val
            df_copy.loc[mask_df, "value_wage_adjusted"] = new_val
            df_copy.loc[mask_df, "medicare_ratio"] = new_val / float(r["medicare_ref_adjusted"])
            df_copy.loc[mask_df, "peer_ratio"] = new_val / float(r["peer_median_wage_adj"])
            if float(r["peer_mad_log"]) > 0:
                df_copy.loc[mask_df, "robust_z_log"] = 0.6745 * (np.log(new_val) - float(r["peer_median_log"])) / float(r["peer_mad_log"])
            hb_copy.loc[mask_hb, "hosp_median_value"] = new_val
            hb_copy.loc[mask_hb, "hosp_median_wage_adj"] = new_val
            hb_copy.loc[mask_hb, "hosp_medicare_ratio"] = new_val / float(r["medicare_ref_adjusted"])
            hb_copy.loc[mask_hb, "peer_ratio"] = new_val / float(r["peer_median_wage_adj"])
            if float(r["peer_mad_log"]) > 0:
                hb_copy.loc[mask_hb, "robust_z_log"] = 0.6745 * (np.log(new_val) - float(r["peer_median_log"])) / float(r["peer_mad_log"])
            injected.append({"kind": kind, "hospital_anon_id": hid, "ms_drg_code": drg, "measure_type": meas})
        else:
            # Inject an explicit severity inversion on 871 < 872 for this hospital/first payer
            sub = df_copy[
                (df_copy["hospital_anon_id"] == hid)
                & (df_copy["ms_drg_code"].isin(["871", "872"]))
                & (df_copy["measure_type"] == "negotiated_rate_estimate")
            ]
            if len(sub):
                p0 = sub.iloc[0]["payer_name"]
                pl0 = sub.iloc[0]["plan_name"]
                m0 = sub.iloc[0]["methodology_norm"]
                m872 = (
                    (df_copy["hospital_anon_id"] == hid)
                    & (df_copy["payer_name"] == p0)
                    & (df_copy["plan_name"] == pl0)
                    & (df_copy["methodology_norm"] == m0)
                    & (df_copy["ms_drg_code"] == "872")
                )
                m871 = (
                    (df_copy["hospital_anon_id"] == hid)
                    & (df_copy["payer_name"] == p0)
                    & (df_copy["plan_name"] == pl0)
                    & (df_copy["methodology_norm"] == m0)
                    & (df_copy["ms_drg_code"] == "871")
                )
                if m871.any() and m872.any():
                    lo_v = float(df_copy.loc[m872, "value"].iloc[0])
                    df_copy.loc[m871, "value"] = round(lo_v * 0.72, 2)
                    injected.append({
                        "kind": "synthetic_severity_inversion_871_lt_872",
                        "hospital_anon_id": hid,
                        "ms_drg_code": "871",
                        "measure_type": "negotiated_rate_estimate",
                    })

    flags_inj, _, _ = detect_anomalies(df_copy, hb_copy, config)
    caught = 0
    by_kind = {}
    for inj in injected:
        hit = False
        if len(flags_inj):
            match = flags_inj[
                (flags_inj["hospital_anon_id"] == inj["hospital_anon_id"])
                & (flags_inj["ms_drg_code"] == inj["ms_drg_code"])
                & (flags_inj["measure_type"] == inj["measure_type"])
            ]
            if inj["kind"].startswith("synthetic_severity_inversion"):
                hit = bool((match["flag_level"] == "severity_inversion").any())
            else:
                hit = bool(len(match) > 0)
        if hit:
            caught += 1
        k = inj["kind"]
        by_kind.setdefault(k, {"injected": 0, "caught": 0})
        by_kind[k]["injected"] += 1
        if hit:
            by_kind[k]["caught"] += 1

    return {
        "status": "ok_synthetic_copy",
        "note": "Injected into a COPY of real data (production outputs untouched).",
        "injected_total": len(injected),
        "caught_total": caught,
        "recall": round(caught / len(injected), 3) if injected else 0.0,
        "by_kind": by_kind,
    }


def run_sensitivity_analysis(df_bench: pd.DataFrame, hosp_bench: pd.DataFrame, base_config: dict | None = None) -> pd.DataFrame:
    """Measure flag count changes as robust_z, Medicare ratio, and IQR thresholds vary."""
    if base_config is None:
        base_config = load_scoring_config()

    scenarios = [
        ("Stricter", 3.5, 2.0, 4.5, 0.55),
        ("Baseline", 2.5, 1.5, 3.5, 0.70),
        ("Relaxed", 2.0, 1.25, 2.75, 0.80),
        ("Very Relaxed", 1.75, 1.0, 2.25, 0.85),
    ]
    rows = []
    for label, rz, iqr_m, mr_hi, mr_lo in scenarios:
        cfg = copy.deepcopy(base_config)
        cfg["thresholds"]["robust_z_abs"] = rz
        cfg["thresholds"]["iqr_multiplier"] = iqr_m
        cfg["thresholds"]["medicare_ratio_high"] = mr_hi
        cfg["thresholds"]["medicare_ratio_low"] = mr_lo
        fdf, _, summ = detect_anomalies(df_bench, hosp_bench, cfg)
        rows.append({
            "scenario": label,
            "robust_z_threshold": rz,
            "medicare_ratio_high": mr_hi,
            "medicare_ratio_low": mr_lo,
            "total_flags": summ["total_flags"],
            "high_flags": summ["by_severity"].get("High", 0),
            "medium_flags": summ["by_severity"].get("Medium", 0),
            "low_flags": summ["by_severity"].get("Low", 0),
            "severity_inversions": summ["by_level"].get("severity_inversion", 0),
        })
    return pd.DataFrame(rows)


def export_manual_review_sheet(flags_df: pd.DataFrame, out_path: Path, sample_size: int = 36) -> int:
    """Export a stratified sample (>= 30 flags) with BLANK reviewer verdict columns."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if flags_df.empty:
        return 0

    parts = []
    # Stratified across severity & flag_level
    per_bucket = max(1, sample_size // max(1, flags_df["severity"].nunique()))
    for sev, grp in flags_df.groupby("severity"):
        take = min(len(grp), per_bucket)
        parts.append(grp.sample(n=take, random_state=42))
    sample_df = pd.concat(parts, ignore_index=True).drop_duplicates(subset=["flag_id"])
    # Top up to sample_size if available
    if len(sample_df) < sample_size and len(flags_df) >= sample_size:
        rem = flags_df[~flags_df["flag_id"].isin(sample_df["flag_id"])]
        sample_df = pd.concat([sample_df, rem.sample(n=sample_size - len(sample_df), random_state=42)], ignore_index=True)

    cols = [
        "flag_id", "severity", "priority_score", "flag_level", "hospital_anon_id",
        "ms_drg_code", "measure_type", "payer_name", "plan_name", "methodology_norm",
        "observed_value", "peer_median_wage_adj", "medicare_ref_adjusted",
        "methods_triggered_str", "is_estimated", "source_file", "source_row_ref", "explanation",
    ]
    sheet = sample_df[[c for c in cols if c in sample_df.columns]].copy()
    # Explicitly BLANK human-review columns — never pre-filled by AI!
    sheet["reviewer_name"] = ""
    sheet["source_row_verified_yes_no"] = ""
    sheet["verdict_true_lead_false_positive_dq_issue"] = ""
    sheet["reviewer_notes"] = ""
    sheet.to_csv(out_path, index=False)
    return len(sheet)
