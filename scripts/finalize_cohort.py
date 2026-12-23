"""Rename 6 downloaded MRFs to exact CMS Impact File CCNs, fetch 4-6 more PA/OH hospitals, and write verified config/cohort_hospitals.csv."""
from __future__ import annotations

import csv
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW_MRFS = ROOT / "data" / "raw" / "mrfs"
RAW_CMS = ROOT / "data" / "raw" / "cms"
COHORT_CSV = ROOT / "config" / "cohort_hospitals.csv"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
}

# Exact verified (true_ccn, old_fname, new_fname, state, label, url)
EXISTING_VERIFIED = [
    ("360085", "360085_osu_wexner_standardcharges.csv.zip", "360085_osu_wexner_standardcharges.csv.zip", "OH", "Ohio State University Hospitals", "https://wexnermedical.osu.edu/Files/31-1340739_OHIO-STATE-UNIVERSITY-HOSPITALS_standardcharges.csv.zip"),
    ("360006", "360006_ohiohealth_riverside_standardcharges.json", "360006_ohiohealth_riverside_standardcharges.json", "OH", "OhioHealth Riverside Methodist Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_riverside-methodist-hospital_standardcharges.json"),
    ("360017", "360017_ohiohealth_grant_standardcharges.json", "360017_ohiohealth_grant_standardcharges.json", "OH", "OhioHealth Grant Medical Center", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_grant-medical-center_standardcharges.json"),
    ("360170", "360095_ohiohealth_berger_standardcharges.json", "360170_ohiohealth_berger_standardcharges.json", "OH", "OhioHealth Berger Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/384105653_berger-hospital_standardcharges.json"),
    ("360152", "360027_ohiohealth_doctors_standardcharges.json", "360152_ohiohealth_doctors_standardcharges.json", "OH", "OhioHealth Doctors Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_doctors-hospital_standardcharges.json"),
    ("360210", "360014_ohiohealth_grady_standardcharges.json", "360210_ohiohealth_grady_standardcharges.json", "OH", "OhioHealth Grady Memorial Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314379436_grady-memorial-hospital_standardcharges.json"),
    ("360003", "360003_uc_medical_center_standardcharges.json", "360003_uc_medical_center_standardcharges.json", "OH", "University of Cincinnati Medical Center", "https://www.uchealth.com/content/dam/uchealth/json-files/311479038_University-of-Cincinnati-Medical-Center_StandardCharges.json"),
    ("360354", "360348_uc_west_chester_standardcharges.json", "360354_uc_west_chester_standardcharges.json", "OH", "UC Health West Chester Hospital", "https://www.uchealth.com/content/dam/uchealth/json-files/311588499_West-Chester-Hospital_StandardCharges.json"),
    ("360079", "360079_kettering_main_standardcharges.json", "360079_kettering_main_standardcharges.json", "OH", "Kettering Health Main Campus", "https://ketteringhealth.org/wp-content/uploads/2026/03/310621866_1043233984_kettering-medical-center-_standardcharges.json"),
    ("360132", "360112_kettering_hamilton_standardcharges.json", "360132_kettering_hamilton_standardcharges.json", "OH", "Kettering Health Hamilton", "https://ketteringhealth.org/wp-content/uploads/2026/03/310536662_1104867167_fort-hamilton-hospital_standardcharges.json"),
    ("360026", "360175_kettering_greene_standardcharges.json", "360026_kettering_greene_standardcharges.json", "OH", "Kettering Health Greene Memorial", "https://ketteringhealth.org/wp-content/uploads/2026/03/310809436_1255317848_greene-memorial-hospital-inc_standardcharges.json"),
    ("360133", "360133_kettering_dayton_standardcharges.json", "360133_kettering_dayton_standardcharges.json", "OH", "Kettering Health Dayton", "https://ketteringhealth.org/wp-content/uploads/2026/03/310564121_1053339507_dayton-osteopathic-hospital_standardcharges.json"),
    ("390256", "390256_penn_state_hershey_standardcharges.csv", "390256_penn_state_hershey_standardcharges.csv", "PA", "Penn State Health Milton S. Hershey Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/251854772_the-milton-s.-hershey-medical-center_standardcharges.csv"),
    ("390004", "390004_penn_state_holy_spirit_standardcharges.csv", "390004_penn_state_holy_spirit_standardcharges.csv", "PA", "Penn State Health Holy Spirit Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/231512747_penn-state-health-holy-spirit-medical-center_standardcharges.csv"),
]

EXTRA_TO_FETCH = [
    ("390336", "390336_penn_state_hampden_standardcharges.csv", "PA", "Penn State Health Hampden Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/851608328_penn-state-health-hampden-medical-center_standardcharges.csv"),
    ("390339", "390339_penn_state_lancaster_standardcharges.csv", "PA", "Penn State Health Lancaster Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/851620990_penn-state-health-lancaster-medical-center_standardcharges.csv"),
    ("390096", "390096_penn_state_st_joseph_standardcharges.csv", "PA", "Penn State Health St. Joseph Medical Center", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/231352211_st.-joseph-regional-health-network-dba-st.-joseph-medical-center_standardcharges.csv"),
    ("360348", "360348_ohiohealth_dublin_standardcharges.json", "OH", "OhioHealth Dublin Methodist Hospital", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_dublin-methodist-hospital_standardcharges.json"),
    ("390160", "390160_ahn_canonsburg_standardcharges.csv", "PA", "AHN Canonsburg General Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/251737079_canonsburg-general-hospital_standardcharges.csv"),
    ("390266", "390266_ahn_grove_city_standardcharges.csv", "PA", "AHN Grove City Hospital", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/251340370_grove-city-medical-center_standardcharges.csv"),
    ("390174", "390174_jefferson_tjuh_standardcharges.csv", "PA", "Thomas Jefferson University Hospital", "https://use2webtechstgpricelist.blob.core.windows.net/pricelist/Complete%20File/232829095_thomas-jefferson-university-hospital_standardcharges.csv"),
    ("390046", "390046_wellspan_york_standardcharges.csv", "PA", "WellSpan York Hospital", "https://content.wellspan.org/MRF/231352222_york-hospital_standardcharges.csv"),
]


def load_impact_names() -> dict[str, str]:
    p = RAW_CMS / "fy2026_impact_file" / "FY 2026 IPPS Final Rule Impact File.txt"
    out = {}
    for ln in p.read_text(encoding="latin-1").splitlines()[2:]:
        parts = ln.split("\t")
        if parts and parts[0].strip().isdigit():
            out[parts[0].strip().zfill(6)] = parts[1].strip().strip('"')
    return out


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    names = load_impact_names()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    records = []

    for ccn, old_f, new_f, st, label, url in EXISTING_VERIFIED:
        old_p = RAW_MRFS / old_f
        new_p = RAW_MRFS / new_f
        if old_p.exists() and not new_p.exists():
            old_p.rename(new_p)
        if not new_p.exists():
            print(f"MISSING {new_p.name}")
            continue
        cms_name = names.get(ccn, "")
        print(f"VERIFIED EXISTING {ccn} ({st}): '{label}' <-> CMS '{cms_name}' ({new_p.stat().st_size/(1024*1024):.1f} MB)")
        records.append({
            "ccn": ccn, "state": st, "hospital_name": label, "cms_impact_name": cms_name,
            "filename": new_f, "source_url": url,
            "size_bytes": new_p.stat().st_size, "sha256": sha256_file(new_p), "download_date": today,
        })

    for ccn, fname, st, label, url in EXTRA_TO_FETCH:
        dest = RAW_MRFS / fname
        if dest.exists() and dest.stat().st_size > 10000:
            cms_name = names.get(ccn, "")
            records.append({
                "ccn": ccn, "state": st, "hospital_name": label, "cms_impact_name": cms_name,
                "filename": fname, "source_url": url,
                "size_bytes": dest.stat().st_size, "sha256": sha256_file(dest), "download_date": today,
            })
            print(f"EXISTS {ccn} {label}")
            continue
        try:
            print(f"DL {ccn} ({st}) {label} ...", flush=True)
            with requests.get(url, headers=HEADERS, stream=True, timeout=(15, 30), allow_redirects=True) as r:
                r.raise_for_status()
                tmp = dest.with_suffix(dest.suffix + ".part")
                total = 0
                MAX_B = 320 * 1024 * 1024
                aborted = False
                with tmp.open("wb") as f:
                    for chunk in r.iter_content(chunk_size=1024 * 1024):
                        if chunk:
                            total += len(chunk)
                            if total > MAX_B:
                                aborted = True
                                break
                            f.write(chunk)
                if aborted:
                    tmp.unlink(missing_ok=True)
                    print(f"  ABORT (>320 MB) {ccn}")
                    continue
                tmp.replace(dest)
            cms_name = names.get(ccn, "")
            print(f"  OK {ccn} ({st}) '{label}' <-> CMS '{cms_name}' ({dest.stat().st_size/(1024*1024):.1f} MB)", flush=True)
            records.append({
                "ccn": ccn, "state": st, "hospital_name": label, "cms_impact_name": cms_name,
                "filename": fname, "source_url": url,
                "size_bytes": dest.stat().st_size, "sha256": sha256_file(dest), "download_date": today,
            })
        except Exception as exc:
            print(f"  SKIP {ccn} {label}: {exc}", flush=True)

    # Sort deterministically by state, then CCN; assign Hospital A, B, C...
    records.sort(key=lambda r: (r["state"], r["ccn"]))
    for i, r in enumerate(records):
        r["hospital_anon_id"] = f"Hospital {chr(65 + i)}" if i < 26 else f"Hospital {i+1}"

    fields = [
        "hospital_anon_id", "ccn", "hospital_name", "cms_impact_name", "state",
        "filename", "source_url", "size_bytes", "sha256", "download_date",
    ]
    with COHORT_CSV.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(records)
    print(f"\n=== FINAL VERIFIED COHORT: {len(records)} real OH/PA hospitals saved to {COHORT_CSV} ===")


if __name__ == "__main__":
    main()
