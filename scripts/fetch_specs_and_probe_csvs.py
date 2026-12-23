"""Download official CMS HPT v2.x/v3.0 templates & schemas and inspect extra hpt_txt files."""
from __future__ import annotations

import json
import re
from pathlib import Path
from urllib.parse import quote

import requests

ROOT = Path(__file__).resolve().parents[1]
SPECS_DIR = ROOT / "docs" / "cms_specs"
CMS_TMPL = SPECS_DIR / "templates"
HPT_DIR = SPECS_DIR / "hpt_txt"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}

GITHUB_FILES = [
    "Machine-readable file/documentation/CSV/README.md",
    "Machine-readable file/documentation/JSON/README.md",
    "Machine-readable file/documentation/CSV/templates/V3.0.0_Tall_CSV_Format_Template.csv",
    "Machine-readable file/documentation/CSV/templates/V3.0.0_Wide_CSV_Format_Template.csv",
    "Machine-readable file/documentation/JSON/schemas/V3.0.0_Hospital_price_transparency_schema.json",
    "Machine-readable file/archive/documentation/CSV/templates/V2.0.0_Tall_CSV_Format_Template.csv",
    "Machine-readable file/archive/documentation/CSV/templates/V2.0.0_Wide_CSV_Format_Template.csv",
    "Machine-readable file/archive/documentation/JSON/schemas/V2.2.1_Hospital_price_transparency_schema.json",
]

RAW_BASE = "https://raw.githubusercontent.com/CMSgov/hospital-price-transparency/master/"


def download_templates():
    CMS_TMPL.mkdir(parents=True, exist_ok=True)
    for rel in GITHUB_FILES:
        url = RAW_BASE + quote(rel)
        dest = CMS_TMPL / Path(rel).name
        try:
            r = requests.get(url, headers=HEADERS, timeout=30)
            r.raise_for_status()
            dest.write_bytes(r.content)
            print(f"OK spec: {dest.name} ({len(r.content):,} bytes)")
        except Exception as exc:
            print(f"ERR spec {rel}: {exc}")


def inspect_hpt_txt_keys():
    print("\n=== Saved cms-hpt.txt files ===")
    for p in sorted(HPT_DIR.glob("*.txt")):
        txt = p.read_text(encoding="utf-8", errors="replace")
        urls = re.findall(r"https?://\S+", txt)
        mrf_urls = [u for u in urls if "standardcharges" in u.lower() or "mrf" in u.lower()]
        print(f"  {p.name}: bytes={len(txt)}, mrf_urls={len(mrf_urls)}, sample={mrf_urls[0][:100] if mrf_urls else 'NONE'}")


def probe_more_mrfs():
    """Peek first 4KB of Penn State Hershey, WellSpan York, AHN, UH, UPMC Presbyterian, Adena Regional."""
    targets = [
        ("Penn State Hershey", "https://www.pennstatehealth.org/sites/default/files/Finance/Apr-2026/251854772_the-milton-s.-hershey-medical-center_standardcharges.csv"),
        ("Adena Regional", "https://sthpiprd.blob.core.windows.net/machine-readable-files/10272/314379443_adena-health-system_standardcharges.csv"),
        ("UH Cleveland", "https://sthpiprd.blob.core.windows.net/machine-readable-files/7901/341567805-1043397292_university-hospitals-health-system_standardcharges.csv"),
        ("HUP", "https://tupa-q-001.sitecorecontenthub.cloud/api/public/content/231352685_the-trustees-of-the-university-of-pennsylvania-dba-the-hospital-of-the-univer_standardcharges.csv"),
        ("AHN Allegheny General", "https://www.ahn.org/content/dam/ahn/en/dmxahn/documents/patients-visitors/patients/financial-services/hospital-charges/250969492-1285667493_west-penn-allegheny-health-system-inc_standardcharges.csv"),
        ("Jefferson TJUH", "https://use2webtechstgpricelist.blob.core.windows.net/pricelist/Complete%20File/232829095_thomas-jefferson-university-hospital_standardcharges.csv"),
        ("WellSpan Gettysburg", "https://edge.sitecorecloud.io/269a6006063e-wellspanxmcef9f-production4406-c241/media/Project/Wellspan-Site-Tenant/wellspan-site/data/media/files/Patient-Resources/Cost/231352220_gettysburg-hospital_standardcharges.csv"),
    ]
    # Also try finding UPMC Presbyterian & WellSpan York in their txt
    for name, fn in [
        ("upmc", "https_www_upmc_com_cms_hpt_txt.txt"),
        ("wellspan", "https_www_wellspan_org_cms_hpt_txt.txt"),
        ("cc", "https_my_clevelandclinic_org_cms_hpt_txt.txt"),
    ]:
        p = HPT_DIR / fn
        if p.exists():
            txt = p.read_text(encoding="utf-8", errors="replace")
            for line in txt.splitlines():
                if any(k in line.lower() for k in ["presbyterian", "york", "clevelandclinic/clevelandclinic", "shady"]):
                    print(f"  [{name}] {line.strip()}")

    print("\n=== Probing CSV layouts (tall vs wide) ===")
    probes = []
    for label, url in targets:
        rec = {"label": label, "url": url}
        try:
            hr = requests.head(url, headers=HEADERS, timeout=20, allow_redirects=True)
            cl = hr.headers.get("Content-Length")
            rec["head_status"] = hr.status_code
            rec["size_mb"] = round(int(cl) / (1024 * 1024), 2) if cl and cl.isdigit() else None
            rr = requests.get(url, headers={**HEADERS, "Range": "bytes=0-16383"}, timeout=20, allow_redirects=True)
            txt = rr.content.decode("utf-8-sig", errors="replace")
            lines = txt.splitlines()
            header_line = lines[2] if len(lines) >= 3 else (lines[0] if lines else "")
            meta_line = lines[1][:200] if len(lines) >= 2 else ""
            is_wide = "negotiated_dollar|" in header_line.lower() or "standard_charge|" in header_line.lower() and header_line.count("|") > 20
            rec["meta_line_preview"] = meta_line
            rec["header_col_count_est"] = header_line.count(",") + 1
            rec["header_preview"] = header_line[:400]
            rec["looks_wide"] = header_line.count(",") > 30
            print(f"  {label}: {rec['size_mb']} MB, http={hr.status_code}, cols~={rec['header_col_count_est']}, wide={rec['looks_wide']}")
        except Exception as exc:
            rec["error"] = str(exc)
            print(f"  {label}: ERR {exc}")
        probes.append(rec)
    (SPECS_DIR / "csv_layout_probe.json").write_text(json.dumps(probes, indent=2), encoding="utf-8")


if __name__ == "__main__":
    download_templates()
    inspect_hpt_txt_keys()
    probe_more_mrfs()
