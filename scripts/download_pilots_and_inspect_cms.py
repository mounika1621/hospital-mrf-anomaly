"""Download 3 pilot MRFs and inspect downloaded CMS IPPS tables & pilot file headers."""
from __future__ import annotations

import csv
import hashlib
import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import openpyxl
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW_CMS = ROOT / "data" / "raw" / "cms"
RAW_MRFS = ROOT / "data" / "raw" / "mrfs"
SHORTLIST = ROOT / "config" / "hospitals_shortlist.csv"
SPECS_DIR = ROOT / "docs" / "cms_specs"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}

PILOTS = [
    {
        "hospital_anon_id": "Hospital B",
        "ccn": "360085",
        "filename": "360085_osu_wexner_standardcharges.csv.zip",
        "url": "https://wexnermedical.osu.edu/Files/31-1340739_OHIO-STATE-UNIVERSITY-HOSPITALS_standardcharges.csv.zip",
    },
    {
        "hospital_anon_id": "Hospital O",
        "ccn": "390256",
        "filename": "390256_penn_state_hershey_standardcharges.csv",
        "url": "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/251854772_the-milton-s.-hershey-medical-center_standardcharges.csv",
    },
    {
        "hospital_anon_id": "Hospital H",
        "ccn": "360079",
        "filename": "360079_kettering_main_standardcharges.json",
        "url": "https://ketteringhealth.org/wp-content/uploads/2026/03/310621866_1043233984_kettering-medical-center-_standardcharges.json",
    },
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_pilots() -> list[dict]:
    RAW_MRFS.mkdir(parents=True, exist_ok=True)
    recs = []
    for p in PILOTS:
        dest = RAW_MRFS / p["filename"]
        if not dest.exists():
            print(f"Downloading {p['filename']} ...")
            with requests.get(p["url"], headers=HEADERS, stream=True, timeout=300, allow_redirects=True) as r:
                r.raise_for_status()
                with dest.open("wb") as f:
                    for chunk in r.iter_content(chunk_size=1024 * 1024):
                        if chunk:
                            f.write(chunk)
        else:
            print(f"Already exists: {p['filename']}")
        size = dest.stat().st_size
        digest = sha256_file(dest)
        rec = {
            **p,
            "size_bytes": size,
            "size_mb": round(size / (1024 * 1024), 2),
            "sha256": digest,
            "download_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        }
        # Inspect header
        if dest.suffix == ".zip":
            with zipfile.ZipFile(dest, "r") as zf:
                names = zf.namelist()
                rec["zip_members"] = names
                with zf.open(names[0]) as zmember:
                    head = zmember.read(16384).decode("utf-8-sig", errors="replace")
            lines = head.splitlines()
            rec["meta_row_1"] = lines[0][:300] if len(lines) > 0 else ""
            rec["meta_row_2"] = lines[1][:300] if len(lines) > 1 else ""
            rec["col_row_3_count"] = len(next(csv.reader([lines[2]]))) if len(lines) > 2 else 0
            rec["col_row_3_sample"] = lines[2][:500] if len(lines) > 2 else ""
            rec["detected_layout"] = "csv_wide" if rec["col_row_3_count"] > 40 else "csv_tall"
        elif dest.suffix == ".csv":
            with dest.open("r", encoding="utf-8-sig", errors="replace") as f:
                l1 = f.readline().strip()
                l2 = f.readline().strip()
                l3 = f.readline().strip()
            cols = next(csv.reader([l3]))
            rec["meta_row_1"] = l1[:300]
            rec["meta_row_2"] = l2[:300]
            rec["col_row_3_count"] = len(cols)
            rec["col_row_3_first_25"] = cols[:25]
            rec["detected_layout"] = "csv_wide" if len(cols) > 40 else "csv_tall"
        elif dest.suffix == ".json":
            with dest.open("r", encoding="utf-8-sig", errors="replace") as f:
                head = f.read(1500)
            rec["json_head"] = head[:900]
            rec["detected_layout"] = "json"
        recs.append(rec)
        print(f"  OK {p['filename']} ({rec['size_mb']} MB) -> {rec['detected_layout']}")
    (SPECS_DIR / "pilot_downloads.json").write_text(json.dumps(recs, indent=2), encoding="utf-8")
    return recs


def inspect_table_5(txt_path: Path, target_codes: set[str]) -> list[dict]:
    """Read tab-delimited CMS IPPS Table 5 and extract target DRGs."""
    rows_out = []
    with txt_path.open("r", encoding="latin-1", errors="replace") as f:
        lines = [ln.rstrip("\r\n") for ln in f]
    print(f"\n--- {txt_path.name} (total lines={len(lines)}) ---")
    for ln in lines[:6]:
        print("  HDR:", ln[:180])
    for ln in lines:
        parts = ln.split("\t")
        if not parts:
            continue
        code = parts[0].strip().zfill(3) if parts[0].strip().isdigit() else ""
        if code in target_codes:
            rows_out.append({"raw": parts})
            print("  DRG:", parts)
    return rows_out


def inspect_table_1(txt_path: Path) -> None:
    print(f"\n--- {txt_path.name} ---")
    txt = txt_path.read_text(encoding="latin-1", errors="replace")
    print(txt[:2500])


def inspect_impact_files() -> None:
    target_ccns = set()
    with SHORTLIST.open("r", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            target_ccns.add(r["ccn"].strip().zfill(6))

    desc_path = RAW_CMS / "fy2026_impact_file" / "FY 2026 IPPS Final Rule Impact File - Variable Descriptions.txt"
    if desc_path.exists():
        print("\n--- FY 2026 Impact File Variable Descriptions ---")
        print(desc_path.read_text(encoding="latin-1", errors="replace")[:3500])

    txt_path = RAW_CMS / "fy2026_impact_file" / "FY 2026 IPPS Final Rule Impact File.txt"
    if txt_path.exists():
        lines = txt_path.read_text(encoding="latin-1", errors="replace").splitlines()
        print(f"\n--- FY 2026 Impact File TXT lines={len(lines)} ---")
        for ln in lines[:3]:
            print("  SAMPLE:", ln[:220])
        hits = []
        for ln in lines:
            parts = ln.split("\t") if "\t" in ln else ln.split()
            if parts and parts[0].strip().zfill(6) in target_ccns:
                hits.append(parts[:12])
        print(f"  Matched shortlisted CCNs in FY 2026 Impact File TXT: {len(hits)}/{len(target_ccns)}")


if __name__ == "__main__":
    print("=== 1. Downloading & Inspecting 3 Pilot MRFs ===")
    download_pilots()

    print("\n=== 2. Verifying MS-DRGs in CMS Table 5 (FY 2025 & FY 2026) ===")
    target = {"871", "872", "470", "469", "291", "292", "293", "064", "065", "066"}
    inspect_table_5(RAW_CMS / "fy2026_table_5" / "CMS-1833-F Table 5.txt", target)
    inspect_table_5(RAW_CMS / "fy2025_table_5" / "FY2025 IPPS Correction Notice Table 5.txt", target)

    print("\n=== 3. Inspecting Table 1A-1E (FY 2025 & FY 2026 Base Rates) ===")
    inspect_table_1(RAW_CMS / "fy2026_table_1a_1e" / "CMS-1833-F Tables 1A - 1E.txt")
    inspect_table_1(RAW_CMS / "fy2025_table_1a_1e" / "CMS-1808-CN Tables 1A - 1E (CN).txt")

    print("\n=== 4. Inspecting FY 2026 Impact File ===")
    inspect_impact_files()
