"""FastAPI backend for Hospital MRF Payment Anomaly Detection.

Serves strictly anonymized hospital data (Hospital A, B, ...) from Parquet
(with DuckDB supported automatically when available in the host OS).
Out of scope (intentionally omitted): login, roles, chatbot, notifications, workflows.
"""
from __future__ import annotations

import csv
import io
import json
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"
SUMMARY_PATH = PROCESSED / "pipeline_summary.json"
REPORTS = ROOT / "reports"
COHORT_PATH = ROOT / "config" / "cohort_hospitals.csv"


def _load_anon_filename_map() -> dict[str, str]:
    """Map real raw MRF filenames -> anonymized labels (e.g. HospitalA_mrf.json) so UI/exports never leak hospital names or CCNs."""
    mapping: dict[str, str] = {}
    if not COHORT_PATH.exists():
        return mapping
    with COHORT_PATH.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            raw_fn = (row.get("filename") or "").strip()
            anon_id = (row.get("hospital_anon_id") or "").replace(" ", "")
            if raw_fn and anon_id:
                ext = ".csv.zip" if raw_fn.lower().endswith(".csv.zip") else Path(raw_fn).suffix.lower()
                mapping[raw_fn] = f"{anon_id}_mrf{ext}"
    return mapping


def _anonymize_records(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    fn_map = _load_anon_filename_map()
    if not fn_map:
        return records
    for row in records:
        sf = row.get("source_file")
        if isinstance(sf, str) and sf in fn_map:
            row["source_file"] = fn_map[sf]
        exp = row.get("explanation")
        if isinstance(exp, str) and exp:
            for real_fn, anon_fn in fn_map.items():
                if real_fn in exp:
                    exp = exp.replace(real_fn, anon_fn)
            row["explanation"] = exp
    return records

app = FastAPI(
    title="Hospital MRF Payment Anomaly Detection API",
    description="Read-only anonymized analytics API backed by Parquet. All flags are leads to investigate, never proof of fraud or overpayment.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


def _load_pq(name: str) -> pd.DataFrame:
    p = PROCESSED / f"{name}.parquet"
    if not p.exists():
        raise HTTPException(
            status_code=503,
            detail=f"Missing {p.name}. Run `python scripts/run_pipeline.py` first.",
        )
    return pd.read_parquet(p)


def _clean_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Replace NaN/Inf with None for strict JSON serialization."""
    records = df.to_dict(orient="records")
    for row in records:
        for k, v in row.items():
            if isinstance(v, (np.floating, float)):
                row[k] = None if (np.isnan(v) or np.isinf(v)) else float(v)
            elif isinstance(v, (np.integer,)):
                row[k] = int(v)
            elif isinstance(v, (np.bool_,)):
                row[k] = bool(v)
            elif not isinstance(v, (list, dict, str, bool)) and v is not None:
                try:
                    if pd.isna(v):
                        row[k] = None
                except Exception:
                    pass
    return records


@app.get("/")
def root() -> dict[str, Any]:
    return {
        "service": "Hospital MRF Payment Anomaly Detection API",
        "dashboard_url": "http://127.0.0.1:5173",
        "api_docs": "http://127.0.0.1:8000/docs",
        "endpoints": [
            "/api/health",
            "/api/overview",
            "/api/drg-explorer?drg=871",
            "/api/flags",
            "/api/flags/export",
            "/api/data-quality",
        ],
    }


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "parquet_ready": (PROCESSED / "hospital_drg_benchmarks.parquet").exists(),
    }


@app.get("/api/overview")
def overview() -> dict[str, Any]:
    if not SUMMARY_PATH.exists():
        raise HTTPException(status_code=503, detail="Summary not generated yet.")
    summary = json.loads(SUMMARY_PATH.read_text(encoding="utf-8"))
    hospitals = _load_pq("hospitals_anon").sort_values("hospital_anon_id")
    drgs = _load_pq("target_drgs").sort_values(["role", "ms_drg_code"])
    flags_df = _load_pq("flags") if (PROCESSED / "flags.parquet").exists() else pd.DataFrame()
    top_flags = (
        flags_df.sort_values(["priority_score", "flag_id"], ascending=[False, True]).head(10)
        if len(flags_df)
        else pd.DataFrame()
    )
    hb = _load_pq("hospital_drg_benchmarks")
    hb_neg = hb[hb["measure_type"] == "negotiated_rate_estimate"]
    dist_rows = []
    for (code, title), grp in hb_neg.groupby(["ms_drg_code", "ms_drg_title"]):
        vals = grp["hosp_median_wage_adj"].dropna().astype(float)
        if len(vals) == 0:
            continue
        dist_rows.append({
            "ms_drg_code": code,
            "ms_drg_title": title,
            "measure_type": "negotiated_rate_estimate",
            "hospital_count": int(len(vals)),
            "min_val": round(float(vals.min()), 2),
            "p25_val": round(float(np.percentile(vals, 25)), 2),
            "median_val": round(float(np.median(vals)), 2),
            "p75_val": round(float(np.percentile(vals, 75)), 2),
            "max_val": round(float(vals.max()), 2),
            "avg_medicare_ref": round(float(grp["medicare_ref_adjusted"].dropna().mean()), 2),
        })
    dist_rows.sort(key=lambda r: r["ms_drg_code"])

    return {
        "summary": summary,
        "hospitals": _clean_records(hospitals),
        "target_drgs": _clean_records(drgs),
        "top_flags": _anonymize_records(_clean_records(top_flags)),
        "drg_distributions": dist_rows,
    }


@app.get("/api/drg-explorer")
def drg_explorer(
    drg: str = Query("871", description="3-digit MS-DRG code"),
    measure: str = Query("negotiated_rate_estimate"),
    state: str = Query("ALL"),
    teaching: str = Query("ALL"),
) -> dict[str, Any]:
    code = drg.zfill(3)
    hb = _load_pq("hospital_drg_benchmarks")
    br = _load_pq("benchmarked_rows")
    h_all = _load_pq("hospitals_anon")
    drgs = _load_pq("target_drgs").sort_values(["role", "ms_drg_code"])

    sub_h = hb[(hb["ms_drg_code"] == code) & (hb["measure_type"] == measure)]
    sub_b = br[(br["ms_drg_code"] == code) & (br["measure_type"] == measure)]
    if state != "ALL":
        sub_h = sub_h[sub_h["state"] == state]
        sub_b = sub_b[sub_b["state_from_ccn"] == state]
    if teaching != "ALL":
        sub_h = sub_h[sub_h["teaching_tier"] == teaching]
        sub_b = sub_b[sub_b["teaching_tier"] == teaching]

    sub_h = sub_h.sort_values("hosp_median_wage_adj", ascending=False)
    strip_cols = [
        "hospital_anon_id", "state_from_ccn", "payer_name", "plan_name",
        "methodology_norm", "value", "value_wage_adjusted", "is_estimated",
        "basis", "medicare_ref_adjusted", "count_raw", "source_row_ref",
    ]
    strip_df = sub_b[[c for c in strip_cols if c in sub_b.columns]].rename(columns={"state_from_ccn": "state"})

    medicare_ref = float(sub_h["medicare_ref_adjusted"].median()) if len(sub_h) and sub_h["medicare_ref_adjusted"].notna().any() else None
    peer_med = float(sub_h["hosp_median_wage_adj"].median()) if len(sub_h) and sub_h["hosp_median_wage_adj"].notna().any() else None

    return {
        "drg": code,
        "measure": measure,
        "medicare_ref_adjusted": round(medicare_ref, 2) if medicare_ref is not None else None,
        "cohort_median_wage_adj": round(peer_med, 2) if peer_med is not None else None,
        "hospitals": _clean_records(sub_h),
        "points": _clean_records(strip_df),
        "filters": {
            "drgs": _clean_records(drgs),
            "states": sorted([s for s in h_all["state"].dropna().unique().tolist() if s]),
            "teaching_tiers": sorted([t for t in h_all["teaching_tier"].dropna().unique().tolist() if t]),
        },
    }


@app.get("/api/flags")
def get_flags(
    severity: str = Query("ALL"),
    flag_level: str = Query("ALL"),
    drg: str = Query("ALL"),
    hospital: str = Query("ALL"),
    search: str = Query(""),
) -> dict[str, Any]:
    df = _load_pq("flags") if (PROCESSED / "flags.parquet").exists() else pd.DataFrame()
    if df.empty:
        return {"total": 0, "flags": [], "hospitals": [], "drgs": []}

    hospitals = sorted(df["hospital_anon_id"].dropna().unique().tolist())
    drgs = sorted(df["ms_drg_code"].dropna().unique().tolist())

    if severity != "ALL":
        df = df[df["severity"] == severity]
    if flag_level != "ALL":
        df = df[df["flag_level"] == flag_level]
    if drg != "ALL":
        df = df[df["ms_drg_code"] == drg.zfill(3)]
    if hospital != "ALL":
        df = df[df["hospital_anon_id"] == hospital]
    if search.strip():
        q = search.strip().lower()
        mask = (
            df["payer_name"].astype(str).str.lower().str.contains(q, na=False)
            | df["explanation"].astype(str).str.lower().str.contains(q, na=False)
            | df["flag_id"].astype(str).str.lower().str.contains(q, na=False)
            | df["source_row_ref"].astype(str).str.lower().str.contains(q, na=False)
        )
        df = df[mask]

    df = df.sort_values(["priority_score", "flag_id"], ascending=[False, True])
    return {
        "total": int(len(df)),
        "flags": _anonymize_records(_clean_records(df)),
        "hospitals": hospitals,
        "drgs": drgs,
    }


@app.get("/api/flags/export")
def export_flags_csv(
    severity: str = Query("ALL"),
    flag_level: str = Query("ALL"),
    drg: str = Query("ALL"),
    hospital: str = Query("ALL"),
) -> StreamingResponse:
    res = get_flags(severity=severity, flag_level=flag_level, drg=drg, hospital=hospital, search="")
    df = pd.DataFrame(res["flags"])
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=hospital_mrf_flags_anonymized.csv"},
    )


@app.get("/api/data-quality")
def data_quality() -> dict[str, Any]:
    if not SUMMARY_PATH.exists():
        raise HTTPException(status_code=503, detail="Summary not generated yet.")
    summary = json.loads(SUMMARY_PATH.read_text(encoding="utf-8"))
    rec = _load_pq("reconciled_rows")
    br = _load_pq("benchmarked_rows")
    hospitals = _load_pq("hospitals_anon").sort_values("hospital_anon_id")
    sens_path = REPORTS / "sensitivity_analysis.csv"
    sens = _clean_records(pd.read_csv(sens_path)) if sens_path.exists() else []

    reasons = (
        rec.groupby(["dq_status", "dq_reason"], as_index=False)
        .size()
        .rename(columns={"size": "row_count"})
        .sort_values("row_count", ascending=False)
    )
    basis = (
        br.groupby(["measure_type", "basis", "is_estimated"], as_index=False)
        .size()
        .rename(columns={"size": "row_count"})
        .sort_values(["measure_type", "row_count"], ascending=[True, False])
    )

    return {
        "dq_summary": summary["dq_summary"],
        "validation_injection": summary["validation_injection"],
        "ipps_base_rates": summary["ipps_base_rates"],
        "scoring_config": summary["scoring_config"],
        "storage_backend": summary.get("storage_backend", "Parquet"),
        "sensitivity_analysis": sens,
        "reasons_breakdown": _clean_records(reasons),
        "basis_breakdown": _clean_records(basis),
        "hospitals": _clean_records(hospitals),
        "limitations": [
            "Medicare reference values are IPPS estimates (operating + capital federal rate) and exclude IME, DSH, uncompensated care, and outlier payments.",
            "Negotiated-rate estimates and v3.0 historical median_amount allowed amounts are analyzed as strictly separate measures.",
            "Percentage-of-charges rates are only converted when a full-stay gross charge is present; missing gross charges are never guessed.",
            "Isolation Forest is supporting evidence only and cannot independently promote a flag to High severity.",
            "CMS data.cms.gov Hospital General Information (xubh-q36u) and Medicare Inpatient PUF returned HTTP 403 to automated requests; hospital peer attributes and CCRs come directly from the official CMS FY 2026 IPPS Impact File.",
            "Some v3.0 count fields are censored text ranges (e.g., '1 through 10') and are preserved verbatim.",
            "Every flag is a lead to investigate, never proof of overpayment or fraud. Hospitals are anonymized throughout the UI and default exports.",
        ],
    }
