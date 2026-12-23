"""Build config/cohort_hospitals.csv strictly from the 16 verified real OH/PA MRFs on disk."""
from __future__ import annotations

import csv
import hashlib
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW_MRFS = ROOT / "data" / "raw" / "mrfs"
RAW_CMS = ROOT / "data" / "raw" / "cms"
COHORT_CSV = ROOT / "config" / "cohort_hospitals.csv"

VERIFIED = [
    ("360003", "OH", "University of Cincinnati Medical Center", "360003_uc_medical_center_standardcharges.json", "https://www.uchealth.com/content/dam/uchealth/json-files/311479038_University-of-Cincinnati-Medical-Center_StandardCharges.json"),
    ("360006", "OH", "OhioHealth Riverside Methodist Hospital", "360006_ohiohealth_riverside_standardcharges.json", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_riverside-methodist-hospital_standardcharges.json"),
    ("360017", "OH", "OhioHealth Grant Medical Center", "360017_ohiohealth_grant_standardcharges.json", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_grant-medical-center_standardcharges.json"),
    ("360026", "OH", "Kettering Health Greene Memorial", "360026_kettering_greene_standardcharges.json", "https://ketteringhealth.org/wp-content/uploads/2026/03/310809436_1255317848_greene-memorial-hospital-inc_standardcharges.json"),
    ("360079", "OH", "Kettering Health Main Campus", "360079_kettering_main_standardcharges.json", "https://ketteringhealth.org/wp-content/uploads/2026/03/310621866_1043233984_kettering-medical-center-_standardcharges.json"),
    ("360085", "OH", "Ohio State University Hospitals", "360085_osu_wexner_standardcharges.csv.zip", "https://wexnermedical.osu.edu/Files/31-1340739_OHIO-STATE-UNIVERSITY-HOSPITALS_standardcharges.csv.zip"),
    ("360132", "OH", "Kettering Health Hamilton", "360132_kettering_hamilton_standardcharges.json", "https://ketteringhealth.org/wp-content/uploads/2026/03/310536662_1104867167_fort-hamilton-hospital_standardcharges.json"),
    ("360133", "OH", "Kettering Health Dayton", "360133_kettering_dayton_standardcharges.json", "https://ketteringhealth.org/wp-content/uploads/2026/03/310564121_1053339507_dayton-osteopathic-hospital_standardcharges.json"),
    ("360152", "OH", "OhioHealth Doctors Hospital", "360152_ohiohealth_doctors_standardcharges.json", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314394942_doctors-hospital_standardcharges.json"),
    ("360170", "OH", "OhioHealth Berger Hospital", "360170_ohiohealth_berger_standardcharges.json", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/384105653_berger-hospital_standardcharges.json"),
    ("360210", "OH", "OhioHealth Grady Memorial Hospital", "360210_ohiohealth_grady_standardcharges.json", "https://www.ohiohealth.com/siteassets/patients-and-visitors/preparing-for-your-visit/out-of-pocket-estimates/314379436_grady-memorial-hospital_standardcharges.json"),
    ("360354", "OH", "UC Health West Chester Hospital", "360354_uc_west_chester_standardcharges.json", "https://www.uchealth.com/content/dam/uchealth/json-files/311588499_West-Chester-Hospital_StandardCharges.json"),
    ("390004", "PA", "Penn State Health Holy Spirit Medical Center", "390004_penn_state_holy_spirit_standardcharges.csv", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/231512747_penn-state-health-holy-spirit-medical-center_standardcharges.csv"),
    ("390256", "PA", "Penn State Health Milton S. Hershey Medical Center", "390256_penn_state_hershey_standardcharges.csv", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/251854772_the-milton-s.-hershey-medical-center_standardcharges.csv"),
    ("390336", "PA", "Penn State Health Hampden Medical Center", "390336_penn_state_hampden_standardcharges.csv", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/851608328_penn-state-health-hampden-medical-center_standardcharges.csv"),
    ("390339", "PA", "Penn State Health Lancaster Medical Center", "390339_penn_state_lancaster_standardcharges.csv", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/851620990_penn-state-health-lancaster-medical-center_standardcharges.csv"),
]

def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def load_impact_names() -> dict[str, str]:
    p = RAW_CMS / "fy2026_impact_file" / "FY 2026 IPPS Final Rule Impact File.txt"
    out = {}
    for ln in p.read_text(encoding="latin-1").splitlines()[2:]:
        parts = ln.split("\t")
        if parts and parts[0].strip().isdigit():
            out[parts[0].strip().zfill(6)] = parts[1].strip().strip('"')
    return out

names = load_impact_names()
today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
rows = []
for i, (ccn, st, label, fname, url) in enumerate(VERIFIED):
    p = RAW_MRFS / fname
    assert p.exists(), f"Missing {p}"
    rows.append({
        "hospital_anon_id": f"Hospital {chr(65 + i)}",
        "ccn": ccn,
        "hospital_name": label,
        "cms_impact_name": names[ccn],
        "state": st,
        "filename": fname,
        "source_url": url,
        "size_bytes": p.stat().st_size,
        "sha256": sha256_file(p),
        "download_date": today,
    })

with COHORT_CSV.open("w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)
print(f"Saved {len(rows)} verified real OH/PA hospitals to {COHORT_CSV}")
