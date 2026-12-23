"""Download official CMS HPT specs, CMS IPPS FY2025/FY2026 files, and inspect pilot MRF headers/sizes."""
from __future__ import annotations

import csv
import hashlib
import json
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
RAW_CMS = ROOT / "data" / "raw" / "cms"
SPECS_DIR = ROOT / "docs" / "cms_specs"
HPT_DIR = SPECS_DIR / "hpt_txt"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

IPPS_URLS = {
    "fy2026_table_5.zip": "https://www.cms.gov/files/zip/fy2026-ipps-fr-table-5.zip",
    "fy2026_table_1a_1e.zip": "https://www.cms.gov/files/zip/fy2026-ipps-fr-table-1a-1e.zip",
    "fy2026_impact_file.zip": "https://www.cms.gov/files/zip/fy2026-ipps-fr-impact-file.zip",
    "fy2025_table_5.zip": "https://www.cms.gov/files/zip/fy-2025-ipps-final-rule-table-5.zip",
    "fy2025_table_1a_1e.zip": "https://www.cms.gov/files/zip/fy-2025-ipps-final-rule-table-1a-1e.zip",
    "fy2025_impact_file.zip": "https://www.cms.gov/files/zip/fy-2025-ipps-fr-impact-file.zip",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path, timeout: int = 120) -> dict:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with requests.get(url, headers=HEADERS, stream=True, timeout=timeout, allow_redirects=True) as r:
        r.raise_for_status()
        with dest.open("wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    f.write(chunk)
    return {
        "source_url": url,
        "final_url": r.url,
        "file": dest.name,
        "size_bytes": dest.stat().st_size,
        "sha256": sha256_file(dest),
        "download_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
    }


def fetch_github_specs() -> dict:
    out = {}
    api_root = "https://api.github.com/repos/CMSgov/hospital-price-transparency/contents"
    r = requests.get(api_root, headers={**HEADERS, "Accept": "application/vnd.github+json"}, timeout=30)
    r.raise_for_status()
    items = r.json()
    (SPECS_DIR / "github_root.json").write_text(json.dumps(items, indent=2), encoding="utf-8")
    out["root_items"] = [it["name"] for it in items]

    # Walk top-level directories for templates / schemas
    for it in items:
        if it.get("type") == "dir" and it["name"].lower() in {"documentation", "schemas", "templates", "sample_files"}:
            sr = requests.get(it["url"], headers={**HEADERS, "Accept": "application/vnd.github+json"}, timeout=30)
            if sr.status_code == 200:
                sub = sr.json()
                out[it["name"]] = [s["name"] for s in sub if isinstance(s, dict)]
                (SPECS_DIR / f"github_{it['name']}.json").write_text(json.dumps(sub, indent=2), encoding="utf-8")
    # Also fetch full recursive tree (truncated check)
    tr = requests.get(
        "https://api.github.com/repos/CMSgov/hospital-price-transparency/git/trees/master?recursive=1",
        headers={**HEADERS, "Accept": "application/vnd.github+json"},
        timeout=30,
    )
    if tr.status_code == 200:
        tree = tr.json().get("tree", [])
        paths = [t["path"] for t in tree if t.get("type") == "blob"]
        (SPECS_DIR / "github_tree_paths.json").write_text(json.dumps(paths, indent=2), encoding="utf-8")
        out["tree_blob_count"] = len(paths)
        out["sample_templates"] = [p for p in paths if "template" in p.lower() or "schema" in p.lower()][:40]
    return out


def fetch_hcris_links() -> dict:
    url = "https://www.cms.gov/data-research/statistics-trends-and-reports/cost-reports/hospital-2552-2010-form"
    try:
        r = requests.get(url, headers=HEADERS, timeout=30, allow_redirects=True)
        r.raise_for_status()
        soup = BeautifulSoup(r.text, "html.parser")
        links = []
        for a in soup.find_all("a", href=True):
            href = urljoin(r.url, a["href"])
            txt = " ".join(a.get_text(" ", strip=True).split())
            if any(k in (txt + " " + href).lower() for k in ["hosp10", "2023", "2024", "2025", "zip"]):
                links.append([txt, href])
        return {"status": "ok", "links": links[:30]}
    except Exception as exc:
        return {"status": "error", "error": str(exc)}


def test_data_cms_downloads() -> dict:
    results = {}
    # Known public CSV endpoint pattern for PDC xubh-q36u
    candidates = {
        "pdc_general_info_api": "https://data.cms.gov/provider-data/api/1/datastore/query/xubh-q36u/0?limit=2",
        "pdc_general_info_csv_direct": "https://data.cms.gov/provider-data/sites/default/files/resources/893c372430d9d71a1c52737d01239d47_1773957042/Hospital_General_Information.csv",
        "hospitals_puf_page": "https://data.cms.gov/provider-data/dataset/xubh-q36u",
    }
    for k, u in candidates.items():
        try:
            r = requests.get(u, headers=HEADERS, timeout=20, allow_redirects=True)
            results[k] = {"http_status": r.status_code, "content_type": r.headers.get("Content-Type"), "len": len(r.content)}
        except Exception as exc:
            results[k] = {"error": str(exc)}
    return results


def download_ipps() -> list[dict]:
    records = []
    for fname, url in IPPS_URLS.items():
        dest = RAW_CMS / fname
        try:
            rec = download(url, dest)
            # Extract zip into subfolder
            extract_dir = RAW_CMS / fname.replace(".zip", "")
            extract_dir.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(dest, "r") as zf:
                zf.extractall(extract_dir)
                rec["extracted_files"] = zf.namelist()
            rec["status"] = "ok"
            records.append(rec)
            print(f"  OK {fname}: {rec['size_bytes']:,} bytes, files={rec['extracted_files']}")
        except Exception as exc:
            records.append({"file": fname, "source_url": url, "status": "error", "error": str(exc)})
            print(f"  ERR {fname}: {exc}")
    return records


def parse_all_hpt_blocks() -> list[dict]:
    """Parse all saved cms-hpt.txt files into structured hospital -> mrf_url entries."""
    entries = []
    for txt_path in sorted(HPT_DIR.glob("*.txt")):
        raw = txt_path.read_text(encoding="utf-8", errors="replace")
        blocks = re.split(r"\n\s*\n", raw.strip())
        for blk in blocks:
            kv = {}
            for line in blk.splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    kv[k.strip().lower()] = v.strip()
            if "mrf-url" in kv:
                entries.append({
                    "source_txt": txt_path.name,
                    "location_name": kv.get("location-name", ""),
                    "source_page_url": kv.get("source-page-url", ""),
                    "mrf_url": kv.get("mrf-url", ""),
                })
    (SPECS_DIR / "parsed_hpt_entries.json").write_text(json.dumps(entries, indent=2), encoding="utf-8")
    return entries


def probe_candidate_mrf_sizes(entries: list[dict]) -> list[dict]:
    """HEAD / Range probe a curated subset of OH/PA MRFs to see size, format, and first 2 lines."""
    keywords = [
        "cleveland clinic main", "ohio state university hospitals", "uh cleveland", "university hospitals cleveland",
        "riverside methodist", "grant medical", "berger hospital", "university of cincinnati medical center",
        "kettering health main", "adena regional", "adena fayette", "adena pike", "adena greenfield",
        "hospital of the university of pennsylvania", "lancaster general", "presbyterian medical center",
        "upmc presbyterian", "upmc altoona", "upmc shadyside", "allegheny general",
        "milton s. hershey", "hampden medical", "wellspan york", "gettysburg hospital",
        "abington hospital", "thomas jefferson university",
    ]
    selected = []
    seen_url = set()
    for e in entries:
        loc_l = e["location_name"].lower()
        url_l = e["mrf_url"].lower()
        if any(k in loc_l for k in keywords) and e["mrf_url"] not in seen_url:
            seen_url.add(e["mrf_url"])
            selected.append(e)

    results = []
    for e in selected:
        url = e["mrf_url"]
        info = {"location_name": e["location_name"], "mrf_url": url}
        try:
            hr = requests.head(url, headers=HEADERS, timeout=20, allow_redirects=True)
            cl = hr.headers.get("Content-Length")
            ct = hr.headers.get("Content-Type", "")
            cd = hr.headers.get("Content-Disposition", "")
            info.update({
                "head_status": hr.status_code,
                "final_url": hr.url,
                "content_length": int(cl) if cl and cl.isdigit() else None,
                "content_type": ct,
                "content_disposition": cd,
            })
            # Peek first 4096 bytes for format detection (layout hint)
            rr = requests.get(url, headers={**HEADERS, "Range": "bytes=0-4095"}, timeout=20, allow_redirects=True)
            chunk = rr.content[:4096]
            text_head = chunk.decode("utf-8-sig", errors="replace")
            info["peek_status"] = rr.status_code
            info["peek_head"] = text_head[:600].replace("\r", "")
            if text_head.lstrip().startswith("{") or text_head.lstrip().startswith("["):
                info["detected_kind"] = "json"
            elif chunk[:2] == b"PK":
                info["detected_kind"] = "zip"
            else:
                info["detected_kind"] = "csv"
        except Exception as exc:
            info["error"] = str(exc)
        results.append(info)
        mb = f"{info['content_length'] / (1024*1024):.1f} MB" if info.get("content_length") else "unknown"
        print(f"  [{info.get('detected_kind','?')}] {e['location_name']}: {mb} (http={info.get('head_status')})")

    (SPECS_DIR / "mrf_candidates_probe.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


if __name__ == "__main__":
    print("=== 1. GitHub CMS HPT Repo Specs ===")
    gh = fetch_github_specs()
    print(json.dumps(gh, indent=2))

    print("\n=== 2. HCRIS Links ===")
    hcris = fetch_hcris_links()
    (SPECS_DIR / "hcris_links.json").write_text(json.dumps(hcris, indent=2), encoding="utf-8")
    print(hcris.get("status"), len(hcris.get("links", [])), hcris.get("error", ""))

    print("\n=== 3. data.cms.gov checks ===")
    dc = test_data_cms_downloads()
    print(json.dumps(dc, indent=2))

    print("\n=== 4. Downloading CMS IPPS FY2025 & FY2026 ZIPs ===")
    ipps_recs = download_ipps()
    (SPECS_DIR / "ipps_downloads.json").write_text(json.dumps(ipps_recs, indent=2), encoding="utf-8")

    print("\n=== 5. Parsing all cms-hpt.txt blocks & probing MRF candidates ===")
    entries = parse_all_hpt_blocks()
    print(f"Total parsed cms-hpt.txt entries: {len(entries)}")
    probe_candidate_mrf_sizes(entries)
