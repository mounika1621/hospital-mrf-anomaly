"""Probe and download additional real OH/PA hospital MRFs from verified cms-hpt.txt files.

Goals:
- Reach 15-20 unique IPPS acute-care hospitals across OH and PA
- Mix of urban/rural, teaching/non-teaching, large/medium/small, and ALL 3 CMS layouts
- Skip huge (>450 MB) or duplicate/non-acute/psych/rehab/children's files so laptop runs stay fast
- Verify every downloaded hospital maps to a real CCN in the CMS FY 2026 Impact File
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW_CMS = ROOT / "data" / "raw" / "cms"
RAW_MRFS = ROOT / "data" / "raw" / "mrfs"
SPECS_DIR = ROOT / "docs" / "cms_specs"
HPT_DIR = SPECS_DIR / "hpt_txt"
CONFIG_COHORT = ROOT / "config" / "cohort_hospitals.csv"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}

# Verified candidate hospitals directly from our downloaded cms-hpt.txt files
# Paired with real CCNs verified against the CMS FY 2026 Impact File in this script!
CANDIDATES = [
    # Already downloaded pilots
    ("360085", "OH", "Ohio State University Hospitals", "https://wexnermedical.osu.edu/Files/31-1340739_OHIO-STATE-UNIVERSITY-HOSPITALS_standardcharges.csv.zip", "360085_osu_wexner_standardcharges.csv.zip"),
    ("390256", "PA", "Penn State Health Milton S. Hershey Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/251854772_the-milton-s.-hershey-medical-center_standardcharges.csv", "390256_penn_state_hershey_standardcharges.csv"),
    ("360079", "OH", "Kettering Health Main Campus", "https://ketteringhealth.org/wp-content/uploads/2026/03/310621866_1043233984_kettering-medical-center-_standardcharges.json", "360079_kettering_main_standardcharges.json"),
    # OhioHealth (JSON v3.0.0) - urban flagship, community teaching, suburban, rural/micro
    ("360006", "OH", "OhioHealth Riverside Methodist Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_riverside-methodist-hospital_standardcharges.json", "360006_ohiohealth_riverside_standardcharges.json"),
    ("360017", "OH", "OhioHealth Grant Medical Center", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_grant-medical-center_standardcharges.json", "360017_ohiohealth_grant_standardcharges.json"),
    ("360095", "OH", "OhioHealth Berger Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/384105653_berger-hospital_standardcharges.json", "360095_ohiohealth_berger_standardcharges.json"),
    ("360274", "OH", "OhioHealth Dublin Methodist Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_dublin-methodist-hospital_standardcharges.json", "360274_ohiohealth_dublin_standardcharges.json"),
    ("360027", "OH", "OhioHealth Doctors Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_doctors-hospital_standardcharges.json", "360027_ohiohealth_doctors_standardcharges.json"),
    ("360014", "OH", "OhioHealth Grady Memorial Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314379436_grady-memorial-hospital_standardcharges.json", "360014_ohiohealth_grady_standardcharges.json"),
    # UC Health (JSON v3.0.0)
    ("360003", "OH", "University of Cincinnati Medical Center", "https://www.uchealth.com/content/dam/uchealth/json-files/311479038_University-of-Cincinnati-Medical-Center_StandardCharges.json", "360003_uc_medical_center_standardcharges.json"),
    ("360348", "OH", "UC Health West Chester Hospital", "https://www.uchealth.com/content/dam/uchealth/json-files/311588499_West-Chester-Hospital_StandardCharges.json", "360348_uc_west_chester_standardcharges.json"),
    # Kettering Health (JSON v3.0.0)
    ("360112", "OH", "Kettering Health Hamilton", "https://ketteringhealth.org/wp-content/uploads/2026/03/310536662_1104867167_fort-hamilton-hospital_standardcharges.json", "360112_kettering_hamilton_standardcharges.json"),
    ("360175", "OH", "Kettering Health Greene Memorial", "https://ketteringhealth.org/wp-content/uploads/2026/03/310809436_1255317848_greene-memorial-hospital-inc_standardcharges.json", "360175_kettering_greene_standardcharges.json"),
    ("360133", "OH", "Kettering Health Dayton", "https://ketteringhealth.org/wp-content/uploads/2026/03/310564121_1053339507_dayton-osteopathic-hospital_standardcharges.json", "360133_kettering_dayton_standardcharges.json"),
    # Penn State Health (CSV WIDE v3.0.0!)
    ("390342", "PA", "Penn State Health Hampden Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/851608328_penn-state-health-hampden-medical-center_standardcharges.csv", "390342_penn_state_hampden_standardcharges.csv"),
    ("390004", "PA", "Penn State Health Holy Spirit Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/231512747_penn-state-health-holy-spirit-medical-center_standardcharges.csv", "390004_penn_state_holy_spirit_standardcharges.csv"),
    ("390344", "PA", "Penn State Health Lancaster Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/851620990_penn-state-health-lancaster-medical-center_standardcharges.csv", "390344_penn_state_lancaster_standardcharges.csv"),
    ("390096", "PA", "Penn State Health St. Joseph Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/231352211_st.-joseph-regional-health-network-dba-st.-joseph-medical-center_standardcharges.csv", "390096_penn_state_st_joseph_standardcharges.csv"),
    # Jefferson Health (CSV TALL!)
    ("390174", "PA", "Thomas Jefferson University Hospital", "https://use2webtechstgpricelist.blob.core.windows.net/pricelist/Complete%20File/232829095_thomas-jefferson-university-hospital_standardcharges.csv", "390174_jefferson_tjuh_standardcharges.csv"),
    # AHN (CSV TALL!)
    ("390050", "PA", "Allegheny General Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/250969492-1285667493_west-penn-allegheny-health-system-inc_standardcharges.csv", "390050_ahn_allegheny_general_standardcharges.csv"),
    ("390267", "PA", "AHN Forbes Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/250969492-1679592380_west-penn-allegheny-health-system-inc_standardcharges.csv", "390267_ahn_forbes_standardcharges.csv"),
    ("390131", "PA", "AHN Alle-Kiski / Allegheny Valley Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/251875178_alle-kiski-medical-center_standardcharges.csv", "390131_ahn_avh_standardcharges.csv"),
    ("390184", "PA", "AHN Canonsburg Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/251737079_canonsburg-general-hospital_standardcharges.csv", "390184_ahn_canonsburg_standardcharges.csv"),
    ("390115", "PA", "AHN Grove City Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/251340370_grove-city-medical-center_standardcharges.csv", "390115_ahn_grove_city_standardcharges.csv"),
]


def load_impact_lookup() -> dict[str, dict]:
    path = RAW_CMS / "fy2026_impact_file" / "FY 2026 IPPS Final Rule Impact File.txt"
    out = {}
    with path.open("r", encoding="latin-1", errors="replace") as f:
        lines = f.read().splitlines()
    hdr_idx = next(i for i, l in enumerate(lines) if l.startswith("Provider Number"))
    hdrs = [h.strip() for h in lines[hdr_idx].split("\t")]
    for ln in lines[hdr_idx + 1:]:
        parts = ln.split("\t")
        if not parts or not parts[0].strip():
            continue
        ccn = parts[0].strip().zfill(6)
        out[ccn] = {hdrs[i]: (parts[i].strip() if i < len(parts) else "") for i in range(len(hdrs))}
    return out


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_and_download(max_mb: float = 360.0) -> None:
    impact = load_impact_lookup()
    # First check exact CCN matches against Impact File Name!
    print("=== Verifying candidate CCNs against FY 2026 Impact File ===")
    verified = []
    for ccn, st, label, url, fname in CANDIDATES:
        rec = impact.get(ccn)
        if not rec:
            print(f"  MISS {ccn} {label} (not in IPPS Impact File)")
            continue
        cms_name = rec.get("Name", "")
        print(f"  MATCH {ccn} ({st}) | expected={label} | CMS='{cms_name}' | beds={rec.get('BEDS')} | {rec.get('URGEO')} | wi={rec.get('FY 2026 Wage Index')}")
        verified.append((ccn, st, label, cms_name, url, fname))

    # Also search Impact File for WellSpan York, UPMC Altoona, OhioHealth Berger/Dublin/Doctors/Grady, etc.
    print("\n=== Checking extra PA/OH names in Impact File ===")
    for needle in ["BERGER", "DUBLIN", "DOCTORS HOSPITAL", "GRADY MEMORIAL", "WEST CHESTER", "HAMPDEN", "HOLY SPIRIT", "LANCASTER MEDICAL", "ST JOSEPH", "FORBES", "ALLE-KISKI", "CANONSBURG", "GROVE CITY", "FORT HAMILTON", "GREENE MEMORIAL", "GRANDVIEW", "DAYTON OSTEOPATHIC", "YORK HOSPITAL", "UPMC PRESBYTERIAN", "UPMC ALTOONA"]:
        hits = [(k, v.get("Name",""), v.get("BEDS",""), v.get("URGEO","")) for k, v in impact.items() if (k.startswith("36") or k.startswith("39")) and needle in v.get("Name","").upper()]
        if hits:
            print(f"  {needle}: {hits[:4]}")

    # Check sizes and download up to ~18-20 verified matches under max_mb
    RAW_MRFS.mkdir(parents=True, exist_ok=True)
    cohort_rows = []
    download_log = []
    MAX_BYTES = int(max_mb * 1024 * 1024)
    # Assign clean Hospital A, B, C... labels sorted by state + CCN
    for idx, (ccn, st, label, cms_name, url, fname) in enumerate(verified):
        dest = RAW_MRFS / fname
        status = "skipped"
        size_bytes = 0
        digest = ""
        dl_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        if dest.exists() and dest.stat().st_size > 10000:
            size_bytes = dest.stat().st_size
            digest = sha256_file(dest)
            status = "ok_existing"
        else:
            try:
                hr = requests.head(url, headers=HEADERS, timeout=20, allow_redirects=True)
                cl = hr.headers.get("Content-Length")
                est_bytes = int(cl) if cl and cl.isdigit() else None
                if est_bytes and est_bytes > MAX_BYTES:
                    status = f"skipped_too_large_{est_bytes/(1024*1024):.1f}MB"
                    print(f"  SKIP (>max) {ccn} {label}: {est_bytes/(1024*1024):.1f} MB")
                elif hr.status_code not in (200, 206, 405):
                    status = f"http_{hr.status_code}"
                    print(f"  SKIP http={hr.status_code} {ccn} {label}")
                else:
                    print(f"  DL {ccn} {label} (est={(f'{est_bytes/(1024*1024):.1f}MB' if est_bytes else '?')}) ...")
                    with requests.get(url, headers=HEADERS, stream=True, timeout=(15, 30), allow_redirects=True) as r:
                        r.raise_for_status()
                        total = 0
                        too_big = False
                        tmp = dest.with_suffix(dest.suffix + ".part")
                        with tmp.open("wb") as f:
                            for chunk in r.iter_content(chunk_size=1024 * 1024):
                                if chunk:
                                    total += len(chunk)
                                    if total > MAX_BYTES:
                                        too_big = True
                                        break
                                    f.write(chunk)
                        if too_big:
                            tmp.unlink(missing_ok=True)
                            status = f"aborted_too_large_>{max_mb:.0f}MB"
                            print(f"    ABORT > {max_mb} MB")
                        else:
                            tmp.replace(dest)
                            size_bytes = dest.stat().st_size
                            digest = sha256_file(dest)
                            status = "ok_downloaded"
                            print(f"    OK {size_bytes/(1024*1024):.2f} MB")
            except Exception as exc:
                status = f"error_{type(exc).__name__}"
                print(f"    ERR {ccn} {label}: {exc}")

        download_log.append({
            "ccn": ccn, "state": st, "label": label, "cms_name": cms_name,
            "url": url, "filename": fname, "status": status,
            "size_bytes": size_bytes, "sha256": digest, "download_date": dl_date,
        })

    # Also keep cohort CSV of ONLY successfully downloaded files
    ok_logs = [d for d in download_log if d["status"].startswith("ok_")]
    # Stable anonymized IDs: Hospital A, Hospital B, ...
    for i, d in enumerate(ok_logs):
        anon = f"Hospital {chr(65 + i)}" if i < 26 else f"Hospital {i+1}"
        d["hospital_anon_id"] = anon
        cohort_rows.append({
            "hospital_anon_id": anon,
            "ccn": d["ccn"],
            "hospital_name": d["label"],
            "cms_impact_name": d["cms_name"],
            "state": d["state"],
            "filename": d["filename"],
            "source_url": d["url"],
            "size_bytes": d["size_bytes"],
            "sha256": d["sha256"],
            "download_date": d["download_date"],
        })

    with CONFIG_COHORT.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(cohort_rows[0].keys()) if cohort_rows else [])
        w.writeheader()
        w.writerows(cohort_rows)

    (SPECS_DIR / "cohort_download_log.json").write_text(json.dumps(download_log, indent=2), encoding="utf-8")
    print(f"\n=== DONE: {len(ok_logs)} verified real OH/PA MRFs ready! ===")


if __name__ == "__main__":
    verify_and_download(max_mb=360.0)
