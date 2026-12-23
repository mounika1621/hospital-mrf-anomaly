"""Streaming parser for CMS Hospital Price Transparency CSV Tall layout (v2.x & v3.0)."""
from __future__ import annotations

import csv
from pathlib import Path
from typing import Iterator

from pipeline.ingest.common import (
    DRG_CODE_TYPES,
    TARGET_DRGS,
    clean_str,
    extract_csv_metadata,
    find_code_col_pairs,
    infer_fiscal_year,
    is_inpatient_setting,
    normalize_code_type,
    normalize_drg_code,
    open_text_stream,
    parse_float,
)


def parse_csv_tall(
    path: Path,
    hospital_anon_id: str,
    ccn: str,
) -> tuple[Iterator[dict], dict]:
    """Stream a CSV tall MRF (plain or .zip) and yield target MS-DRG & collision rows.

    Returns (generator, stats_dict) where stats_dict is populated as the generator finishes.
    """
    stats = {
        "hospital_anon_id": hospital_anon_id,
        "ccn": ccn,
        "source_file": path.name,
        "mrf_layout": "csv_tall",
        "mrf_version": "",
        "mrf_last_updated_on": "",
        "fiscal_year": None,
        "total_input_rows": 0,
        "emitted_target_ms_drg_rows": 0,
        "emitted_non_ms_drg_collisions": 0,
        "skipped_non_inpatient_target_drg": 0,
        "drg_types_seen": set(),
    }

    def _gen() -> Iterator[dict]:
        with open_text_stream(path) as f:
            reader = csv.reader(f)
            meta_hdr = next(reader, [])
            meta_vals = next(reader, [])
            headers = next(reader, [])

            meta = extract_csv_metadata(meta_hdr, meta_vals)
            fy = infer_fiscal_year(meta["last_updated_on"])
            stats["mrf_version"] = meta["version"]
            stats["mrf_last_updated_on"] = meta["last_updated_on"]
            stats["fiscal_year"] = fy

            idx = {clean_str(h).lower(): i for i, h in enumerate(headers)}
            code_pairs = find_code_col_pairs(headers)

            def get(row: list[str], key: str) -> str:
                i = idx.get(key)
                return row[i] if i is not None and i < len(row) else ""

            # Line number: header rows are 1, 2, 3 -> data starts at CSV row 4
            for row_num, row in enumerate(reader, start=4):
                stats["total_input_rows"] += 1
                if not row:
                    continue

                matched_codes: list[tuple[str, str, str]] = []
                for c_idx, t_idx in code_pairs:
                    if t_idx >= len(row) or c_idx >= len(row):
                        continue
                    ctype = normalize_code_type(row[t_idx])
                    if not ctype:
                        continue
                    if "DRG" in ctype:
                        stats["drg_types_seen"].add(ctype)
                    if ctype in DRG_CODE_TYPES or "DRG" in ctype:
                        code_raw = clean_str(row[c_idx])
                        norm_code = normalize_drg_code(code_raw)
                        if norm_code in TARGET_DRGS:
                            matched_codes.append((code_raw, norm_code, ctype))

                if not matched_codes:
                    continue

                setting_raw = clean_str(get(row, "setting"))
                # Prioritize MS-DRG match if a row carries both MS-DRG and another code type
                for code_raw, norm_code, ctype in matched_codes:
                    is_ms = ctype == "MS-DRG"
                    if is_ms and setting_raw and not is_inpatient_setting(setting_raw):
                        stats["skipped_non_inpatient_target_drg"] += 1
                        continue

                    record = {
                        "hospital_anon_id": hospital_anon_id,
                        "ccn": ccn,
                        "mrf_version": meta["version"],
                        "mrf_layout": "csv_tall",
                        "mrf_last_updated_on": meta["last_updated_on"],
                        "fiscal_year": fy,
                        "description": clean_str(get(row, "description")),
                        "code_raw": code_raw,
                        "ms_drg_code": norm_code,
                        "code_type": ctype,
                        "is_target_ms_drg": is_ms,
                        "is_non_ms_drg_collision": not is_ms,
                        "setting": setting_raw,
                        "payer_name": clean_str(get(row, "payer_name")),
                        "plan_name": clean_str(get(row, "plan_name")),
                        "methodology": clean_str(get(row, "standard_charge|methodology")),
                        "gross_charge": parse_float(get(row, "standard_charge|gross")),
                        "discounted_cash": parse_float(get(row, "standard_charge|discounted_cash")),
                        "negotiated_dollar": parse_float(get(row, "standard_charge|negotiated_dollar")),
                        "negotiated_percentage": parse_float(get(row, "standard_charge|negotiated_percentage")),
                        "negotiated_algorithm": clean_str(get(row, "standard_charge|negotiated_algorithm")),
                        "median_amount": parse_float(get(row, "median_amount")),
                        "p10_amount": parse_float(get(row, "10th_percentile")),
                        "p90_amount": parse_float(get(row, "90th_percentile")),
                        "estimated_amount": parse_float(get(row, "estimated_amount")),
                        "count_raw": clean_str(get(row, "count")),
                        "min_charge": parse_float(get(row, "standard_charge|min")),
                        "max_charge": parse_float(get(row, "standard_charge|max")),
                        "additional_generic_notes": clean_str(get(row, "additional_generic_notes")),
                        "additional_payer_notes": clean_str(get(row, "additional_payer_notes")),
                        "source_file": path.name,
                        "source_row_ref": f"csv_row:{row_num}",
                    }
                    if is_ms:
                        stats["emitted_target_ms_drg_rows"] += 1
                    else:
                        stats["emitted_non_ms_drg_collisions"] += 1
                    yield record

        stats["drg_types_seen"] = sorted(stats["drg_types_seen"])

    return _gen(), stats
