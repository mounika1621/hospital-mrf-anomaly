"""Streaming parser for CMS Hospital Price Transparency CSV Wide layout (v2.x & v3.0)."""
from __future__ import annotations

import csv
import re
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


def _unbracket(s: str) -> str:
    s = clean_str(s)
    if len(s) >= 2 and s[0] == "[" and s[-1] == "]":
        return clean_str(s[1:-1])
    return s


def _parse_wide_payer_columns(headers: list[str]) -> dict[tuple[str, str], dict[str, int]]:
    """Map (payer_name, plan_name) -> {field_name: col_index} for CMS wide CSV headers.

    Handles both bracketed headers (e.g. standard_charge|[Aetna]|[Comm]|negotiated_dollar)
    and unbracketed headers (e.g. standard_charge|Aetna|Comm|negotiated_dollar),
    across v2.x (estimated_amount) and v3.0 (median_amount, 10th_percentile, 90th_percentile, count).
    """
    sc_suffixes = {
        "negotiated_dollar",
        "negotiated_percentage",
        "negotiated_algorithm",
        "methodology",
    }
    direct_prefixes = {
        "median_amount": "median_amount",
        "10th_percentile": "p10_amount",
        "90th_percentile": "p90_amount",
        "estimated_amount": "estimated_amount",
        "count": "count_raw",
        "additional_payer_notes": "additional_payer_notes",
    }

    payer_cols: dict[tuple[str, str], dict[str, int]] = {}
    for col_idx, raw_h in enumerate(headers):
        h = clean_str(raw_h)
        hl = h.lower()
        # Pattern 1: standard_charge|<payer>|<plan>|<suffix>
        if hl.startswith("standard_charge|"):
            parts = h.split("|")
            if len(parts) >= 4:
                suffix = clean_str(parts[-1]).lower()
                if suffix in sc_suffixes:
                    # Handle rare '|' inside payer/plan name by keeping plan as second-to-last
                    payer = _unbracket("|".join(parts[1:-2]))
                    plan = _unbracket(parts[-2])
                    payer_cols.setdefault((payer, plan), {})[suffix] = col_idx
                    continue
        # Pattern 2: <metric>|<payer>|<plan>
        for prefix, canon in direct_prefixes.items():
            if hl.startswith(prefix + "|"):
                parts = h.split("|")
                if len(parts) >= 3:
                    payer = _unbracket("|".join(parts[1:-1]))
                    plan = _unbracket(parts[-1])
                    payer_cols.setdefault((payer, plan), {})[canon] = col_idx
                break
    return payer_cols


def parse_csv_wide(
    path: Path,
    hospital_anon_id: str,
    ccn: str,
) -> tuple[Iterator[dict], dict]:
    """Stream a CSV wide MRF (plain or .zip), unpivoting payer columns for target DRGs only."""
    stats = {
        "hospital_anon_id": hospital_anon_id,
        "ccn": ccn,
        "source_file": path.name,
        "mrf_layout": "csv_wide",
        "mrf_version": "",
        "mrf_last_updated_on": "",
        "fiscal_year": None,
        "total_input_rows": 0,
        "total_wide_columns": 0,
        "payer_plan_pairs": 0,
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
            stats["total_wide_columns"] = len(headers)

            idx = {clean_str(h).lower(): i for i, h in enumerate(headers)}
            code_pairs = find_code_col_pairs(headers)
            payer_cols = _parse_wide_payer_columns(headers)
            stats["payer_plan_pairs"] = len(payer_cols)

            def get_base(row: list[str], key: str) -> str:
                i = idx.get(key)
                return row[i] if i is not None and i < len(row) else ""

            def get_idx(row: list[str], col_i: int | None) -> str:
                return row[col_i] if col_i is not None and col_i < len(row) else ""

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

                setting_raw = clean_str(get_base(row, "setting"))
                desc = clean_str(get_base(row, "description"))
                gross = parse_float(get_base(row, "standard_charge|gross"))
                cash = parse_float(get_base(row, "standard_charge|discounted_cash"))
                min_c = parse_float(get_base(row, "standard_charge|min"))
                max_c = parse_float(get_base(row, "standard_charge|max"))
                gen_notes = clean_str(get_base(row, "additional_generic_notes"))

                for code_raw, norm_code, ctype in matched_codes:
                    is_ms = ctype == "MS-DRG"
                    if is_ms and setting_raw and not is_inpatient_setting(setting_raw):
                        stats["skipped_non_inpatient_target_drg"] += 1
                        continue

                    for (payer, plan), cmap in payer_cols.items():
                        neg_d_raw = get_idx(row, cmap.get("negotiated_dollar"))
                        neg_p_raw = get_idx(row, cmap.get("negotiated_percentage"))
                        neg_a_raw = get_idx(row, cmap.get("negotiated_algorithm"))
                        med_raw = get_idx(row, cmap.get("median_amount"))
                        p10_raw = get_idx(row, cmap.get("p10_amount"))
                        p90_raw = get_idx(row, cmap.get("p90_amount"))
                        est_raw = get_idx(row, cmap.get("estimated_amount"))
                        cnt_raw = get_idx(row, cmap.get("count_raw"))
                        meth_raw = get_idx(row, cmap.get("methodology"))
                        pnote_raw = get_idx(row, cmap.get("additional_payer_notes"))

                        # Skip completely empty payer/plan cells for this DRG row
                        if not any(
                            clean_str(x)
                            for x in (neg_d_raw, neg_p_raw, neg_a_raw, med_raw, est_raw, meth_raw)
                        ):
                            continue

                        record = {
                            "hospital_anon_id": hospital_anon_id,
                            "ccn": ccn,
                            "mrf_version": meta["version"],
                            "mrf_layout": "csv_wide",
                            "mrf_last_updated_on": meta["last_updated_on"],
                            "fiscal_year": fy,
                            "description": desc,
                            "code_raw": code_raw,
                            "ms_drg_code": norm_code,
                            "code_type": ctype,
                            "is_target_ms_drg": is_ms,
                            "is_non_ms_drg_collision": not is_ms,
                            "setting": setting_raw,
                            "payer_name": payer,
                            "plan_name": plan,
                            "methodology": clean_str(meth_raw),
                            "gross_charge": gross,
                            "discounted_cash": cash,
                            "negotiated_dollar": parse_float(neg_d_raw),
                            "negotiated_percentage": parse_float(neg_p_raw),
                            "negotiated_algorithm": clean_str(neg_a_raw),
                            "median_amount": parse_float(med_raw),
                            "p10_amount": parse_float(p10_raw),
                            "p90_amount": parse_float(p90_raw),
                            "estimated_amount": parse_float(est_raw),
                            "count_raw": clean_str(cnt_raw),
                            "min_charge": min_c,
                            "max_charge": max_c,
                            "additional_generic_notes": gen_notes,
                            "additional_payer_notes": clean_str(pnote_raw),
                            "source_file": path.name,
                            "source_row_ref": f"csv_row:{row_num}|payer:{payer}|plan:{plan}",
                        }
                        if is_ms:
                            stats["emitted_target_ms_drg_rows"] += 1
                        else:
                            stats["emitted_non_ms_drg_collisions"] += 1
                        yield record

        stats["drg_types_seen"] = sorted(stats["drg_types_seen"])

    return _gen(), stats
