"""Phase 5: Anomaly detection engine, transparent 0-100 priority scorer, and template explanations."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
import yaml
from sklearn.ensemble import IsolationForest

ROOT = Path(__file__).resolve().parents[2]
CONFIG_PATH = ROOT / "config" / "scoring_weights.yaml"

# (higher_severity_drg, lower_severity_drg, family_label)
SEVERITY_PAIRS = [
    ("871", "872", "Sepsis (MCC vs no MCC)"),
    ("469", "470", "Major Joint Replacement (MCC vs no MCC)"),
    ("291", "292", "Heart Failure (MCC vs CC)"),
    ("292", "293", "Heart Failure (CC vs no CC/MCC)"),
    ("291", "293", "Heart Failure (MCC vs no CC/MCC)"),
    ("064", "065", "Stroke / ICH (MCC vs CC/tPA)"),
    ("065", "066", "Stroke / ICH (CC/tPA vs no CC/MCC)"),
    ("064", "066", "Stroke / ICH (MCC vs no CC/MCC)"),
]


def load_scoring_config(path: Path = CONFIG_PATH) -> dict:
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def _detect_severity_inversions(df_bench: pd.DataFrame) -> pd.DataFrame:
    """Detect same (hospital, payer, plan, methodology, measure_type) where higher-severity DRG < lower-severity DRG."""
    keys = ["hospital_anon_id", "payer_name", "plan_name", "methodology_norm", "measure_type"]
    # Keep first observed value per exact contract tuple
    sub = df_bench.dropna(subset=["value"]).sort_values("source_row_ref").drop_duplicates(subset=keys + ["ms_drg_code"])
    piv_val = sub.pivot_table(index=keys, columns="ms_drg_code", values="value", aggfunc="first")
    piv_ref = sub.pivot_table(index=keys, columns="ms_drg_code", values="source_row_ref", aggfunc="first")
    piv_file = sub.pivot_table(index=keys, columns="ms_drg_code", values="source_file", aggfunc="first")
    piv_est = sub.pivot_table(index=keys, columns="ms_drg_code", values="is_estimated", aggfunc="first")

    inversions = []
    for hi_drg, lo_drg, family in SEVERITY_PAIRS:
        if hi_drg not in piv_val.columns or lo_drg not in piv_val.columns:
            continue
        both = piv_val[[hi_drg, lo_drg]].dropna()
        inv = both[both[hi_drg] < both[lo_drg]]
        for idx, row in inv.iterrows():
            hi_val = float(row[hi_drg])
            lo_val = float(row[lo_drg])
            pct_diff = ((hi_val - lo_val) / lo_val) * 100.0 if lo_val > 0 else np.nan
            inversions.append({
                "hospital_anon_id": idx[0],
                "payer_name": idx[1],
                "plan_name": idx[2],
                "methodology_norm": idx[3],
                "measure_type": idx[4],
                "ms_drg_code": hi_drg,
                "lower_severity_drg": lo_drg,
                "severity_family": family,
                "observed_value": round(hi_val, 2),
                "comparison_value": round(lo_val, 2),
                "inversion_pct_diff": round(pct_diff, 1),
                "source_file": piv_file.loc[idx, hi_drg],
                "source_row_ref": piv_ref.loc[idx, hi_drg],
                "lower_source_row_ref": piv_ref.loc[idx, lo_drg],
                "is_estimated": bool(piv_est.loc[idx, hi_drg]),
            })
    return pd.DataFrame(inversions)


def _run_isolation_forest(hosp_bench: pd.DataFrame, contamination: float, seed: int) -> pd.Series:
    """Supporting-evidence-only Isolation Forest on hospital-DRG level features."""
    feat_cols = ["peer_ratio", "hosp_medicare_ratio", "hosp_charge_to_rate", "payer_spread_ratio"]
    out = pd.Series(False, index=hosp_bench.index)
    for (drg, meas), grp in hosp_bench.groupby(["ms_drg_code", "measure_type"]):
        if len(grp) < 6:
            continue
        X = grp[feat_cols].copy()
        # Median-impute missing charge_to_rate (e.g., JSON files that omit gross_charge)
        for c in feat_cols:
            med = X[c].median()
            X[c] = X[c].fillna(med if pd.notna(med) else 1.0)
        if X.nunique().sum() <= len(feat_cols):
            continue
        iso = IsolationForest(
            n_estimators=200,
            contamination=min(max(contamination, 0.01), 0.3),
            random_state=seed,
        )
        preds = iso.fit_predict(X)
        out.loc[grp.index] = (preds == -1)
    return out


def _build_explanation_row(flag: dict) -> str:
    """Deterministic, non-LLM auditor explanation following section 7 template."""
    obs = flag["observed_value"]
    pmed = flag["peer_median_wage_adj"]
    mref = flag["medicare_ref_adjusted"]
    pct_p = f"{flag['pct_vs_peer']:+.1f}%" if pd.notna(flag.get("pct_vs_peer")) else "N/A"
    pct_m = f"{flag['pct_vs_medicare']:+.1f}%" if pd.notna(flag.get("pct_vs_medicare")) else "N/A"
    est_txt = "Estimated/converted value" if flag["is_estimated"] else "Directly reported value"
    peer_txt = f"{flag['peer_group_level']} (n={flag['peer_count']} peer hospitals)"
    methods = ", ".join(flag["methods_triggered"])
    if flag["flag_level"] == "severity_inversion":
        hyp = (
            f"Higher-severity MS-DRG {flag['ms_drg_code']} is priced {abs(flag['pct_vs_peer']):.1f}% BELOW "
            f"lower-severity MS-DRG {flag['lower_severity_drg']} under the exact same payer, plan, and methodology. "
            "Common causes include stale carve-out rates, mismatched base-rate schedules, or data-entry/export transposition."
        )
        nxt = (
            f"Compare source row {flag['source_row_ref']} against {flag.get('lower_source_row_ref', 'the paired DRG row')} "
            "and check whether this payer/plan has a contract addendum or separate grouper version."
        )
    elif pd.notna(flag.get("pct_vs_peer")) and flag["pct_vs_peer"] > 0:
        hyp = (
            "Rate is notably above peer hospitals and/or Medicare reference. Possible causes include strong regional "
            "market leverage, high-cost tertiary case mix, specialized trauma/teaching overhead (IME/DSH excluded from Medicare ref), "
            "or a contract/unit-encoding error (e.g., gross charge entered instead of negotiated rate)."
        )
        nxt = (
            "Inspect source row and payer notes, verify whether gross charge equals negotiated rate, "
            "and compare against actual median allowed amount (v3.0 median_amount) if reported."
        )
    else:
        hyp = (
            "Rate is notably below peer hospitals and/or Medicare reference. Possible causes include Medicaid/charity/government "
            "managed-care contracting, a daily per-diem rate mislabelled as a case rate, or a percentage mis-entered as dollars."
        )
        nxt = (
            "Check methodology field and payer notes at the source row; confirm whether rate covers the full stay "
            "or only a daily/partial component, and check count='0' lookback notes."
        )

    return (
        f"LEAD TO INVESTIGATE ({flag['severity']} priority, score {flag['priority_score']}/100 — NOT proof of overpayment or fraud). "
        f"For {flag['hospital_anon_id']} on MS-DRG {flag['ms_drg_code']} ({flag['measure_type']}), "
        f"the observed value is ${obs:,.2f} ({est_txt}) vs. peer median ${pmed:,.2f} ({pct_p}) "
        f"and wage-adjusted Medicare reference estimate ${mref:,.2f} ({pct_m}). "
        f"Peer group: {peer_txt}. Triggered signals: {methods}. "
        f"Likely root-cause hypothesis: {hyp} "
        f"What to check next: {nxt} "
        f"Source: {flag['source_file']} [{flag['source_row_ref']}]."
    )


def detect_anomalies(
    df_bench: pd.DataFrame,
    hosp_bench: pd.DataFrame,
    config: dict | None = None,
) -> tuple[pd.DataFrame, pd.DataFrame, dict]:
    """Run all 6 anomaly signals and score every flag 0-100 with transparent breakdown."""
    if config is None:
        config = load_scoring_config()

    th = config["thresholds"]
    w = config["weights"]

    inv_df = _detect_severity_inversions(df_bench)
    iso_mask = _run_isolation_forest(
        hosp_bench,
        contamination=float(th["isolation_forest_contamination"]),
        seed=int(th["isolation_forest_seed"]),
    )
    hb = hosp_bench.copy()
    hb["iforest_flag"] = iso_mask.values

    # Map inversion counts per (hospital, DRG, measure_type)
    inv_counts = {}
    if len(inv_df):
        inv_counts = inv_df.groupby(["hospital_anon_id", "ms_drg_code", "measure_type"]).size().to_dict()

    flags = []

    # 1. Hospital-DRG level flags (using 1 median value per hospital so big hospitals don't dominate)
    for _, r in hb.iterrows():
        key = (r["hospital_anon_id"], r["ms_drg_code"], r["measure_type"])
        signals = {}
        breakdown = {}

        rz = float(r["robust_z_log"]) if pd.notna(r["robust_z_log"]) else 0.0
        if abs(rz) >= float(th["robust_z_abs"]):
            signals["robust_z_log"] = True
            breakdown["robust_z_log"] = w["robust_z_log"]

        obs_wa = float(r["hosp_median_wage_adj"]) if pd.notna(r["hosp_median_wage_adj"]) else np.nan
        if pd.notna(r["iqr_fence_high"]) and pd.notna(obs_wa):
            if obs_wa > float(r["iqr_fence_high"]) or obs_wa < float(r["iqr_fence_low"]):
                signals["iqr_fence"] = True
                breakdown["iqr_fence"] = w["iqr_fence"]

        mratio = float(r["hosp_medicare_ratio"]) if pd.notna(r["hosp_medicare_ratio"]) else np.nan
        if pd.notna(mratio) and (
            mratio >= float(th["medicare_ratio_high"]) or mratio <= float(th["medicare_ratio_low"])
        ):
            signals["medicare_ratio"] = True
            breakdown["medicare_ratio"] = w["medicare_ratio"]

        if inv_counts.get(key, 0) > 0:
            signals["severity_inversion"] = True
            breakdown["severity_inversion"] = w["severity_inversion"]

        pspread = float(r["payer_spread_ratio"]) if pd.notna(r["payer_spread_ratio"]) else np.nan
        if pd.notna(pspread) and pspread >= float(th["payer_spread_high"]):
            signals["payer_spread"] = True
            breakdown["payer_spread"] = w["payer_spread"]

        # Supporting evidence only!
        if bool(r["iforest_flag"]):
            signals["isolation_forest"] = True
            breakdown["isolation_forest"] = w["isolation_forest"]

        if not signals:
            continue

        # Count INDEPENDENT signals (excluding supporting-only Isolation Forest!)
        indep_signals = [k for k in signals if k != "isolation_forest"]
        score = int(min(100, sum(breakdown.values())))

        if score >= int(th["high_score_cutoff"]) and len(indep_signals) >= int(th["min_independent_signals_for_high"]):
            severity = "High"
        elif score >= int(th["medium_score_cutoff"]) or len(indep_signals) >= 2:
            severity = "Medium"
        else:
            severity = "Low"

        # Find representative source row (closest to hospital median)
        cand_rows = df_bench[
            (df_bench["hospital_anon_id"] == r["hospital_anon_id"])
            & (df_bench["ms_drg_code"] == r["ms_drg_code"])
            & (df_bench["measure_type"] == r["measure_type"])
        ]
        rep_row = cand_rows.iloc[(cand_rows["value"] - r["hosp_median_value"]).abs().argsort().iloc[0]] if len(cand_rows) else None

        pmed = float(r["peer_median_wage_adj"]) if pd.notna(r["peer_median_wage_adj"]) else np.nan
        mref = float(r["medicare_ref_adjusted"]) if pd.notna(r["medicare_ref_adjusted"]) else np.nan
        pct_peer = ((obs_wa - pmed) / pmed * 100.0) if pd.notna(pmed) and pmed > 0 and pd.notna(obs_wa) else np.nan
        pct_med = ((float(r["hosp_median_value"]) - mref) / mref * 100.0) if pd.notna(mref) and mref > 0 else np.nan

        fobj = {
            "flag_id": f"H-{r['hospital_anon_id'].replace(' ', '')}-{r['ms_drg_code']}-{r['measure_type'][:3]}",
            "flag_level": "hospital_drg",
            "severity": severity,
            "priority_score": score,
            "independent_signal_count": len(indep_signals),
            "methods_triggered": sorted(signals.keys()),
            "score_breakdown_json": json.dumps(breakdown),
            "hospital_anon_id": r["hospital_anon_id"],
            "state": r["state"],
            "ms_drg_code": r["ms_drg_code"],
            "ms_drg_title": r["ms_drg_title"],
            "lower_severity_drg": "",
            "measure_type": r["measure_type"],
            "payer_name": f"Median across {int(r['unique_payers'])} payers ({int(r['payer_row_count'])} rows)",
            "plan_name": "Hospital-level rollup",
            "methodology_norm": "hospital_median",
            "observed_value": round(float(r["hosp_median_value"]), 2),
            "observed_wage_adjusted": round(obs_wa, 2) if pd.notna(obs_wa) else np.nan,
            "peer_median_wage_adj": round(pmed, 2) if pd.notna(pmed) else np.nan,
            "medicare_ref_adjusted": round(mref, 2) if pd.notna(mref) else np.nan,
            "pct_vs_peer": round(pct_peer, 1) if pd.notna(pct_peer) else np.nan,
            "pct_vs_medicare": round(pct_med, 1) if pd.notna(pct_med) else np.nan,
            "robust_z_log": round(rz, 3),
            "medicare_ratio": round(mratio, 3) if pd.notna(mratio) else np.nan,
            "payer_spread_ratio": round(pspread, 3) if pd.notna(pspread) else np.nan,
            "peer_group_level": r["peer_group_level"],
            "peer_count": int(r["peer_count"]) if pd.notna(r["peer_count"]) else 0,
            "is_estimated": bool(r["hosp_estimated_share"] > 0.5),
            "source_file": rep_row["source_file"] if rep_row is not None else "",
            "source_row_ref": rep_row["source_row_ref"] if rep_row is not None else "",
            "lower_source_row_ref": "",
        }
        fobj["explanation"] = _build_explanation_row(fobj)
        flags.append(fobj)

    # 2. Specific contract-level Severity Inversion flags (auditor-gold!)
    for i, inv in inv_df.iterrows():
        ref_row = hb[
            (hb["hospital_anon_id"] == inv["hospital_anon_id"])
            & (hb["ms_drg_code"] == inv["ms_drg_code"])
            & (hb["measure_type"] == inv["measure_type"])
        ]
        mref = float(ref_row["medicare_ref_adjusted"].iloc[0]) if len(ref_row) else np.nan
        pmed = float(ref_row["peer_median_wage_adj"].iloc[0]) if len(ref_row) else np.nan
        pgrp = str(ref_row["peer_group_level"].iloc[0]) if len(ref_row) else "N/A"
        pcnt = int(ref_row["peer_count"].iloc[0]) if len(ref_row) else 0
        st = str(ref_row["state"].iloc[0]) if len(ref_row) else ""
        title = str(ref_row["ms_drg_title"].iloc[0]) if len(ref_row) else ""

        # Score severity inversion cleanly by magnitude of inversion
        abs_pct = abs(float(inv["inversion_pct_diff"])) if pd.notna(inv["inversion_pct_diff"]) else 0.0
        inv_bonus = 20 if abs_pct >= 25 else (10 if abs_pct >= 10 else 0)
        breakdown = {"severity_inversion": w["severity_inversion"]}
        if inv_bonus:
            breakdown["inversion_magnitude"] = inv_bonus
        score = int(min(100, sum(breakdown.values())))
        # Single-signal severity inversion is Medium (High reserved for >= 2 independent signals!)
        severity = "Medium" if abs_pct >= 10 else "Low"
        if len(ref_row) and pd.notna(mref) and mref > 0 and inv["observed_value"] <= mref * float(th["medicare_ratio_low"]):
            breakdown["medicare_ratio"] = w["medicare_ratio"]
            score = int(min(100, sum(breakdown.values())))
            severity = "High" if score >= int(th["high_score_cutoff"]) else "Medium"

        methods = [k for k in breakdown if k != "inversion_magnitude"]
        fobj = {
            "flag_id": f"INV-{i+1:04d}",
            "flag_level": "severity_inversion",
            "severity": severity,
            "priority_score": score,
            "independent_signal_count": len(methods),
            "methods_triggered": sorted(methods),
            "score_breakdown_json": json.dumps(breakdown),
            "hospital_anon_id": inv["hospital_anon_id"],
            "state": st,
            "ms_drg_code": inv["ms_drg_code"],
            "ms_drg_title": title,
            "lower_severity_drg": inv["lower_severity_drg"],
            "measure_type": inv["measure_type"],
            "payer_name": inv["payer_name"],
            "plan_name": inv["plan_name"],
            "methodology_norm": inv["methodology_norm"],
            "observed_value": float(inv["observed_value"]),
            "observed_wage_adjusted": np.nan,
            "peer_median_wage_adj": round(pmed, 2) if pd.notna(pmed) else np.nan,
            "medicare_ref_adjusted": round(mref, 2) if pd.notna(mref) else np.nan,
            "pct_vs_peer": float(inv["inversion_pct_diff"]),  # vs lower-severity DRG!
            "pct_vs_medicare": round(((inv["observed_value"] - mref) / mref * 100.0), 1) if pd.notna(mref) and mref > 0 else np.nan,
            "robust_z_log": np.nan,
            "medicare_ratio": round(inv["observed_value"] / mref, 3) if pd.notna(mref) and mref > 0 else np.nan,
            "payer_spread_ratio": np.nan,
            "peer_group_level": pgrp,
            "peer_count": pcnt,
            "is_estimated": bool(inv["is_estimated"]),
            "source_file": inv["source_file"],
            "source_row_ref": inv["source_row_ref"],
            "lower_source_row_ref": inv["lower_source_row_ref"],
        }
        fobj["explanation"] = _build_explanation_row(fobj)
        flags.append(fobj)

    # 3. Extreme single-payer contract rate outliers (robust_z_log >= threshold OR medicare_ratio >= high)
    for _, r in df_bench.iterrows():
        rz = float(r["robust_z_log"]) if pd.notna(r["robust_z_log"]) else 0.0
        mr = float(r["medicare_ratio"]) if pd.notna(r["medicare_ratio"]) else np.nan
        if not (abs(rz) >= float(th["robust_z_abs"]) + 0.5 or (pd.notna(mr) and (mr >= float(th["medicare_ratio_high"]) or mr <= float(th["medicare_ratio_low"])))):
            continue
        signals = []
        breakdown = {}
        if abs(rz) >= float(th["robust_z_abs"]):
            signals.append("robust_z_log")
            breakdown["robust_z_log"] = w["robust_z_log"]
        obs_wa = float(r["value_wage_adjusted"]) if pd.notna(r["value_wage_adjusted"]) else np.nan
        if pd.notna(r["iqr_fence_high"]) and pd.notna(obs_wa):
            if obs_wa > float(r["iqr_fence_high"]) or obs_wa < float(r["iqr_fence_low"]):
                signals.append("iqr_fence")
                breakdown["iqr_fence"] = w["iqr_fence"]
        if pd.notna(mr) and (mr >= float(th["medicare_ratio_high"]) or mr <= float(th["medicare_ratio_low"])):
            signals.append("medicare_ratio")
            breakdown["medicare_ratio"] = w["medicare_ratio"]
        if not signals:
            continue
        score = int(min(100, sum(breakdown.values())))
        if score >= int(th["high_score_cutoff"]) and len(signals) >= int(th["min_independent_signals_for_high"]):
            severity = "High"
        elif score >= int(th["medium_score_cutoff"]) or len(signals) >= 2:
            severity = "Medium"
        else:
            severity = "Low"
        pmed = float(r["peer_median_wage_adj"]) if pd.notna(r["peer_median_wage_adj"]) else np.nan
        mref = float(r["medicare_ref_adjusted"]) if pd.notna(r["medicare_ref_adjusted"]) else np.nan
        fobj = {
            "flag_id": f"R-{len(flags)+1:04d}",
            "flag_level": "payer_contract",
            "severity": severity,
            "priority_score": score,
            "independent_signal_count": len(signals),
            "methods_triggered": sorted(signals),
            "score_breakdown_json": json.dumps(breakdown),
            "hospital_anon_id": r["hospital_anon_id"],
            "state": r["state_from_ccn"],
            "ms_drg_code": r["ms_drg_code"],
            "ms_drg_title": r["ms_drg_title"],
            "lower_severity_drg": "",
            "measure_type": r["measure_type"],
            "payer_name": r["payer_name"],
            "plan_name": r["plan_name"],
            "methodology_norm": r["methodology_norm"],
            "observed_value": round(float(r["value"]), 2),
            "observed_wage_adjusted": round(obs_wa, 2) if pd.notna(obs_wa) else np.nan,
            "peer_median_wage_adj": round(pmed, 2) if pd.notna(pmed) else np.nan,
            "medicare_ref_adjusted": round(mref, 2) if pd.notna(mref) else np.nan,
            "pct_vs_peer": round(((obs_wa - pmed) / pmed * 100.0), 1) if pd.notna(pmed) and pmed > 0 and pd.notna(obs_wa) else np.nan,
            "pct_vs_medicare": round(((float(r["value"]) - mref) / mref * 100.0), 1) if pd.notna(mref) and mref > 0 else np.nan,
            "robust_z_log": round(rz, 3),
            "medicare_ratio": round(mr, 3) if pd.notna(mr) else np.nan,
            "payer_spread_ratio": round(float(r["payer_spread_ratio"]), 3) if pd.notna(r["payer_spread_ratio"]) else np.nan,
            "peer_group_level": r["peer_group_level"],
            "peer_count": int(r["peer_count"]) if pd.notna(r["peer_count"]) else 0,
            "is_estimated": bool(r["is_estimated"]),
            "source_file": r["source_file"],
            "source_row_ref": r["source_row_ref"],
            "lower_source_row_ref": "",
        }
        fobj["explanation"] = _build_explanation_row(fobj)
        flags.append(fobj)

    flags_df = pd.DataFrame(flags)
    if len(flags_df):
        flags_df["methods_triggered_str"] = flags_df["methods_triggered"].apply(lambda xs: ", ".join(xs))
        flags_df = flags_df.sort_values(
            ["priority_score", "severity", "hospital_anon_id"], ascending=[False, True, True]
        ).reset_index(drop=True)

    summary = {
        "total_flags": int(len(flags_df)),
        "by_severity": flags_df["severity"].value_counts().to_dict() if len(flags_df) else {},
        "by_level": flags_df["flag_level"].value_counts().to_dict() if len(flags_df) else {},
        "severity_inversions_raw": int(len(inv_df)),
        "iforest_supporting_hits": int(hb["iforest_flag"].sum()),
    }
    return flags_df, hb, summary
