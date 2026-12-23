"""Shared helpers for CMS HPT v2.x/v3.0 streaming parsers."""
from __future__ import annotations

import csv
import io
import re
import zipfile
from contextlib import contextmanager
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from typing import Iterator, TextIO

TARGET_DRGS = {"871", "872", "470", "469", "291", "292", "293", "064", "065", "066"}

DRG_CODE_TYPES = {
    "MS-DRG", "DRG", "APR-DRG", "AP-DRG", "APS-DRG", "R-DRG", "S-DRG", "TRIS-DRG", "MS-LTC-DRG"
}

OUTPUT_COLUMNS = [
    "hospital_anon_id",
    "ccn",
    "mrf_version",
    "mrf_layout",
    "mrf_last_updated_on",
    "fiscal_year",
    "description",
    "code_raw",
    "ms_drg_code",
    "code_type",
    "is_target_ms_drg",
    "is_non_ms_drg_collision",
    "setting",
    "payer_name",
    "plan_name",
    "methodology",
    "gross_charge",
    "discounted_cash",
    "negotiated_dollar",
    "negotiated_percentage",
    "negotiated_algorithm",
    "median_amount",
    "p10_amount",
    "p90_amount",
    "estimated_amount",
    "count_raw",
    "min_charge",
    "max_charge",
    "additional_generic_notes",
    "additional_payer_notes",
    "source_file",
    "source_row_ref",
]


def parse_float(val: object) -> float | None:
    """Safely convert numeric string / Decimal / number to float; return None if blank or unparseable."""
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, Decimal):
        return float(val)
    s = str(val).strip()
    if not s or s.lower() in {"nan", "null", "none", "n/a", "na", "-"}:
        return None
    # Strip currency symbol and commas
    s = s.replace("$", "").replace(",", "").strip()
    if s.endswith("%"):
        s = s[:-1].strip()
    try:
        return float(s)
    except ValueError:
        return None


def clean_str(val: object) -> str:
    if val is None:
        return ""
    return " ".join(str(val).replace("\xa0", " ").split()).strip()


def normalize_drg_code(raw_code: object) -> str:
    """Zero-pad numeric DRG codes to 3 digits (e.g., '64' -> '064')."""
    s = clean_str(raw_code)
    if not s:
        return ""
    # Handle codes like '064.0' or 'MS-DRG 064'
    m = re.fullmatch(r"(\d{1,3})(?:\.0+)?", s)
    if m:
        return m.group(1).zfill(3)
    return s


def normalize_code_type(raw_type: object) -> str:
    s = clean_str(raw_type).upper()
    s = s.replace("_", "-").replace(" ", "-")
    return s


def infer_fiscal_year(date_str: str) -> int | None:
    """Map an MRF effective/update date to CMS Federal Fiscal Year (Oct 1 - Sep 30)."""
    s = clean_str(date_str)
    if not s:
        return None
    dt = None
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%m-%d-%Y", "%Y/%m/%d", "%B %d, %Y", "%b %d, %Y"):
        try:
            dt = datetime.strptime(s[:10] if len(s) >= 10 and fmt in ("%Y-%m-%d", "%Y/%m/%d") else s, fmt)
            break
        except ValueError:
            continue
    if dt is None:
        # Try regex extraction of YYYY-MM-DD or MM/DD/YYYY
        m1 = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})", s)
        m2 = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", s)
        if m1:
            dt = datetime(int(m1.group(1)), int(m1.group(2)), int(m1.group(3)))
        elif m2:
            dt = datetime(int(m2.group(3)), int(m2.group(1)), int(m2.group(2)))
    if dt is None:
        return None
    return dt.year + 1 if dt.month >= 10 else dt.year


def is_inpatient_setting(setting_raw: str) -> bool:
    s = clean_str(setting_raw).lower()
    # Keep inpatient and both; blank setting is kept only for QA flagging if explicitly MS-DRG
    return s in {"inpatient", "both", "inpatient/outpatient", "inp"}


@contextmanager
def open_text_stream(path: Path) -> Iterator[TextIO]:
    """Open plain .csv or .csv.zip as a streaming UTF-8-SIG text handle (no full file in memory)."""
    if path.suffix.lower() == ".zip":
        with zipfile.ZipFile(path, "r") as zf:
            csv_members = [n for n in zf.namelist() if n.lower().endswith(".csv")]
            member = csv_members[0] if csv_members else zf.namelist()[0]
            with zf.open(member, "r") as raw:
                wrapper = io.TextIOWrapper(raw, encoding="utf-8-sig", errors="replace", newline="")
                yield wrapper
    else:
        with path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
            yield f


def extract_csv_metadata(meta_header: list[str], meta_values: list[str]) -> dict[str, str]:
    """Extract hospital_name, last_updated_on, version from CMS CSV rows 1 & 2."""
    meta = {"hospital_name": "", "last_updated_on": "", "version": "", "location_name": ""}
    for i, col in enumerate(meta_header):
        key = clean_str(col).lower()
        val = clean_str(meta_values[i]) if i < len(meta_values) else ""
        if key == "hospital_name":
            meta["hospital_name"] = val
        elif key == "last_updated_on":
            meta["last_updated_on"] = val
        elif key == "version":
            meta["version"] = val
        elif key in {"location_name", "hospital_location"}:
            meta["location_name"] = val
    return meta


def find_code_col_pairs(headers: list[str]) -> list[tuple[int, int]]:
    """Find all (code_idx, type_idx) pairs for code|1, code|2, ..., code|N."""
    lower_map = {clean_str(h).lower(): idx for idx, h in enumerate(headers)}
    pairs: list[tuple[int, int]] = []
    for key, code_idx in lower_map.items():
        m = re.fullmatch(r"code\|(\d+)", key)
        if m:
            type_key = f"code|{m.group(1)}|type"
            if type_key in lower_map:
                pairs.append((code_idx, lower_map[type_key]))
    pairs.sort(key=lambda x: x[0])
    return pairs


def detect_csv_layout(headers: list[str]) -> str:
    """Detect whether a CMS CSV header is tall or wide."""
    lower = [clean_str(h).lower() for h in headers]
    if "payer_name" in lower and "plan_name" in lower:
        return "csv_tall"
    wide_hits = sum(
        1 for h in lower
        if h.startswith("standard_charge|") and h.count("|") >= 3
        and h.endswith(("|negotiated_dollar", "|negotiated_percentage", "|negotiated_algorithm", "|methodology"))
    )
    if wide_hits > 0:
        return "csv_wide"
    return "csv_tall"


def detect_file_layout(path: Path) -> str:
    if path.suffix.lower() == ".json":
        return "json"
    with open_text_stream(path) as f:
        r = csv.reader(f)
        _ = next(r, [])
        _ = next(r, [])
        hdr = next(r, [])
    return detect_csv_layout(hdr)
