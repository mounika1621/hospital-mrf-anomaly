"""Discover and download official CMS HPT specs, CMS reference files, and verify hospital cms-hpt.txt URLs."""
from __future__ import annotations

import csv
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATA_CMS = ROOT / "data" / "raw" / "cms"
DATA_MRFS = ROOT / "data" / "raw" / "mrfs"
SPECS_DIR = ROOT / "docs" / "cms_specs"
MANIFEST_PATH = ROOT / "data" / "data_manifest.csv"
SHORTLIST_PATH = ROOT / "config" / "hospitals_shortlist.csv"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "*/*",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_file(url: str, dest: Path, timeout: int = 120) -> dict:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with requests.get(url, headers=HEADERS, stream=True, timeout=timeout, allow_redirects=True) as r:
        r.raise_for_status()
        with dest.open("wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    f.write(chunk)
    return {
        "url": url,
        "final_url": r.url,
        "path": str(dest),
        "size_bytes": dest.stat().st_size,
        "sha256": sha256_file(dest),
        "download_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "content_type": r.headers.get("Content-Type", ""),
    }


def fetch_cms_hpt_spec_files() -> list[dict]:
    """Fetch official CMS HPT documentation and template file list from GitHub API."""
    SPECS_DIR.mkdir(parents=True, exist_ok=True)
    results = []
    api_urls = [
        ("root", "https://api.github.com/repos/CMSgov/hospital-price-transparency/contents/documentation"),
        ("csv", "https://api.github.com/repos/CMSgov/hospital-price-transparency/contents/documentation/CSV"),
        ("json", "https://api.github.com/repos/CMSgov/hospital-price-transparency/contents/documentation/JSON"),
    ]
    for label, url in api_urls:
        try:
            r = requests.get(url, headers={**HEADERS, "Accept": "application/vnd.github+json"}, timeout=30)
            r.raise_for_status()
            items = r.json()
            out_path = SPECS_DIR / f"github_{label}_listing.json"
            out_path.write_text(json.dumps(items, indent=2), encoding="utf-8")
            names = [it["name"] for it in items if isinstance(it, dict) and "name" in it]
            results.append({"folder": label, "status": "ok", "files": names})
        except Exception as exc:
            results.append({"folder": label, "status": "error", "error": str(exc)})
    return results


def scrape_cms_links(page_url: str, patterns: Iterable[str]) -> list[tuple[str, str]]:
    """Return (text, absolute_url) pairs matching any regex pattern."""
    r = requests.get(page_url, headers=HEADERS, timeout=45, allow_redirects=True)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    matches = []
    seen = set()
    for a in soup.find_all("a", href=True):
        href = urljoin(r.url, a["href"])
        text = " ".join(a.get_text(" ", strip=True).split())
        blob = f"{text} {href}".lower()
        if any(re.search(pat, blob, re.IGNORECASE) for pat in patterns):
            if href not in seen:
                seen.add(href)
                matches.append((text, href))
    return matches


def discover_cms_reference_links() -> dict:
    """Discover real direct download links from official CMS landing pages."""
    pages = {
        "ipps_fy2026": (
            "https://www.cms.gov/medicare/payment/prospective-payment-systems/acute-inpatient-pps/fy-2026-ipps-final-rule-home-page",
            [r"table\s*5", r"table\s*1a", r"table\s*1b", r"table\s*1d", r"table\s*2", r"table\s*3", r"impact\s*file", r"wage\s*index"],
        ),
        "ipps_fy2025": (
            "https://www.cms.gov/medicare/payment/prospective-payment-systems/acute-inpatient-pps/fy-2025-ipps-final-rule-home-page",
            [r"table\s*5", r"table\s*1a", r"table\s*1b", r"table\s*1d", r"table\s*2", r"table\s*3", r"impact\s*file", r"wage\s*index"],
        ),
        "hcris_fy": (
            "https://www.cms.gov/data-research/statistics-trends-and-reports/cost-reports/cost-reports-by-fiscal-year",
            [r"hosp10", r"2552-10", r"fy2023", r"fy2024", r"fy2025"],
        ),
    }
    report = {}
    for key, (url, pats) in pages.items():
        try:
            report[key] = {"status": "ok", "links": scrape_cms_links(url, pats)}
        except Exception as exc:
            report[key] = {"status": "error", "error": str(exc)}

    # Check Provider Data Catalog API metadata for Hospital General Information (xubh-q36u)
    try:
        r = requests.get(
            "https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/xubh-q36u",
            headers=HEADERS,
            timeout=30,
        )
        r.raise_for_status()
        meta = r.json()
        dists = meta.get("distribution", [])
        report["hospital_general_info"] = {
            "status": "ok",
            "title": meta.get("title"),
            "modified": meta.get("modified"),
            "distributions": [
                {"mediaType": d.get("mediaType"), "downloadURL": d.get("downloadURL")}
                for d in dists
            ],
        }
    except Exception as exc:
        report["hospital_general_info"] = {"status": "error", "error": str(exc)}

    # Check CMS data.cms.gov catalog for Medicare Inpatient Hospitals - by Provider and Service
    try:
        r = requests.get("https://data.cms.gov/data.json", headers=HEADERS, timeout=45)
        r.raise_for_status()
        catalog = r.json()
        found = []
        for ds in catalog.get("dataset", []):
            title = ds.get("title", "")
            if "inpatient hospitals" in title.lower() and "provider and service" in title.lower():
                dists = [
                    {"title": d.get("title"), "mediaType": d.get("mediaType"), "downloadURL": d.get("downloadURL")}
                    for d in ds.get("distribution", [])
                ]
                found.append({"title": title, "modified": ds.get("modified"), "distributions": dists[:5]})
        report["medicare_inpatient_provider"] = {"status": "ok", "datasets": found}
    except Exception as exc:
        report["medicare_inpatient_provider"] = {"status": "error", "error": str(exc)}

    SPECS_DIR.mkdir(parents=True, exist_ok=True)
    (SPECS_DIR / "cms_discovered_links.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def probe_cms_hpt_txt() -> list[dict]:
    """Fetch cms-hpt.txt for each shortlisted hospital domain."""
    with SHORTLIST_PATH.open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))

    seen_urls: dict[str, dict] = {}
    results = []
    for row in rows:
        url = row["cms_hpt_txt_candidate"]
        if url not in seen_urls:
            try:
                r = requests.get(url, headers=HEADERS, timeout=20, allow_redirects=True)
                content_type = r.headers.get("Content-Type", "")
                text = r.text if r.status_code == 200 else ""
                is_valid = ("mrf-url" in text.lower()) or ("location-name" in text.lower())
                if is_valid:
                    safe_name = re.sub(r"[^a-z0-9]+", "_", r.url.lower()).strip("_")[:60]
                    save_path = SPECS_DIR / "hpt_txt" / f"{safe_name}.txt"
                    save_path.parent.mkdir(parents=True, exist_ok=True)
                    save_path.write_text(text, encoding="utf-8")
                    # Parse blocks
                    mrf_urls = re.findall(r"(?im)^mrf-url\s*:\s*(\S+)", text)
                    locations = re.findall(r"(?im)^location-name\s*:\s*(.+)", text)
                    seen_urls[url] = {
                        "status": "ok",
                        "http_status": r.status_code,
                        "final_url": r.url,
                        "content_type": content_type,
                        "location_count": len(locations),
                        "mrf_count": len(mrf_urls),
                        "sample_locations": [l.strip() for l in locations[:5]],
                        "sample_mrf_urls": [u.strip() for u in mrf_urls[:5]],
                        "saved_to": str(save_path),
                    }
                else:
                    seen_urls[url] = {
                        "status": "not_valid_hpt",
                        "http_status": r.status_code,
                        "final_url": r.url,
                        "content_type": content_type,
                        "preview": text[:200].replace("\n", " "),
                    }
            except Exception as exc:
                seen_urls[url] = {"status": "error", "error": str(exc)}
        results.append({
            "hospital_anon_id": row["hospital_anon_id"],
            "hospital_name": row["hospital_name"],
            "state": row["state"],
            "cms_hpt_txt_candidate": url,
            **seen_urls[url],
        })

    (SPECS_DIR / "hpt_txt_probe.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


if __name__ == "__main__":
    print("=== 1. Fetching CMS HPT GitHub spec listings ===")
    specs = fetch_cms_hpt_spec_files()
    for s in specs:
        print(s["folder"], s["status"], len(s.get("files", [])), s.get("files", [])[:10], s.get("error", ""))

    print("\n=== 2. Discovering CMS reference dataset links ===")
    links = discover_cms_reference_links()
    for k, v in links.items():
        print(k, v.get("status"), len(v.get("links", v.get("datasets", v.get("distributions", [])))), v.get("error", ""))

    print("\n=== 3. Probing hospital cms-hpt.txt files ===")
    probes = probe_cms_hpt_txt()
    ok_count = sum(1 for p in probes if p["status"] == "ok")
    print(f"Valid cms-hpt.txt found: {ok_count}/{len(probes)}")
    for p in probes:
        print(
            f"  {p['hospital_anon_id']} ({p['state']}) {p['hospital_name']}: "
            f"{p['status']} http={p.get('http_status')} mrfs={p.get('mrf_count', 0)}"
        )
