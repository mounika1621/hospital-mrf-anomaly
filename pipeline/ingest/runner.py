"""Dispatch and persist streaming ingestion results to Parquet + summary JSON."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.ingest.common import OUTPUT_COLUMNS, detect_file_layout
from pipeline.ingest.csv_tall import parse_csv_tall
from pipeline.ingest.csv_wide import parse_csv_wide
from pipeline.ingest.json_stream import parse_json_stream

PROCESSED_PARSED = ROOT / "data" / "processed" / "parsed_raw"


def ingest_mrf(path: Path, hospital_anon_id: str, ccn: str, out_dir: Path = PROCESSED_PARSED) -> dict:
    """Detect layout, stream-parse an MRF, write Parquet + ingest summary JSON."""
    out_dir.mkdir(parents=True, exist_ok=True)
    layout = detect_file_layout(path)
    if layout == "csv_tall":
        gen, stats = parse_csv_tall(path, hospital_anon_id, ccn)
    elif layout == "csv_wide":
        gen, stats = parse_csv_wide(path, hospital_anon_id, ccn)
    elif layout == "json":
        gen, stats = parse_json_stream(path, hospital_anon_id, ccn)
    else:
        raise ValueError(f"Unsupported layout: {layout}")

    rows = list(gen)
    df = pd.DataFrame(rows, columns=OUTPUT_COLUMNS)
    # Enforce stable dtypes for Parquet consistency across hospitals
    str_cols = [
        "hospital_anon_id", "ccn", "mrf_version", "mrf_layout", "mrf_last_updated_on",
        "description", "code_raw", "ms_drg_code", "code_type", "setting",
        "payer_name", "plan_name", "methodology", "negotiated_algorithm",
        "count_raw", "additional_generic_notes", "additional_payer_notes",
        "source_file", "source_row_ref",
    ]
    float_cols = [
        "gross_charge", "discounted_cash", "negotiated_dollar", "negotiated_percentage",
        "median_amount", "p10_amount", "p90_amount", "estimated_amount",
        "min_charge", "max_charge",
    ]
    for c in str_cols:
        df[c] = df[c].fillna("").astype(str)
    for c in float_cols:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["fiscal_year"] = pd.to_numeric(df["fiscal_year"], errors="coerce").astype("Int64")
    df["is_target_ms_drg"] = df["is_target_ms_drg"].astype(bool)
    df["is_non_ms_drg_collision"] = df["is_non_ms_drg_collision"].astype(bool)

    parquet_path = out_dir / f"{ccn}_parsed.parquet"
    df.to_parquet(parquet_path, index=False)

    # Compute rich quick summary
    ms_df = df[df["is_target_ms_drg"]]
    stats["parquet_path"] = str(parquet_path)
    stats["unique_target_ms_drgs"] = sorted(ms_df["ms_drg_code"].unique().tolist())
    stats["unique_payers_ms_drg"] = int(ms_df["payer_name"].nunique())
    stats["methodologies_ms_drg"] = ms_df["methodology"].str.lower().value_counts().to_dict()
    stats["median_amount_present_rows"] = int(ms_df["median_amount"].notna().sum())
    stats["censored_count_rows"] = int(ms_df["count_raw"].str.contains("through", case=False, na=False).sum())

    summary_path = out_dir / f"{ccn}_summary.json"
    summary_path.write_text(json.dumps(stats, indent=2), encoding="utf-8")
    return stats


def run_pilots() -> list[dict]:
    pilots = [
        ("360085_osu_wexner_standardcharges.csv.zip", "Hospital B", "360085"),
        ("390256_penn_state_hershey_standardcharges.csv", "Hospital O", "390256"),
        ("360079_kettering_main_standardcharges.json", "Hospital H", "360079"),
    ]
    raw_dir = ROOT / "data" / "raw" / "mrfs"
    summaries = []
    for fname, anon_id, ccn in pilots:
        print(f"=== Ingesting {anon_id} ({ccn}) from {fname} ===")
        st = ingest_mrf(raw_dir / fname, anon_id, ccn)
        summaries.append(st)
        print(json.dumps(st, indent=2))
    return summaries


if __name__ == "__main__":
    run_pilots()
