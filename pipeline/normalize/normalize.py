"""Phase 3: Normalize parsed MRF rows into comparable dollars per case with full DQ reconciliation."""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
TARGET_DRGS_PATH = ROOT / "config" / "target_drgs.csv"

# Placeholder sentinel amounts commonly found in hospital MRFs
PLACEHOLDER_VALUES = {
    0.01, 0.02, 1.0, 99999.0, 99999.99, 999999.0, 999999.99,
    9999999.0, 9999999.99, 99999999.0, 99999999.99, 999999999.0, 999999999.99,
    1234567.0, 8888888.0, 7777777.0,
}

MIN_PLAUSIBLE_DRG_CASE_DOLLARS = 500.0
MAX_PLAUSIBLE_DRG_CASE_DOLLARS = 500_000.0
MIN_PLAUSIBLE_GROSS_FULL_STAY = 2_000.0


def load_target_drgs(path: Path = TARGET_DRGS_PATH) -> pd.DataFrame:
    df = pd.read_csv(path, dtype={"ms_drg_code": str})
    df["ms_drg_code"] = df["ms_drg_code"].str.zfill(3)
    return df


def _get_gmlos(drg_code: str, fy: int | float | None, drg_map: dict) -> tuple[float | None, str]:
    info = drg_map.get(drg_code)
    if not info:
        return None, "missing_drg"
    if fy == 2025:
        return info["fy2025_gmlos"], "FY2025"
    # Default to FY2026 when file date is in FY2026 or newer
    return info["fy2026_gmlos"], "FY2026"


def _is_placeholder(val: float | None) -> bool:
    if val is None or pd.isna(val):
        return False
    if round(val, 2) in PLACEHOLDER_VALUES:
        return True
    # Detect repeating-9 sentinels >= 999,999
    if val >= 999_999 and re.fullmatch(r"9+(\.9+)?", f"{val:.2f}".rstrip("0").rstrip(".")):
        return True
    return False


def _is_zero_count(count_raw: str) -> bool:
    return str(count_raw).strip() == "0"


def _is_censored_count(count_raw: str) -> bool:
    return "through" in str(count_raw).lower()


def _parse_numeric_count(count_raw: str) -> float | None:
    s = str(count_raw).strip()
    if not s or _is_censored_count(s):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _norm_method(meth: str) -> str:
    m = str(meth).strip().lower()
    if "case" in m:
        return "case rate"
    if "fee" in m:
        return "fee schedule"
    if "per diem" in m or "per_diem" in m or "diem" in m:
        return "per diem"
    if "percent" in m or "%" in m:
        return "percent of total billed charges"
    if "other" in m or "algorithm" in m:
        return "other"
    return m


def _classify_negotiated_value(row: dict, drg_map: dict) -> dict:
    """Apply section 5 comparable-dollars-per-case rules for negotiated rates.

    Returns dict:
        value, basis, is_estimated, assumption, dq_status, dq_reason
    """
    code_type = str(row.get("code_type", "")).strip().upper()
    drg = str(row.get("ms_drg_code", "")).strip().zfill(3)
    meth = _norm_method(row.get("methodology", ""))
    neg_d = row.get("negotiated_dollar")
    neg_p = row.get("negotiated_percentage")
    neg_a = str(row.get("negotiated_algorithm", "")).strip()
    gross = row.get("gross_charge")
    note = str(row.get("additional_payer_notes", "")).lower()
    fy = row.get("fiscal_year")
    fy = int(fy) if pd.notna(fy) else 2026

    neg_d = float(neg_d) if pd.notna(neg_d) else None
    neg_p = float(neg_p) if pd.notna(neg_p) else None
    gross = float(gross) if pd.notna(gross) else None

    # 1. Non-MS-DRG collision guard
    if not bool(row.get("is_target_ms_drg", False)) or code_type != "MS-DRG":
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": False,
            "assumption": "Rejected: non-MS-DRG code type prevented from matching MS-DRG",
            "dq_status": "rejected", "dq_reason": f"non_ms_drg_code_type:{code_type or 'BLANK'}",
        }

    # 2. Invalid DRG check
    if drg not in drg_map:
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": False,
            "assumption": "Rejected: code not in verified CMS Table 5 target MS-DRGs",
            "dq_status": "rejected", "dq_reason": "invalid_ms_drg",
        }

    # 3. Missing core identity fields
    if not str(row.get("payer_name", "")).strip() or not str(row.get("plan_name", "")).strip():
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": False,
            "assumption": "Rejected: missing payer_name or plan_name (cash/gross-only row)",
            "dq_status": "rejected", "dq_reason": "missing_payer_or_plan",
        }

    # 4. Negative or zero negotiated dollar checks
    if neg_d is not None:
        if neg_d < 0:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": False,
                "assumption": "Rejected: negative negotiated dollar",
                "dq_status": "rejected", "dq_reason": "negative_dollar",
            }
        if neg_d == 0:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": False,
                "assumption": "Rejected: $0 negotiated dollar",
                "dq_status": "rejected", "dq_reason": "zero_dollar",
            }
        if _is_placeholder(neg_d):
            reason = "placeholder_not_applicable" if "not applicable" in note else "placeholder_value"
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": False,
                "assumption": f"Rejected: placeholder sentinel value (${neg_d:,.2f})",
                "dq_status": "rejected", "dq_reason": reason,
            }

    # 5. Systemic real-world bug check: percent encoded inside negotiated_dollar!
    if meth == "percent of total billed charges" and neg_d is not None and 0 < neg_d <= 150 and neg_p is None:
        # Never guess if gross charge is missing or doesn't represent whole stay
        if gross is not None and gross >= MIN_PLAUSIBLE_GROSS_FULL_STAY:
            est_val = (neg_d / 100.0) * gross
            if MIN_PLAUSIBLE_DRG_CASE_DOLLARS <= est_val <= MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
                return {
                    "value": round(est_val, 2),
                    "basis": "percent_of_charges_corrected_from_dollar_field",
                    "is_estimated": True,
                    "assumption": f"Hospital stored {neg_d:.2f}% in negotiated_dollar; converted ({neg_d:.2f}% x gross ${gross:,.2f})",
                    "dq_status": "corrected",
                    "dq_reason": "percent_misplaced_in_dollar_field_converted",
                }
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": True,
            "assumption": f"Rejected: value {neg_d:.2f} under % of charges appears to be a percentage misplaced in negotiated_dollar, and full-stay gross charge is unavailable to convert",
            "dq_status": "rejected", "dq_reason": "percent_misplaced_in_dollar_field_no_gross",
        }

    # 6. Case rate / fee schedule with flat negotiated dollar
    if meth in {"case rate", "fee schedule"} and neg_d is not None:
        if neg_d < MIN_PLAUSIBLE_DRG_CASE_DOLLARS:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": False,
                "assumption": f"Rejected: implausibly low inpatient DRG dollar (${neg_d:,.2f} < ${MIN_PLAUSIBLE_DRG_CASE_DOLLARS:,.0f})",
                "dq_status": "rejected", "dq_reason": "implausible_low",
            }
        if neg_d > MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": False,
                "assumption": f"Rejected: implausibly high inpatient DRG dollar (${neg_d:,.2f} > ${MAX_PLAUSIBLE_DRG_CASE_DOLLARS:,.0f})",
                "dq_status": "rejected", "dq_reason": "implausible_high",
            }
        is_est = False
        basis = "case_rate_dollar" if meth == "case rate" else "fee_schedule_dollar"
        assumption = f"Direct negotiated dollar ({meth})"
        return {
            "value": round(neg_d, 2), "basis": basis, "is_estimated": is_est,
            "assumption": assumption, "dq_status": "accepted", "dq_reason": "valid",
        }

    # 7. Per diem -> daily rate x Table 5 GMLOS
    if meth == "per diem" and neg_d is not None:
        gmlos, fy_lbl = _get_gmlos(drg, fy, drg_map)
        if gmlos is None or gmlos <= 0:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": True,
                "assumption": "Rejected: per diem row missing Table 5 GMLOS",
                "dq_status": "rejected", "dq_reason": "missing_gmlos",
            }
        est_val = neg_d * gmlos
        if est_val < MIN_PLAUSIBLE_DRG_CASE_DOLLARS:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": True,
                "assumption": f"Rejected: per diem x GMLOS (${est_val:,.2f}) implausibly low",
                "dq_status": "rejected", "dq_reason": "implausible_low",
            }
        if est_val > MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": True,
                "assumption": f"Rejected: per diem x GMLOS (${est_val:,.2f}) implausibly high",
                "dq_status": "rejected", "dq_reason": "implausible_high",
            }
        return {
            "value": round(est_val, 2), "basis": "per_diem_times_gmlos", "is_estimated": True,
            "assumption": f"Daily rate ${neg_d:,.2f} x {fy_lbl} Table 5 GMLOS ({gmlos:.1f} days)",
            "dq_status": "accepted", "dq_reason": "valid_per_diem_converted",
        }

    # 8. Percent of total billed charges
    if meth == "percent of total billed charges":
        if neg_d is not None and neg_d >= MIN_PLAUSIBLE_DRG_CASE_DOLLARS:
            if neg_d > MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
                return {
                    "value": np.nan, "basis": "non_comparable", "is_estimated": True,
                    "assumption": f"Rejected: implausibly high dollar (${neg_d:,.2f})",
                    "dq_status": "rejected", "dq_reason": "implausible_high",
                }
            # Hospital already computed a dollar equivalent for this percent-of-charges contract
            return {
                "value": round(neg_d, 2), "basis": "percent_of_charges_reported_dollar", "is_estimated": True,
                "assumption": "Hospital reported dollar amount under percent-of-charges methodology (treated as estimated)",
                "dq_status": "accepted", "dq_reason": "valid_poc_reported_dollar",
            }
        if neg_p is not None and neg_p > 0:
            if gross is not None and gross >= MIN_PLAUSIBLE_GROSS_FULL_STAY:
                # Normalize percentage: CMS spec usually uses 0-100 (e.g., 65 = 65%)
                pct_factor = neg_p / 100.0 if neg_p > 1.5 else neg_p
                est_val = pct_factor * gross
                if MIN_PLAUSIBLE_DRG_CASE_DOLLARS <= est_val <= MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
                    return {
                        "value": round(est_val, 2), "basis": "percent_of_charges_times_gross", "is_estimated": True,
                        "assumption": f"{pct_factor*100:.2f}% x full-stay DRG gross charge (${gross:,.2f})",
                        "dq_status": "accepted", "dq_reason": "valid_poc_converted",
                    }
                return {
                    "value": np.nan, "basis": "non_comparable", "is_estimated": True,
                    "assumption": f"Rejected: pct x gross (${est_val:,.2f}) outside plausible DRG stay bounds",
                    "dq_status": "rejected", "dq_reason": "implausible_poc_conversion",
                }
            return {
                "value": np.nan, "basis": "non_comparable", "is_estimated": True,
                "assumption": "Percent of charges without valid full-stay gross charge; never guessed",
                "dq_status": "rejected", "dq_reason": "missing_full_stay_gross_charge",
            }
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": False,
            "assumption": "Percent of charges row missing both percentage and dollar value",
            "dq_status": "rejected", "dq_reason": "missing_rate_fields",
        }

    # 9. Algorithm / Other methodology: do NOT mix with negotiated dollar estimates
    if meth == "other" or (neg_a and neg_d is None):
        if neg_d is not None and MIN_PLAUSIBLE_DRG_CASE_DOLLARS <= neg_d <= MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
            # Rare case: 'other' methodology carries a valid explicit dollar amount
            return {
                "value": round(neg_d, 2), "basis": "other_reported_dollar", "is_estimated": True,
                "assumption": "Reported dollar under 'other' methodology; review payer notes before comparing",
                "dq_status": "accepted", "dq_reason": "valid_other_reported_dollar",
            }
        med_amt = row.get("median_amount")
        if pd.notna(med_amt) and float(med_amt) > 0:
            return {
                "value": np.nan, "basis": "deferred_to_median_allowed", "is_estimated": True,
                "assumption": "Algorithm/other row has no comparable negotiated dollar; actual median_amount tracked separately in median_allowed_amount measure",
                "dq_status": "accepted", "dq_reason": "algorithm_uses_median_allowed_measure",
            }
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": False,
            "assumption": "Algorithm/other row with no median_amount and no comparable dollar",
            "dq_status": "rejected", "dq_reason": "non_comparable_algorithm_no_median",
        }

    # 10. Fallback for unknown methodology with dollar
    if neg_d is not None:
        if MIN_PLAUSIBLE_DRG_CASE_DOLLARS <= neg_d <= MAX_PLAUSIBLE_DRG_CASE_DOLLARS:
            return {
                "value": round(neg_d, 2), "basis": "unspecified_method_dollar", "is_estimated": True,
                "assumption": f"Dollar amount with non-standard methodology '{row.get('methodology', '')}'",
                "dq_status": "accepted", "dq_reason": "valid_unspecified_method",
            }
        return {
            "value": np.nan, "basis": "non_comparable", "is_estimated": False,
            "assumption": f"Implausible dollar (${neg_d:,.2f}) with methodology '{row.get('methodology', '')}'",
            "dq_status": "rejected", "dq_reason": "implausible_value",
        }

    return {
        "value": np.nan, "basis": "non_comparable", "is_estimated": False,
        "assumption": "Missing comparable rate fields",
        "dq_status": "rejected", "dq_reason": "missing_rate_fields",
    }


def normalize_dataframe(raw_df: pd.DataFrame, target_drgs_df: pd.DataFrame | None = None) -> tuple[pd.DataFrame, pd.DataFrame, dict]:
    """Normalize raw ingested rows into:
      1. reconciled_df (1 row per input row: accepted / corrected / rejected + dq_reason)
      2. comparable_df (long table keeping 'negotiated_rate_estimate' and 'median_allowed_amount' SEPARATE)
      3. dq_summary (exact reconciliation counts by hospital and reason)
    """
    if target_drgs_df is None:
        target_drgs_df = load_target_drgs()

    drg_map = {}
    for _, r in target_drgs_df.iterrows():
        drg_map[str(r["ms_drg_code"]).zfill(3)] = {
            "title": r["table_5_exact_title"],
            "role": r["role"],
            "severity_family": r["severity_family"],
            "fy2025_weight": float(r["fy2025_relative_weight"]),
            "fy2025_gmlos": float(r["fy2025_gmlos"]),
            "fy2026_weight": float(r["fy2026_relative_weight"]),
            "fy2026_gmlos": float(r["fy2026_gmlos"]),
        }

    # Duplicate detection key (exact duplicate hospital/DRG/payer/plan/methodology/dollar/median)
    dup_cols = [
        "hospital_anon_id", "code_type", "ms_drg_code", "payer_name",
        "plan_name", "methodology", "negotiated_dollar", "median_amount",
    ]
    is_dup_mask = raw_df.duplicated(subset=dup_cols, keep="first")

    reconciled_rows = []
    comparable_rows = []

    records = raw_df.to_dict(orient="records")
    for idx, row in enumerate(records):
        is_dup = bool(is_dup_mask.iloc[idx])
        res = _classify_negotiated_value(row, drg_map)
        dq_status = res["dq_status"]
        dq_reason = res["dq_reason"]

        if is_dup and dq_status != "rejected":
            dq_status = "rejected"
            dq_reason = "duplicate_row"
            res["value"] = np.nan
            res["basis"] = "duplicate"
            res["assumption"] = "Exact duplicate of an earlier row for the same hospital, DRG, payer, plan, methodology, and rate"

        fy = int(row["fiscal_year"]) if pd.notna(row.get("fiscal_year")) else 2026
        count_raw = str(row.get("count_raw", "")).strip()
        gross = float(row["gross_charge"]) if pd.notna(row.get("gross_charge")) else np.nan
        med_amt = float(row["median_amount"]) if pd.notna(row.get("median_amount")) else np.nan

        rec_out = {
            **row,
            "methodology_norm": _norm_method(row.get("methodology", "")),
            "fiscal_year_matched": fy,
            "value": res["value"],
            "basis": res["basis"],
            "is_estimated": bool(res["is_estimated"]),
            "assumption": res["assumption"],
            "dq_status": dq_status,
            "dq_reason": dq_reason,
            "count_is_censored": _is_censored_count(count_raw),
            "count_is_zero": _is_zero_count(count_raw),
            "count_numeric": _parse_numeric_count(count_raw),
        }
        reconciled_rows.append(rec_out)

        base_comp = {
            "hospital_anon_id": row["hospital_anon_id"],
            "ccn": row["ccn"],
            "ms_drg_code": str(row["ms_drg_code"]).zfill(3),
            "payer_name": row["payer_name"],
            "plan_name": row["plan_name"],
            "methodology_norm": _norm_method(row.get("methodology", "")),
            "mrf_version": row["mrf_version"],
            "mrf_layout": row["mrf_layout"],
            "mrf_last_updated_on": row["mrf_last_updated_on"],
            "fiscal_year_matched": fy,
            "gross_charge": gross,
            "discounted_cash": float(row["discounted_cash"]) if pd.notna(row.get("discounted_cash")) else np.nan,
            "count_raw": count_raw,
            "count_is_censored": _is_censored_count(count_raw),
            "p10_amount": float(row["p10_amount"]) if pd.notna(row.get("p10_amount")) else np.nan,
            "p90_amount": float(row["p90_amount"]) if pd.notna(row.get("p90_amount")) else np.nan,
            "additional_payer_notes": row.get("additional_payer_notes", ""),
            "source_file": row["source_file"],
            "source_row_ref": row["source_row_ref"],
            "dq_status": dq_status,
            "dq_reason": dq_reason,
        }

        # Measure 1: Negotiated-rate estimate / flat dollar
        if dq_status in {"accepted", "corrected"} and pd.notna(res["value"]):
            comparable_rows.append({
                **base_comp,
                "measure_type": "negotiated_rate_estimate",
                "value": float(res["value"]),
                "basis": res["basis"],
                "is_estimated": bool(res["is_estimated"]),
                "assumption": res["assumption"],
            })

        # Measure 2: Actual median allowed amount (v3.0 median_amount) — kept strictly SEPARATE
        if (
            not is_dup
            and bool(row.get("is_target_ms_drg", False))
            and str(row.get("code_type", "")).upper() == "MS-DRG"
            and pd.notna(med_amt)
            and MIN_PLAUSIBLE_DRG_CASE_DOLLARS <= med_amt <= MAX_PLAUSIBLE_DRG_CASE_DOLLARS
            and not _is_placeholder(med_amt)
        ):
            comparable_rows.append({
                **base_comp,
                "measure_type": "median_allowed_amount",
                "value": round(med_amt, 2),
                "basis": "v3_median_allowed_amount",
                "is_estimated": False,
                "assumption": f"CMS v3.0 historical median_amount (count={count_raw or 'unspecified'})",
            })

    reconciled_df = pd.DataFrame(reconciled_rows)
    comparable_df = pd.DataFrame(comparable_rows)

    total_in = len(raw_df)
    accepted = int((reconciled_df["dq_status"] == "accepted").sum()) if total_in else 0
    corrected = int((reconciled_df["dq_status"] == "corrected").sum()) if total_in else 0
    rejected = int((reconciled_df["dq_status"] == "rejected").sum()) if total_in else 0
    assert total_in == accepted + corrected + rejected, "Reconciliation invariant violated!"

    dq_summary = {
        "total_input_rows": total_in,
        "accepted_rows": accepted,
        "corrected_rows": corrected,
        "rejected_rows": rejected,
        "reconciled_ok": (total_in == accepted + corrected + rejected),
        "comparable_negotiated_rows": int((comparable_df["measure_type"] == "negotiated_rate_estimate").sum()) if len(comparable_df) else 0,
        "comparable_median_allowed_rows": int((comparable_df["measure_type"] == "median_allowed_amount").sum()) if len(comparable_df) else 0,
        "reasons_breakdown": reconciled_df["dq_reason"].value_counts().to_dict() if total_in else {},
        "by_hospital": [],
    }
    if total_in:
        for hid, grp in reconciled_df.groupby("hospital_anon_id"):
            dq_summary["by_hospital"].append({
                "hospital_anon_id": hid,
                "total": int(len(grp)),
                "accepted": int((grp["dq_status"] == "accepted").sum()),
                "corrected": int((grp["dq_status"] == "corrected").sum()),
                "rejected": int((grp["dq_status"] == "rejected").sum()),
                "top_reasons": grp["dq_reason"].value_counts().head(5).to_dict(),
            })

    return reconciled_df, comparable_df, dq_summary
