"""Phase 4: Load official downloaded CMS IPPS FY2025/FY2026 Table 1A-1E, Table 5, and Impact File."""
from __future__ import annotations

from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RAW_CMS = ROOT / "data" / "raw" / "cms"

# Exact verified national IPPS base rates read directly from downloaded Tables 1A, 1B, 1D
# (IQR quality reporter + Meaningful EHR user — standard full update)
IPPS_BASE_RATES = {
    2025: {
        "source_file": "CMS-1808-CN Tables 1A - 1E (CN).txt",
        "gt1": {"labor": 4465.41, "nonlabor": 2140.23, "labor_share": 0.676, "total": 6605.64},
        "le1": {"labor": 4095.50, "nonlabor": 2510.14, "labor_share": 0.620, "total": 6605.64},
        "capital_rate": 510.39,
    },
    2026: {
        "source_file": "CMS-1833-F Tables 1A - 1E.txt",
        "gt1": {"labor": 4456.72, "nonlabor": 2295.89, "labor_share": 0.660, "total": 6752.61},
        "le1": {"labor": 4186.62, "nonlabor": 2565.99, "labor_share": 0.620, "total": 6752.61},
        "capital_rate": 524.15,
    },
}


def _parse_table_5(txt_path: Path, fiscal_year: int) -> pd.DataFrame:
    rows = []
    with txt_path.open("r", encoding="latin-1", errors="replace") as f:
        for line in f:
            parts = [p.strip().strip('"') for p in line.rstrip("\r\n").split("\t")]
            if not parts or not parts[0].isdigit():
                continue
            code = parts[0].zfill(3)
            if len(parts) < 10:
                continue
            try:
                weight_capped = float(parts[7].replace(",", ""))
                gmlos = float(parts[8].replace(",", ""))
                amlos = float(parts[9].replace(",", ""))
            except ValueError:
                continue
            rows.append({
                "fiscal_year": fiscal_year,
                "ms_drg_code": code,
                "mdc": parts[3],
                "drg_type": parts[4],
                "ms_drg_title": parts[5],
                "relative_weight": weight_capped,
                "gmlos": gmlos,
                "amlos": amlos,
            })
    return pd.DataFrame(rows)


def load_all_table_5() -> pd.DataFrame:
    fy25 = _parse_table_5(
        RAW_CMS / "fy2025_table_5" / "FY2025 IPPS Correction Notice Table 5.txt", 2025
    )
    fy26 = _parse_table_5(
        RAW_CMS / "fy2026_table_5" / "CMS-1833-F Table 5.txt", 2026
    )
    return pd.concat([fy25, fy26], ignore_index=True)


def _parse_impact_file(txt_path: Path, fiscal_year: int) -> pd.DataFrame:
    with txt_path.open("r", encoding="latin-1", errors="replace") as f:
        lines = f.read().splitlines()
    hdr_idx = next(i for i, ln in enumerate(lines) if ln.startswith("Provider Number"))
    headers = [h.strip() for h in lines[hdr_idx].split("\t")]

    records = []
    for ln in lines[hdr_idx + 1:]:
        if not ln.strip():
            continue
        parts = ln.split("\t")
        if not parts[0].strip().isdigit():
            continue
        row = {headers[i]: (parts[i].strip() if i < len(parts) else "") for i in range(len(headers))}
        ccn = row.get("Provider Number", "").zfill(6)

        def fnum(col_substr: str) -> float | None:
            target = col_substr.lower()
            for k, v in row.items():
                if k.lower().strip('" ') == target:
                    try:
                        return float(v.replace(",", "")) if v != "" else None
                    except ValueError:
                        return None
            for k, v in row.items():
                if target in k.lower():
                    try:
                        return float(v.replace(",", "")) if v != "" else None
                    except ValueError:
                        return None
            return None

        def fstr(col_substr: str) -> str:
            target = col_substr.lower()
            for k, v in row.items():
                if k.lower().strip('" ') == target:
                    return v
            for k, v in row.items():
                if target in k.lower():
                    return v
            return ""

        beds = fnum("BEDS")
        rbr = fnum("Resident to Bed Ratio")
        if rbr is None:
            rbr = 0.0
        # Teaching tier (CMS standard heuristic: resident-to-bed >= 0.25 = Major Teaching)
        if rbr >= 0.25:
            teaching_tier = "Major Teaching"
        elif rbr > 0:
            teaching_tier = "Minor Teaching"
        else:
            teaching_tier = "Non-Teaching"

        # Bed size tier
        b = beds or 0
        if b >= 400:
            size_tier = "Large (400+)"
        elif b >= 150:
            size_tier = "Medium (150-399)"
        elif b > 0:
            size_tier = "Small (<150)"
        else:
            size_tier = "Unknown"

        urgeo = fstr("URGEO").upper()
        urban_rural = "Rural" if "RURAL" in urgeo else ("Urban" if urgeo else "Unknown")
        # Region code from Impact File variable descriptions
        region_code = fstr("REGION")
        ptype = fstr("Provider Type")
        ptype_map = {
            "0": "IPPS Acute Care",
            "7": "Rural Referral Center",
            "8": "Indian Health Service",
            "16": "Sole Community Hospital",
            "17": "SCH/RRC",
            "21": "EACH",
            "22": "EACH/RRC",
        }
        own_map = {"G": "Government", "P": "Proprietary", "V": "Voluntary/Nonprofit", "X": "Unknown"}

        records.append({
            "fiscal_year": fiscal_year,
            "ccn": ccn,
            "state_from_ccn": "OH" if ccn.startswith("36") else ("PA" if ccn.startswith("39") else ""),
            "cms_name": fstr("Name"),
            "region_code": region_code,
            "urban_rural": urban_rural,
            "cbsa_geo": fstr("Geographic Labor Market Area"),
            "wage_index": fnum("Wage Index"),
            "gaf": fnum("GAF"),
            "beds": beds,
            "size_tier": size_tier,
            "resident_to_bed_ratio": rbr,
            "teaching_tier": teaching_tier,
            "ime_op_factor": fnum("TCHOP"),
            "dsh_op_factor": fnum("DSHOPP"),
            "operating_ccr": fnum("Operating CCR"),
            "capital_ccr": fnum("Capital CCR"),
            "provider_type_code": ptype,
            "hospital_type": ptype_map.get(ptype, "IPPS Acute Care"),
            "ownership": own_map.get(fstr("Ownership Control Type").upper(), "Unknown"),
            "medicare_cases": fnum("BILLS"),
            "cmi": fnum("CMIV43") if fiscal_year == 2026 else fnum("CMIV42"),
        })
    return pd.DataFrame(records)


def load_all_impact_files() -> pd.DataFrame:
    fy25_path = RAW_CMS / "fy2025_impact_file" / "FY 2025 IPPS Impact File - Correction Notice.txt"
    fy26_path = RAW_CMS / "fy2026_impact_file" / "FY 2026 IPPS Final Rule Impact File.txt"
    dfs = []
    if fy25_path.exists():
        dfs.append(_parse_impact_file(fy25_path, 2025))
    if fy26_path.exists():
        dfs.append(_parse_impact_file(fy26_path, 2026))
    return pd.concat(dfs, ignore_index=True)
