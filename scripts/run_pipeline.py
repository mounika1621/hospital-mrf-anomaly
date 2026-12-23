"""One-command end-to-end reproducible pipeline for Hospital MRF Payment Anomaly Detection.

Usage:
    python scripts/run_pipeline.py           # uses cached parsed parquets when available
    python scripts/run_pipeline.py --force   # re-parses all raw MRFs from scratch
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

try:
    import duckdb  # type: ignore
    DUCKDB_AVAILABLE = True
except Exception as _exc:
    duckdb = None
    DUCKDB_AVAILABLE = False
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.anomaly.engine import detect_anomalies, load_scoring_config
from pipeline.benchmarks.benchmarks import enrich_with_medicare_and_metadata
from pipeline.benchmarks.cms_loader import IPPS_BASE_RATES, load_all_impact_files, load_all_table_5
from pipeline.ingest.runner import ingest_mrf
from pipeline.normalize.normalize import load_target_drgs, normalize_dataframe
from pipeline.validation.validate import (
    export_manual_review_sheet,
    run_injection_test,
    run_sensitivity_analysis,
)

COHORT_CSV = ROOT / "config" / "cohort_hospitals.csv"
RAW_MRFS = ROOT / "data" / "raw" / "mrfs"
PROCESSED = ROOT / "data" / "processed"
PARSED_DIR = PROCESSED / "parsed_raw"
DB_PATH = PROCESSED / "mrf_anomaly.duckdb"
REPORTS = ROOT / "reports"
MANIFEST = ROOT / "data" / "data_manifest.csv"
SPECS_DIR = ROOT / "docs" / "cms_specs"


def load_cohort() -> list[dict]:
    if COHORT_CSV.exists():
        with COHORT_CSV.open("r", encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        if rows:
            return rows
    # Fallback to the 3 Phase 2 pilots
    return [
        {"hospital_anon_id": "Hospital B", "ccn": "360085", "filename": "360085_osu_wexner_standardcharges.csv.zip"},
        {"hospital_anon_id": "Hospital O", "ccn": "390256", "filename": "390256_penn_state_hershey_standardcharges.csv"},
        {"hospital_anon_id": "Hospital H", "ccn": "360079", "filename": "360079_kettering_main_standardcharges.json"},
    ]


def update_manifest_with_cohort(cohort: list[dict], ingest_stats: list[dict]) -> None:
    """Keep data_manifest.csv synchronized with exact CMS files + all ingested hospital MRFs."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    stats_map = {s["ccn"]: s for s in ingest_stats}
    fieldnames = [
        "dataset_id", "category", "dataset_name", "source_url", "url_type",
        "download_date", "file_date", "fiscal_year", "size_bytes", "sha256",
        "status", "notes",
    ]
    rows: list[dict] = [
        {
            "dataset_id": "cms_hpt_spec",
            "category": "spec",
            "dataset_name": "CMS Hospital Price Transparency GitHub Repo (v2.x & v3.0.0 templates/schemas)",
            "source_url": "https://github.com/CMSgov/hospital-price-transparency",
            "url_type": "repo_url",
            "download_date": today,
            "file_date": "",
            "fiscal_year": "2026",
            "size_bytes": "",
            "sha256": "",
            "status": "DOWNLOADED_SPECS",
            "notes": "Templates & schemas saved in docs/cms_specs/templates/",
        }
    ]
    ipps_meta = {
        "fy2026_table_5.zip": ("FY 2026 IPPS Final Rule Table 5 (MS-DRG weights & GMLOS)", "2025-08", "2026"),
        "fy2026_table_1a_1e.zip": ("FY 2026 IPPS Final Rule Tables 1A-1E (Operating/Capital base rates)", "2025-08", "2026"),
        "fy2026_impact_file.zip": ("FY 2026 IPPS Final Rule Impact File (Wage index, beds, IME, DSH, CCR)", "2025-08", "2026"),
        "fy2025_table_5.zip": ("FY 2025 IPPS Final Rule & CN Table 5 (MS-DRG weights & GMLOS)", "2024-10", "2025"),
        "fy2025_table_1a_1e.zip": ("FY 2025 IPPS FR/CN/IFC Tables 1A-1E (Operating/Capital base rates)", "2024-10", "2025"),
        "fy2025_impact_file.zip": ("FY 2025 IPPS FR/CN/IFC Impact File (Wage index, beds, IME, DSH, CCR)", "2024-10", "2025"),
    }
    ipps_path = SPECS_DIR / "ipps_downloads.json"
    if ipps_path.exists():
        for rec in json.loads(ipps_path.read_text(encoding="utf-8")):
            fn = rec["file"]
            name, fdate, fy = ipps_meta.get(fn, (fn, "", ""))
            rows.append({
                "dataset_id": f"cms_{fn.replace('.zip', '')}",
                "category": "cms_ipps",
                "dataset_name": name,
                "source_url": rec["source_url"],
                "url_type": "direct_zip",
                "download_date": rec.get("download_date", today),
                "file_date": fdate,
                "fiscal_year": fy,
                "size_bytes": rec.get("size_bytes", ""),
                "sha256": rec.get("sha256", ""),
                "status": "DOWNLOADED",
                "notes": f"Extracted to data/raw/cms/{fn.replace('.zip', '')}/",
            })

    rows.extend([
        {
            "dataset_id": "cms_hospital_general_info",
            "category": "cms_hospital",
            "dataset_name": "Hospital General Information (xubh-q36u)",
            "source_url": "https://data.cms.gov/provider-data/dataset/xubh-q36u",
            "url_type": "landing_page",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "BLOCKED_403_MANUAL_OPTIONAL",
            "notes": "data.cms.gov returns HTTP 403 to automated requests; FY 2026 Impact File supplies beds, urban/rural, teaching, ownership, wage index, CCR",
        },
        {
            "dataset_id": "cms_medicare_inpatient_provider",
            "category": "cms_utilization",
            "dataset_name": "Medicare Inpatient Hospitals - by Provider and Service",
            "source_url": "https://data.cms.gov/provider-summary-by-type-of-service/medicare-inpatient-hospitals/medicare-inpatient-hospitals-by-provider-and-service",
            "url_type": "landing_page",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "BLOCKED_403_MANUAL_OPTIONAL",
            "notes": "data.cms.gov returns HTTP 403 to automated requests; optional manual download",
        },
        {
            "dataset_id": "cms_hcris_sas",
            "category": "cms_cost_report",
            "dataset_name": "CMS HCRIS Hospital 2552-10 SAS/Reports Archive",
            "source_url": "https://downloads.cms.gov/files/hcris/hosp10-sas.zip",
            "url_type": "direct_zip",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "CONTEXT_VIA_IMPACT_FILE",
            "notes": "Operating & Capital CCRs sourced from FY 2026 Impact File (Mar 2025 PSF / FY22-23 HCRIS cost reports)",
        },
    ])

    for c in cohort:
        ccn = c["ccn"]
        st = stats_map.get(ccn, {})
        rows.append({
            "dataset_id": f"mrf_{ccn}",
            "category": "hospital_mrf",
            "dataset_name": f"{c['hospital_anon_id']} (CCN {ccn}, {c.get('state', '')}) - {st.get('mrf_layout', '')}",
            "source_url": c.get("source_url", ""),
            "url_type": "direct_mrf",
            "download_date": c.get("download_date", today),
            "file_date": st.get("mrf_last_updated_on", ""),
            "fiscal_year": str(st.get("fiscal_year") or ""),
            "size_bytes": c.get("size_bytes", ""),
            "sha256": c.get("sha256", ""),
            "status": "DOWNLOADED_AND_PARSED",
            "notes": f"layout={st.get('mrf_layout','')} version={st.get('mrf_version','')} input_rows={st.get('total_input_rows', st.get('total_input_items', ''))} ms_drg_rows={st.get('emitted_target_ms_drg_rows', '')}",
        })

    with MANIFEST.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-parse all raw MRFs even if cached parquet exists")
    args = parser.parse_args()

    PROCESSED.mkdir(parents=True, exist_ok=True)
    PARSED_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)

    cohort = load_cohort()
    print(f"=== [1/6] Streaming Ingest ({len(cohort)} real hospitals) ===")
    parsed_dfs = []
    ingest_stats = []
    for c in cohort:
        ccn = c["ccn"]
        anon = c["hospital_anon_id"]
        fpath = RAW_MRFS / c["filename"]
        pq_path = PARSED_DIR / f"{ccn}_parsed.parquet"
        sum_path = PARSED_DIR / f"{ccn}_summary.json"
        if not fpath.exists():
            print(f"  WARN missing raw file for {anon} ({ccn}): {fpath}")
            continue
        if pq_path.exists() and sum_path.exists() and not args.force:
            st = json.loads(sum_path.read_text(encoding="utf-8"))
            # Ensure hospital_anon_id matches current cohort assignment
            st["hospital_anon_id"] = anon
            df_h = pd.read_parquet(pq_path)
            df_h["hospital_anon_id"] = anon
            ingest_stats.append(st)
            parsed_dfs.append(df_h)
            print(f"  CACHED {anon} ({ccn}) [{st['mrf_layout']}] rows={len(df_h)}")
        else:
            print(f"  PARSING {anon} ({ccn}) from {fpath.name} ...")
            st = ingest_mrf(fpath, anon, ccn)
            df_h = pd.read_parquet(st["parquet_path"])
            ingest_stats.append(st)
            parsed_dfs.append(df_h)
            print(f"    OK [{st['mrf_layout']}] v={st['mrf_version']} ms_drg_rows={st['emitted_target_ms_drg_rows']} collisions={st['emitted_non_ms_drg_collisions']}")

    raw_all = pd.concat(parsed_dfs, ignore_index=True)
    print(f"  Total candidate rows ingested: {len(raw_all):,}")

    print("\n=== [2/6] Normalization & Data Quality Reconciliation ===")
    target_drgs = load_target_drgs()
    reconciled_df, comparable_df, dq_summary = normalize_dataframe(raw_all, target_drgs)
    print(
        f"  Reconciled: total={dq_summary['total_input_rows']:,} "
        f"= accepted={dq_summary['accepted_rows']:,} "
        f"+ corrected={dq_summary['corrected_rows']:,} "
        f"+ rejected={dq_summary['rejected_rows']:,} "
        f"(ok={dq_summary['reconciled_ok']})"
    )
    print(
        f"  Comparable rows: negotiated={dq_summary['comparable_negotiated_rows']:,}, "
        f"median_allowed={dq_summary['comparable_median_allowed_rows']:,}"
    )

    print("\n=== [3/6] CMS Medicare Reference & Peer Benchmarks ===")
    table5_df = load_all_table_5()
    impact_df = load_all_impact_files()
    df_bench, hosp_bench = enrich_with_medicare_and_metadata(comparable_df, table5_df, impact_df)
    print(f"  Hospitals with CMS metadata matched: {hosp_bench['wage_index'].notna().sum()}/{len(hosp_bench)} hospital-DRG-measure cells")
    print(f"  Peer group levels: {hosp_bench['peer_group_level'].value_counts().to_dict()}")

    print("\n=== [4/6] Anomaly Detection & Template Explanations ===")
    config = load_scoring_config()
    flags_df, hosp_scored, anom_summary = detect_anomalies(df_bench, hosp_bench, config)
    print(f"  Total flags: {anom_summary['total_flags']} | by_severity={anom_summary['by_severity']} | by_level={anom_summary['by_level']}")

    print("\n=== [5/6] Validation Suite (Injection, Sensitivity, Blank Review Sheet) ===")
    inj_res = run_injection_test(df_bench, hosp_bench, config)
    print(f"  Injection test (synthetic copy): caught {inj_res['caught_total']}/{inj_res['injected_total']} (recall={inj_res['recall']})")
    sens_df = run_sensitivity_analysis(df_bench, hosp_bench, config)
    print(sens_df.to_string(index=False))
    review_n = export_manual_review_sheet(flags_df, REPORTS / "manual_review_sheet.csv", sample_size=36)
    print(f"  Exported {review_n} flags to reports/manual_review_sheet.csv (reviewer columns left BLANK)")

    print("\n=== [6/6] Saving Parquet, DuckDB & Updating Manifest ===")
    # Save Parquet (note: keep raw real hospital names OUT of anonymized exports!)
    reconciled_anon = reconciled_df.drop(columns=["ccn"], errors="ignore")
    bench_anon = df_bench.drop(columns=["ccn"], errors="ignore")
    hosp_anon = hosp_scored.drop(columns=["ccn"], errors="ignore")
    flags_export = flags_df.drop(columns=["methods_triggered"], errors="ignore") if len(flags_df) else flags_df

    reconciled_anon.to_parquet(PROCESSED / "reconciled_rows.parquet", index=False)
    bench_anon.to_parquet(PROCESSED / "benchmarked_rows.parquet", index=False)
    hosp_anon.to_parquet(PROCESSED / "hospital_drg_benchmarks.parquet", index=False)
    if len(flags_export):
        flags_export.to_parquet(PROCESSED / "flags.parquet", index=False)
    sens_df.to_csv(REPORTS / "sensitivity_analysis.csv", index=False)
    target_drgs.to_parquet(PROCESSED / "target_drgs.parquet", index=False)

    # Save anonymized hospital profile summary (NO real names, NO CCNs!)
    h_meta_rows = []
    for st in ingest_stats:
        anon = st["hospital_anon_id"]
        sub = hosp_anon[hosp_anon["hospital_anon_id"] == anon]
        h_meta_rows.append({
            "hospital_anon_id": anon,
            "state": sub["state"].iloc[0] if len(sub) else "",
            "urban_rural": sub["urban_rural"].iloc[0] if len(sub) else "",
            "teaching_tier": sub["teaching_tier"].iloc[0] if len(sub) else "",
            "size_tier": sub["size_tier"].iloc[0] if len(sub) else "",
            "beds": float(sub["beds"].iloc[0]) if len(sub) and pd.notna(sub["beds"].iloc[0]) else None,
            "ownership": sub["ownership"].iloc[0] if len(sub) else "",
            "wage_index": float(sub["wage_index"].iloc[0]) if len(sub) and pd.notna(sub["wage_index"].iloc[0]) else None,
            "operating_ccr": float(sub["operating_ccr"].iloc[0]) if len(sub) and pd.notna(sub["operating_ccr"].iloc[0]) else None,
            "mrf_layout": st.get("mrf_layout", ""),
            "mrf_version": st.get("mrf_version", ""),
            "mrf_last_updated_on": st.get("mrf_last_updated_on", ""),
            "fiscal_year": st.get("fiscal_year"),
            "total_input_rows": st.get("total_input_rows", st.get("total_input_items", 0)),
            "emitted_ms_drg_rows": st.get("emitted_target_ms_drg_rows", 0),
            "emitted_collisions": st.get("emitted_non_ms_drg_collisions", 0),
            "drg_types_seen": ", ".join(st.get("drg_types_seen", [])),
        })
    h_meta_df = pd.DataFrame(h_meta_rows)
    h_meta_df.to_parquet(PROCESSED / "hospitals_anon.parquet", index=False)

    # Save JSON summaries for fast API serving
    pipeline_summary = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "hospital_count": int(len(h_meta_df)),
        "states": sorted(h_meta_df["state"].dropna().unique().tolist()),
        "layouts": h_meta_df["mrf_layout"].value_counts().to_dict(),
        "dq_summary": dq_summary,
        "anomaly_summary": anom_summary,
        "validation_injection": inj_res,
        "ipps_base_rates": IPPS_BASE_RATES,
        "scoring_config": config,
        "total_raw_mrf_rows_scanned": int(sum(int(x.get("total_input_rows", 0) or 0) for x in h_meta_rows)),
    }
    (PROCESSED / "pipeline_summary.json").write_text(json.dumps(pipeline_summary, indent=2), encoding="utf-8")

    # Build DuckDB database when _duckdb native binary is allowed; Parquet store is always written.
    if DUCKDB_AVAILABLE:
        if DB_PATH.exists():
            DB_PATH.unlink()
        con = duckdb.connect(str(DB_PATH))
        con.register("reconciled_df", reconciled_anon)
        con.register("bench_df", bench_anon)
        con.register("hosp_df", hosp_anon)
        con.register("h_meta_df", h_meta_df)
        con.register("target_drgs_df", target_drgs)
        con.register("sens_df", sens_df)
        con.execute("CREATE TABLE reconciled_rows AS SELECT * FROM reconciled_df")
        con.execute("CREATE TABLE benchmarked_rows AS SELECT * FROM bench_df")
        con.execute("CREATE TABLE hospital_drg_benchmarks AS SELECT * FROM hosp_df")
        con.execute("CREATE TABLE hospitals_anon AS SELECT * FROM h_meta_df")
        con.execute("CREATE TABLE target_drgs AS SELECT * FROM target_drgs_df")
        con.execute("CREATE TABLE sensitivity_analysis AS SELECT * FROM sens_df")
        if len(flags_export):
            con.register("flags_df", flags_export)
            con.execute("CREATE TABLE flags AS SELECT * FROM flags_df")
        else:
            con.execute("CREATE TABLE flags (flag_id VARCHAR)")
        con.close()
        storage_note = f"DuckDB ({DB_PATH.name}) + Parquet"
    else:
        storage_note = "Parquet (DuckDB DLL blocked by local OS Application Control policy)"

    pipeline_summary["storage_backend"] = storage_note
    (PROCESSED / "pipeline_summary.json").write_text(json.dumps(pipeline_summary, indent=2), encoding="utf-8")

    update_manifest_with_cohort(cohort, ingest_stats)
    print(f"\nDONE! Storage backend: {storage_note}")
    print(f"Manifest updated at {MANIFEST}")


if __name__ == "__main__":
    main()
