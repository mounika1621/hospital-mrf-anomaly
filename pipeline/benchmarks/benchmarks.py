"""Phase 4: Compute FY-matched Medicare IPPS reference estimates and peer-group benchmarks."""
from __future__ import annotations

import numpy as np
import pandas as pd

from pipeline.benchmarks.cms_loader import IPPS_BASE_RATES


def compute_medicare_reference(weight: float, wage_index: float | None, fiscal_year: int) -> dict:
    """Compute basic and wage-adjusted Medicare IPPS reference estimates.

    Excludes IME, DSH, uncompensated care, and outlier payments (explicitly labelled).
    """
    rates = IPPS_BASE_RATES.get(int(fiscal_year), IPPS_BASE_RATES[2026])
    basic_op = rates["gt1"]["total"]  # same national standardized amount for gt1 and le1
    basic_ref = weight * basic_op

    wi = float(wage_index) if wage_index is not None and pd.notna(wage_index) and wage_index > 0 else 1.0
    bucket = rates["gt1"] if wi > 1.0 else rates["le1"]
    op_adj = (bucket["labor"] * wi) + bucket["nonlabor"]
    cap_rate = rates["capital_rate"]
    adj_ref = weight * (op_adj + cap_rate)

    return {
        "medicare_ref_basic": round(basic_ref, 2),
        "medicare_ref_adjusted": round(adj_ref, 2),
        "medicare_ref_labor_share": bucket["labor_share"],
        "medicare_ref_note": (
            f"FY{int(fiscal_year)} IPPS estimate (operating + capital federal rate); "
            "excludes IME, DSH, uncompensated care, and outlier payments."
        ),
    }


def enrich_with_medicare_and_metadata(
    comparable_df: pd.DataFrame,
    table5_df: pd.DataFrame,
    impact_df: pd.DataFrame,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Attach FY-matched Table 5 DRG fields, Impact File hospital context, and Medicare references.

    Returns (enriched_comparable_df, hospital_level_df) where hospital_level_df uses
    EXACTLY ONE value per (hospital, DRG, measure_type) = median across payers.
    """
    t5 = table5_df[["fiscal_year", "ms_drg_code", "ms_drg_title", "relative_weight", "gmlos"]].copy()
    t5 = t5.rename(columns={"fiscal_year": "fiscal_year_matched"})

    imp = impact_df.copy().rename(columns={"fiscal_year": "fiscal_year_matched"})
    # Keep distinct hospital-level metadata columns (fall back to FY2026 if hospital missing in FY2025)
    df = comparable_df.merge(t5, on=["fiscal_year_matched", "ms_drg_code"], how="left")
    df = df.merge(
        imp.drop(columns=["cms_name"]),  # keep anonymization strict in analytical table!
        on=["fiscal_year_matched", "ccn"],
        how="left",
    )

    # Compute wage-adjusted value & Medicare reference per row
    refs = [
        compute_medicare_reference(
            float(w) if pd.notna(w) else np.nan,
            float(wi) if pd.notna(wi) else np.nan,
            int(fy) if pd.notna(fy) else 2026,
        )
        for w, wi, fy in zip(df["relative_weight"], df["wage_index"], df["fiscal_year_matched"])
    ]
    ref_df = pd.DataFrame(refs, index=df.index)
    df = pd.concat([df, ref_df], axis=1)

    # Wage-adjusted rate = observed rate adjusted back to national wage index = 1.0
    # Using FY-matched labor share: rate / (labor_share * wage_index + (1 - labor_share))
    wi_safe = df["wage_index"].fillna(1.0).clip(lower=0.5, upper=2.5)
    ls = df["medicare_ref_labor_share"].fillna(0.66)
    df["wage_adj_factor"] = (ls * wi_safe) + (1.0 - ls)
    df["value_wage_adjusted"] = (df["value"] / df["wage_adj_factor"]).round(2)
    df["medicare_ratio"] = np.where(
        df["medicare_ref_adjusted"] > 0,
        (df["value"] / df["medicare_ref_adjusted"]).round(3),
        np.nan,
    )
    df["charge_to_rate_ratio"] = np.where(
        df["gross_charge"].notna() & (df["value"] > 0),
        (df["gross_charge"] / df["value"]).round(3),
        np.nan,
    )

    # Hospital-level rollup: ONE value per (hospital, DRG, measure_type) = median across payers
    hosp_grp = df.groupby(
        ["hospital_anon_id", "ccn", "ms_drg_code", "ms_drg_title", "measure_type", "fiscal_year_matched"],
        as_index=False,
        dropna=False,
    ).agg(
        state=("state_from_ccn", "first"),
        region_code=("region_code", "first"),
        hospital_type=("hospital_type", "first"),
        teaching_tier=("teaching_tier", "first"),
        size_tier=("size_tier", "first"),
        urban_rural=("urban_rural", "first"),
        ownership=("ownership", "first"),
        beds=("beds", "first"),
        wage_index=("wage_index", "first"),
        ime_op_factor=("ime_op_factor", "first"),
        dsh_op_factor=("dsh_op_factor", "first"),
        operating_ccr=("operating_ccr", "first"),
        capital_ccr=("capital_ccr", "first"),
        relative_weight=("relative_weight", "first"),
        gmlos=("gmlos", "first"),
        medicare_ref_basic=("medicare_ref_basic", "first"),
        medicare_ref_adjusted=("medicare_ref_adjusted", "first"),
        medicare_ref_note=("medicare_ref_note", "first"),
        payer_row_count=("value", "size"),
        unique_payers=("payer_name", "nunique"),
        hosp_median_value=("value", "median"),
        hosp_median_wage_adj=("value_wage_adjusted", "median"),
        hosp_p10_value=("value", lambda s: float(np.percentile(s, 10))),
        hosp_p90_value=("value", lambda s: float(np.percentile(s, 90))),
        hosp_min_value=("value", "min"),
        hosp_max_value=("value", "max"),
        hosp_median_gross=("gross_charge", "median"),
        hosp_estimated_share=("is_estimated", "mean"),
    )
    hosp_grp["hosp_medicare_ratio"] = np.where(
        hosp_grp["medicare_ref_adjusted"] > 0,
        (hosp_grp["hosp_median_value"] / hosp_grp["medicare_ref_adjusted"]).round(3),
        np.nan,
    )
    hosp_grp["payer_spread_ratio"] = np.where(
        hosp_grp["hosp_p10_value"] > 0,
        (hosp_grp["hosp_p90_value"] / hosp_grp["hosp_p10_value"]).round(3),
        np.nan,
    )
    hosp_grp["hosp_charge_to_rate"] = np.where(
        hosp_grp["hosp_median_gross"].notna() & (hosp_grp["hosp_median_value"] > 0),
        (hosp_grp["hosp_median_gross"] / hosp_grp["hosp_median_value"]).round(3),
        np.nan,
    )

    # Peer group assignment with strict n >= 5 rule & documented progressive widening
    peer_levels = [
        ("state+type+teaching+size", ["state", "hospital_type", "teaching_tier", "size_tier"]),
        ("state+type+teaching (widened: dropped size)", ["state", "hospital_type", "teaching_tier"]),
        ("state+type (widened: dropped size, teaching)", ["state", "hospital_type"]),
        ("OH+PA+type+teaching (widened: pooled states)", ["hospital_type", "teaching_tier"]),
        ("OH+PA+type (widened: pooled states, dropped teaching)", ["hospital_type"]),
        ("OH+PA all hospitals (widened: full cohort)", []),
    ]

    peer_rows = []
    for idx, r in hosp_grp.iterrows():
        same_drg_meas = hosp_grp[
            (hosp_grp["ms_drg_code"] == r["ms_drg_code"])
            & (hosp_grp["measure_type"] == r["measure_type"])
        ]
        chosen_peers = None
        chosen_label = "insufficient_peers"
        widened = False
        for lvl_idx, (label, cols) in enumerate(peer_levels):
            cand = same_drg_meas
            for c in cols:
                cand = cand[cand[c] == r[c]]
            if len(cand) >= 5:
                chosen_peers = cand
                chosen_label = label
                widened = lvl_idx > 0
                break

        if chosen_peers is None:
            peer_rows.append({
                "peer_group_level": "insufficient_peers",
                "peer_widened": True,
                "peer_count": int(len(same_drg_meas)),
                "peer_median_wage_adj": np.nan,
                "peer_q1_wage_adj": np.nan,
                "peer_q3_wage_adj": np.nan,
                "peer_iqr_wage_adj": np.nan,
                "peer_mad_log": np.nan,
                "peer_median_log": np.nan,
                "peer_ratio": np.nan,
                "robust_z_log": np.nan,
                "iqr_fence_low": np.nan,
                "iqr_fence_high": np.nan,
            })
            continue

        vals = chosen_peers["hosp_median_wage_adj"].dropna().astype(float)
        log_vals = np.log(vals[vals > 0])
        med_wa = float(np.median(vals))
        q1 = float(np.percentile(vals, 25))
        q3 = float(np.percentile(vals, 75))
        iqr = q3 - q1
        med_log = float(np.median(log_vals))
        mad_log = float(np.median(np.abs(log_vals - med_log)))

        obs_wa = float(r["hosp_median_wage_adj"])
        if mad_log > 0 and obs_wa > 0:
            rz = 0.6745 * (np.log(obs_wa) - med_log) / mad_log
        else:
            rz = 0.0

        peer_rows.append({
            "peer_group_level": chosen_label,
            "peer_widened": widened,
            "peer_count": int(len(vals)),
            "peer_median_wage_adj": round(med_wa, 2),
            "peer_q1_wage_adj": round(q1, 2),
            "peer_q3_wage_adj": round(q3, 2),
            "peer_iqr_wage_adj": round(iqr, 2),
            "peer_mad_log": round(mad_log, 4),
            "peer_median_log": round(med_log, 4),
            "peer_ratio": round(obs_wa / med_wa, 3) if med_wa > 0 else np.nan,
            "robust_z_log": round(float(rz), 3),
            "iqr_fence_low": round(q1 - 1.5 * iqr, 2),
            "iqr_fence_high": round(q3 + 1.5 * iqr, 2),
        })

    hosp_bench = pd.concat([hosp_grp.reset_index(drop=True), pd.DataFrame(peer_rows)], axis=1)

    # Also join peer stats back to row-level table for row-level z-score/IQR checks!
    join_cols = [
        "hospital_anon_id", "ms_drg_code", "measure_type",
        "peer_group_level", "peer_widened", "peer_count",
        "peer_median_wage_adj", "peer_q1_wage_adj", "peer_q3_wage_adj", "peer_iqr_wage_adj",
        "peer_median_log", "peer_mad_log", "iqr_fence_low", "iqr_fence_high",
        "payer_spread_ratio",
    ]
    df_bench = df.merge(hosp_bench[join_cols], on=["hospital_anon_id", "ms_drg_code", "measure_type"], how="left")
    df_bench["peer_ratio"] = np.where(
        df_bench["peer_median_wage_adj"] > 0,
        (df_bench["value_wage_adjusted"] / df_bench["peer_median_wage_adj"]).round(3),
        np.nan,
    )
    df_bench["robust_z_log"] = np.where(
        (df_bench["peer_mad_log"] > 0) & (df_bench["value_wage_adjusted"] > 0),
        (0.6745 * (np.log(df_bench["value_wage_adjusted"]) - df_bench["peer_median_log"]) / df_bench["peer_mad_log"]).round(3),
        np.nan,
    )
    return df_bench, hosp_bench
