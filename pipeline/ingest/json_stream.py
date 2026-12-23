"""Streaming parser for CMS Hospital Price Transparency JSON layout (v2.x & v3.0)."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Iterator

import ijson

from pipeline.ingest.common import (
    DRG_CODE_TYPES,
    TARGET_DRGS,
    clean_str,
    infer_fiscal_year,
    is_inpatient_setting,
    normalize_code_type,
    normalize_drg_code,
    parse_float,
)


def _open_json_no_bom(path: Path):
    """Open JSON file in binary mode and skip UTF-8 BOM if present (seen in real hospital MRFs)."""
    f = path.open("rb")
    head = f.read(3)
    if head != b"\xef\xbb\xbf":
        f.seek(0)
    return f


def _read_top_level_metadata(path: Path) -> dict[str, str]:
    """Read top-level hospital metadata fields without loading standard_charge_information."""
    meta = {"hospital_name": "", "last_updated_on": "", "version": ""}
    with _open_json_no_bom(path) as f:
        prefix_bytes = f.read(8192)
    text = prefix_bytes.decode("utf-8", errors="replace")
    for key in ("hospital_name", "last_updated_on", "version"):
        m = re.search(rf'"{key}"\s*:\s*"([^"]*)"', text)
        if m:
            meta[key] = clean_str(m.group(1))
    return meta


def parse_json_stream(
    path: Path,
    hospital_anon_id: str,
    ccn: str,
) -> tuple[Iterator[dict], dict]:
    """Stream a CMS HPT JSON MRF using ijson (never loads the full JSON into memory)."""
    meta = _read_top_level_metadata(path)
    fy = infer_fiscal_year(meta["last_updated_on"])

    stats = {
        "hospital_anon_id": hospital_anon_id,
        "ccn": ccn,
        "source_file": path.name,
        "mrf_layout": "json",
        "mrf_version": meta["version"],
        "mrf_last_updated_on": meta["last_updated_on"],
        "fiscal_year": fy,
        "total_input_items": 0,
        "emitted_target_ms_drg_rows": 0,
        "emitted_non_ms_drg_collisions": 0,
        "skipped_non_inpatient_target_drg": 0,
        "drg_types_seen": set(),
    }

    def _gen() -> Iterator[dict]:
        with _open_json_no_bom(path) as f:
            for item_idx, item in enumerate(ijson.items(f, "standard_charge_information.item")):
                stats["total_input_items"] += 1
                codes = item.get("code_information") or []
                matched_codes: list[tuple[str, str, str]] = []
                for ci in codes:
                    ctype = normalize_code_type(ci.get("type", ""))
                    if "DRG" in ctype:
                        stats["drg_types_seen"].add(ctype)
                    if ctype in DRG_CODE_TYPES or "DRG" in ctype:
                        code_raw = clean_str(ci.get("code", ""))
                        norm_code = normalize_drg_code(code_raw)
                        if norm_code in TARGET_DRGS:
                            matched_codes.append((code_raw, norm_code, ctype))

                if not matched_codes:
                    continue

                desc = clean_str(item.get("description", ""))
                charges_list = item.get("standard_charges") or []

                for code_raw, norm_code, ctype in matched_codes:
                    is_ms = ctype == "MS-DRG"
                    for sc_idx, sc in enumerate(charges_list):
                        setting_raw = clean_str(sc.get("setting", ""))
                        if is_ms and setting_raw and not is_inpatient_setting(setting_raw):
                            stats["skipped_non_inpatient_target_drg"] += 1
                            continue

                        gross = parse_float(sc.get("gross_charge"))
                        cash = parse_float(sc.get("discounted_cash"))
                        min_c = parse_float(sc.get("minimum"))
                        max_c = parse_float(sc.get("maximum"))
                        gen_notes = clean_str(sc.get("additional_generic_notes", ""))

                        payers = sc.get("payers_information") or []
                        if not payers:
                            # Keep cash/gross-only rows too if present
                            record = {
                                "hospital_anon_id": hospital_anon_id,
                                "ccn": ccn,
                                "mrf_version": meta["version"],
                                "mrf_layout": "json",
                                "mrf_last_updated_on": meta["last_updated_on"],
                                "fiscal_year": fy,
                                "description": desc,
                                "code_raw": code_raw,
                                "ms_drg_code": norm_code,
                                "code_type": ctype,
                                "is_target_ms_drg": is_ms,
                                "is_non_ms_drg_collision": not is_ms,
                                "setting": setting_raw,
                                "payer_name": "",
                                "plan_name": "",
                                "methodology": "",
                                "gross_charge": gross,
                                "discounted_cash": cash,
                                "negotiated_dollar": None,
                                "negotiated_percentage": None,
                                "negotiated_algorithm": "",
                                "median_amount": None,
                                "p10_amount": None,
                                "p90_amount": None,
                                "estimated_amount": None,
                                "count_raw": "",
                                "min_charge": min_c,
                                "max_charge": max_c,
                                "additional_generic_notes": gen_notes,
                                "additional_payer_notes": "",
                                "source_file": path.name,
                                "source_row_ref": f"json_item:{item_idx}.sc:{sc_idx}",
                            }
                            if is_ms:
                                stats["emitted_target_ms_drg_rows"] += 1
                            else:
                                stats["emitted_non_ms_drg_collisions"] += 1
                            yield record
                            continue

                        for pi_idx, pi in enumerate(payers):
                            record = {
                                "hospital_anon_id": hospital_anon_id,
                                "ccn": ccn,
                                "mrf_version": meta["version"],
                                "mrf_layout": "json",
                                "mrf_last_updated_on": meta["last_updated_on"],
                                "fiscal_year": fy,
                                "description": desc,
                                "code_raw": code_raw,
                                "ms_drg_code": norm_code,
                                "code_type": ctype,
                                "is_target_ms_drg": is_ms,
                                "is_non_ms_drg_collision": not is_ms,
                                "setting": setting_raw,
                                "payer_name": clean_str(pi.get("payer_name", "")),
                                "plan_name": clean_str(pi.get("plan_name", "")),
                                "methodology": clean_str(pi.get("methodology", "")),
                                "gross_charge": gross,
                                "discounted_cash": cash,
                                "negotiated_dollar": parse_float(pi.get("standard_charge_dollar")),
                                "negotiated_percentage": parse_float(pi.get("standard_charge_percentage")),
                                "negotiated_algorithm": clean_str(pi.get("standard_charge_algorithm", "")),
                                "median_amount": parse_float(pi.get("median_amount")),
                                "p10_amount": parse_float(pi.get("10th_percentile")),
                                "p90_amount": parse_float(pi.get("90th_percentile")),
                                "estimated_amount": parse_float(pi.get("estimated_amount")),
                                "count_raw": clean_str(pi.get("count", "")),
                                "min_charge": min_c,
                                "max_charge": max_c,
                                "additional_generic_notes": gen_notes,
                                "additional_payer_notes": clean_str(pi.get("additional_payer_notes", "")),
                                "source_file": path.name,
                                "source_row_ref": f"json_item:{item_idx}.sc:{sc_idx}.pi:{pi_idx}",
                            }
                            if is_ms:
                                stats["emitted_target_ms_drg_rows"] += 1
                            else:
                                stats["emitted_non_ms_drg_collisions"] += 1
                            yield record

        stats["drg_types_seen"] = sorted(stats["drg_types_seen"])

    return _gen(), stats
