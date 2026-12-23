"""Record verified checksums, sizes, dates, and URLs in data/data_manifest.csv."""
from __future__ import annotations

import csv
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data" / "data_manifest.csv"
RAW_CMS = ROOT / "data" / "raw" / "cms"
RAW_MRFS = ROOT / "data" / "raw" / "mrfs"
SPECS_DIR = ROOT / "docs" / "cms_specs"
PARSED_DIR = ROOT / "data" / "processed" / "parsed_raw"

FIELDNAMES = [
    "dataset_id", "category", "dataset_name", "source_url", "url_type",
    "download_date", "file_date", "fiscal_year", "size_bytes", "sha256",
    "status", "notes",
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def build_manifest() -> None:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    rows: list[dict] = [
        {
            "dataset_id": "cms_hpt_spec",
            "category": "spec",
            "dataset_name": "CMS Hospital Price Transparency GitHub Repo (v2.x & v3.0.0 templates/schemas)",
            "source_url": "https://github.com/CMSgov/hospital-price-transparency",
            "url_type": "repo_url",
            "download_date": today,
            "file_date": "",
            "fiscal_year": "2026",
            "size_bytes": "",
            "sha256": "",
            "status": "DOWNLOADED_SPECS",
            "notes": "Downloaded V2.0.0/V3.0.0 CSV tall & wide templates and V2.2.1/V3.0.0 JSON schemas into docs/cms_specs/templates/",
        },
        {
            "dataset_id": "cms_hpt_tools",
            "category": "spec",
            "dataset_name": "CMS HPT Tools Portal (TXT Generator & MRF Validator)",
            "source_url": "https://cmsgov.github.io/hpt-tool/",
            "url_type": "portal_url",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "REFERENCE",
            "notes": "Official reference portal",
        },
    ]

    # Add downloaded CMS IPPS ZIPs
    ipps_meta = {
        "fy2026_table_5.zip": ("FY 2026 IPPS Final Rule Table 5 (MS-DRG weights & GMLOS)", "2025-08", "2026"),
        "fy2026_table_1a_1e.zip": ("FY 2026 IPPS Final Rule Tables 1A-1E (Operating/Capital base rates)", "2025-08", "2026"),
        "fy2026_impact_file.zip": ("FY 2026 IPPS Final Rule Impact File (Wage index, beds, IME, DSH, CCR)", "2025-08", "2026"),
        "fy2025_table_5.zip": ("FY 2025 IPPS Final Rule & CN Table 5 (MS-DRG weights & GMLOS)", "2024-10", "2025"),
        "fy2025_table_1a_1e.zip": ("FY 2025 IPPS FR/CN/IFC Tables 1A-1E (Operating/Capital base rates)", "2024-10", "2025"),
        "fy2025_impact_file.zip": ("FY 2025 IPPS FR/CN/IFC Impact File (Wage index, beds, IME, DSH, CCR)", "2024-10", "2025"),
    }
    ipps_dl = json.loads((SPECS_DIR / "ipps_downloads.json").read_text(encoding="utf-8"))
    for rec in ipps_dl:
        fn = rec["file"]
        name, fdate, fy = ipps_meta[fn]
        rows.append({
            "dataset_id": f"cms_{fn.replace('.zip', '')}",
            "category": "cms_ipps",
            "dataset_name": name,
            "source_url": rec["source_url"],
            "url_type": "direct_zip",
            "download_date": rec.get("download_date", today),
            "file_date": fdate,
            "fiscal_year": fy,
            "size_bytes": rec.get("size_bytes", ""),
            "sha256": rec.get("sha256", ""),
            "status": "DOWNLOADED",
            "notes": f"Extracted to data/raw/cms/{fn.replace('.zip', '')}/",
        })

    # Pending manual downloads (blocked by 403 WAF on data.cms.gov)
    rows.extend([
        {
            "dataset_id": "cms_hospital_general_info",
            "category": "cms_hospital",
            "dataset_name": "Hospital General Information (xubh-q36u)",
            "source_url": "https://data.cms.gov/provider-data/dataset/xubh-q36u",
            "url_type": "landing_page",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "BLOCKED_403_MANUAL_OPTIONAL",
            "notes": "data.cms.gov returns HTTP 403 to automated requests; FY 2026 Impact File already supplies core peer fields (beds, teaching, urban/rural, ownership, wage index, CCR)",
        },
        {
            "dataset_id": "cms_medicare_inpatient_provider",
            "category": "cms_utilization",
            "dataset_name": "Medicare Inpatient Hospitals - by Provider and Service",
            "source_url": "https://data.cms.gov/provider-summary-by-type-of-service/medicare-inpatient-hospitals/medicare-inpatient-hospitals-by-provider-and-service",
            "url_type": "landing_page",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "BLOCKED_403_MANUAL_OPTIONAL",
            "notes": "data.cms.gov returns HTTP 403 to automated requests; add manually if desired for DRG-level Medicare discharge counts & actual avg payments",
        },
        {
            "dataset_id": "cms_hcris_sas",
            "category": "cms_cost_report",
            "dataset_name": "CMS HCRIS Hospital 2552-10 SAS/Reports Archive",
            "source_url": "https://downloads.cms.gov/files/hcris/hosp10-sas.zip",
            "url_type": "direct_zip",
            "download_date": "",
            "file_date": "",
            "fiscal_year": "",
            "size_bytes": "",
            "sha256": "",
            "status": "PENDING_PHASE_4_OPTIONAL",
            "notes": "FY 2026 Impact File already contains Operating CCR and Capital CCR sourced from March 2025 PSF / FY22-23 cost reports",
        },
    ])

    # Pilot MRFs
    pilots = json.loads((SPECS_DIR / "pilot_downloads.json").read_text(encoding="utf-8"))
    for p in pilots:
        ccn = p["ccn"]
        sp = PARSED_DIR / f"{ccn}_summary.json"
        file_date = ""
        fy = ""
        if sp.exists():
            st = json.loads(sp.read_text(encoding="utf-8"))
            file_date = st.get("mrf_last_updated_on", "")
            fy = str(st.get("fiscal_year") or "")
        rows.append({
            "dataset_id": f"mrf_{ccn}",
            "category": "hospital_mrf_pilot",
            "dataset_name": f"{p['hospital_anon_id']} (CCN {ccn}) - {p['detected_layout']}",
            "source_url": p["url"],
            "url_type": "direct_mrf",
            "download_date": p["download_date"],
            "file_date": file_date,
            "fiscal_year": fy,
            "size_bytes": p["size_bytes"],
            "sha256": p["sha256"],
            "status": "DOWNLOADED_AND_PARSED",
            "notes": f"Pilot file saved as data/raw/mrfs/{p['filename']}",
        })

    with MANIFEST.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDNAMES)
        w.writeheader()
        w.writerows(rows)
    print(f"Wrote {len(rows)} entries to {MANIFEST}")


if __name__ == "__main__":
    build_manifest()
