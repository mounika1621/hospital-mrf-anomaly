"""Comprehensive pytest suite using CLEARLY LABELLED SYNTHETIC FIXTURES ONLY.

No real hospital rates or fabricated CMS values are misrepresented as real data.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.anomaly.engine import detect_anomalies, load_scoring_config
from pipeline.benchmarks.benchmarks import compute_medicare_reference, enrich_with_medicare_and_metadata
from pipeline.ingest.common import infer_fiscal_year, normalize_drg_code
from pipeline.ingest.csv_tall import parse_csv_tall
from pipeline.ingest.csv_wide import parse_csv_wide
from pipeline.ingest.json_stream import parse_json_stream
from pipeline.normalize.normalize import normalize_dataframe


SYNTHETIC_TARGET_DRGS = pd.DataFrame([
    {"ms_drg_code": "871", "role": "headline", "severity_family": "sepsis", "table_5_exact_title": "SYNTHETIC SEPSIS MCC", "fy2025_relative_weight": 2.0, "fy2025_gmlos": 5.0, "fy2026_relative_weight": 2.0, "fy2026_gmlos": 4.8},
    {"ms_drg_code": "872", "role": "severity_pair", "severity_family": "sepsis", "table_5_exact_title": "SYNTHETIC SEPSIS NO MCC", "fy2025_relative_weight": 1.0, "fy2025_gmlos": 3.5, "fy2026_relative_weight": 1.0, "fy2026_gmlos": 3.4},
    {"ms_drg_code": "470", "role": "headline", "severity_family": "joint", "table_5_exact_title": "SYNTHETIC JOINT NO MCC", "fy2025_relative_weight": 1.9, "fy2025_gmlos": 1.7, "fy2026_relative_weight": 1.9, "fy2026_gmlos": 1.9},
    {"ms_drg_code": "469", "role": "severity_pair", "severity_family": "joint", "table_5_exact_title": "SYNTHETIC JOINT MCC", "fy2025_relative_weight": 3.2, "fy2025_gmlos": 3.5, "fy2026_relative_weight": 3.0, "fy2026_gmlos": 3.3},
    {"ms_drg_code": "064", "role": "headline", "severity_family": "stroke", "table_5_exact_title": "SYNTHETIC STROKE MCC", "fy2025_relative_weight": 2.0, "fy2025_gmlos": 4.5, "fy2026_relative_weight": 2.0, "fy2026_gmlos": 4.4},
])


def test_helpers_drg_padding_and_fy():
    assert normalize_drg_code("64") == "064"
    assert normalize_drg_code("470.0") == "470"
    assert infer_fiscal_year("2025-09-30") == 2025
    assert infer_fiscal_year("2025-10-01") == 2026
    assert infer_fiscal_year("7/1/2026") == 2026
    assert infer_fiscal_year("3/27/2026") == 2026


def test_csv_tall_parser_and_apr_drg_isolation(tmp_path: Path):
    """SYNTHETIC_TEST_ONLY: tall CSV v3.0 with APR-DRG collision and censored count."""
    f = tmp_path / "synthetic_tall.csv"
    f.write_text(
        "hospital_name,last_updated_on,version,location_name\n"
        "SYNTHETIC HOSP,2026-02-01,3.0.0,Main\n"
        "description,code|1,code|1|type,setting,standard_charge|gross,standard_charge|discounted_cash,payer_name,plan_name,standard_charge|negotiated_dollar,standard_charge|negotiated_percentage,standard_charge|negotiated_algorithm,median_amount,10th_percentile,90th_percentile,count,standard_charge|methodology,additional_generic_notes\n"
        "Sepsis MS,871,MS-DRG,inpatient,60000,20000,Aetna,Gold,25000,,,22000,18000,28000,1 through 10,case rate,\n"
        "Sepsis APR,871,APR-DRG,inpatient,50000,18000,Aetna,Gold,19000,,,,,,,case rate,\n"
        "Stroke outpatient,64,MS-DRG,outpatient,40000,10000,Aetna,Gold,12000,,,,,,,case rate,\n",
        encoding="utf-8",
    )
    gen, stats = parse_csv_tall(f, "Synthetic A", "990001")
    rows = list(gen)
    assert len(rows) == 2  # 1 MS-DRG + 1 APR-DRG collision logged separately
    ms = [r for r in rows if r["is_target_ms_drg"]]
    col = [r for r in rows if r["is_non_ms_drg_collision"]]
    assert len(ms) == 1 and ms[0]["ms_drg_code"] == "871" and ms[0]["count_raw"] == "1 through 10"
    assert len(col) == 1 and col[0]["code_type"] == "APR-DRG"
    assert stats["skipped_non_inpatient_target_drg"] == 1


def test_csv_wide_bracketed_parser(tmp_path: Path):
    """SYNTHETIC_TEST_ONLY: wide CSV v3.0 with [payer]|[plan] brackets."""
    f = tmp_path / "synthetic_wide.csv"
    f.write_text(
        "hospital_name,last_updated_on,version,location_name\n"
        "SYNTHETIC WIDE,3/15/2026,3.0.0,Main\n"
        "description,code|1,code|1|type,setting,standard_charge|gross,standard_charge|[BCBS]|[PPO]|negotiated_dollar,standard_charge|[BCBS]|[PPO]|methodology,median_amount|[BCBS]|[PPO],count|[BCBS]|[PPO]\n"
        "Stroke,64,MS-DRG,inpatient,80000,55.5,Percent of Total Billed Charges,41000,1 through 10\n",
        encoding="utf-8",
    )
    gen, stats = parse_csv_wide(f, "Synthetic B", "990002")
    rows = list(gen)
    assert len(rows) == 1
    r = rows[0]
    assert r["ms_drg_code"] == "064"
    assert r["payer_name"] == "BCBS" and r["plan_name"] == "PPO"
    assert r["negotiated_dollar"] == 55.5
    assert r["median_amount"] == 41000.0
    assert r["source_row_ref"].startswith("csv_row:4|")


def test_json_stream_with_utf8_bom(tmp_path: Path):
    """SYNTHETIC_TEST_ONLY: JSON v3.0 starting with UTF-8 BOM."""
    payload = {
        "hospital_name": "SYNTHETIC JSON",
        "last_updated_on": "2025-05-01",
        "version": "3.0.0",
        "standard_charge_information": [
            {
                "description": "Joint",
                "code_information": [{"code": "470", "type": "MS-DRG"}],
                "standard_charges": [
                    {
                        "setting": "inpatient",
                        "gross_charge": 70000,
                        "payers_information": [
                            {"payer_name": "Cigna", "plan_name": "Core", "methodology": "case rate", "standard_charge_dollar": 28000.5}
                        ],
                    }
                ],
            }
        ],
    }
    f = tmp_path / "synthetic_bom.json"
    f.write_bytes(b"\xef\xbb\xbf" + json.dumps(payload).encode("utf-8"))
    gen, stats = parse_json_stream(f, "Synthetic C", "990003")
    rows = list(gen)
    assert len(rows) == 1
    assert rows[0]["fiscal_year"] == 2025
    assert rows[0]["negotiated_dollar"] == 28000.5
    assert rows[0]["source_row_ref"] == "json_item:0.sc:0.pi:0"


def test_normalization_conversions_and_reconciliation():
    """SYNTHETIC_TEST_ONLY: tests all comparable-dollar rules, DQ flags, and reconciliation invariant."""
    raw = pd.DataFrame([
        # Valid case rate
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_tall", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "MS-DRG", "ms_drg_code": "871", "is_target_ms_drg": True, "payer_name": "P1", "plan_name": "A", "methodology": "case rate", "negotiated_dollar": 25000.0, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": 60000.0, "discounted_cash": np.nan, "median_amount": 24000.0, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "12", "additional_payer_notes": "", "source_file": "f", "source_row_ref": "r1"},
        # Exact duplicate of above
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_tall", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "MS-DRG", "ms_drg_code": "871", "is_target_ms_drg": True, "payer_name": "P1", "plan_name": "A", "methodology": "case rate", "negotiated_dollar": 25000.0, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": 60000.0, "discounted_cash": np.nan, "median_amount": 24000.0, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "12", "additional_payer_notes": "", "source_file": "f", "source_row_ref": "r2"},
        # Per diem -> 3000 * 4.8 = 14400
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_tall", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "MS-DRG", "ms_drg_code": "871", "is_target_ms_drg": True, "payer_name": "P2", "plan_name": "A", "methodology": "per diem", "negotiated_dollar": 3000.0, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": 60000.0, "discounted_cash": np.nan, "median_amount": np.nan, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "0", "additional_payer_notes": "", "source_file": "f", "source_row_ref": "r3"},
        # Percent in dollar field WITH gross charge -> corrected!
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_wide", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "MS-DRG", "ms_drg_code": "064", "is_target_ms_drg": True, "payer_name": "P3", "plan_name": "A", "methodology": "Percent of Total Billed Charges", "negotiated_dollar": 60.0, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": 50000.0, "discounted_cash": np.nan, "median_amount": 32000.0, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "1 through 10", "additional_payer_notes": "", "source_file": "f", "source_row_ref": "r4"},
        # Placeholder 0.01
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_wide", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "MS-DRG", "ms_drg_code": "064", "is_target_ms_drg": True, "payer_name": "P4", "plan_name": "A", "methodology": "other", "negotiated_dollar": 0.01, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": np.nan, "discounted_cash": np.nan, "median_amount": np.nan, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "", "additional_payer_notes": "Not applicable to this payer", "source_file": "f", "source_row_ref": "r5"},
        # Placeholder 9999999
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_tall", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "MS-DRG", "ms_drg_code": "470", "is_target_ms_drg": True, "payer_name": "P5", "plan_name": "A", "methodology": "case rate", "negotiated_dollar": 9999999.0, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": np.nan, "discounted_cash": np.nan, "median_amount": np.nan, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "", "additional_payer_notes": "", "source_file": "f", "source_row_ref": "r6"},
        # APR-DRG mix-up guard
        {"hospital_anon_id": "H1", "ccn": "1", "mrf_version": "3.0.0", "mrf_layout": "csv_tall", "mrf_last_updated_on": "2026-01-01", "fiscal_year": 2026, "code_type": "APR-DRG", "ms_drg_code": "871", "is_target_ms_drg": False, "payer_name": "P6", "plan_name": "A", "methodology": "case rate", "negotiated_dollar": 20000.0, "negotiated_percentage": np.nan, "negotiated_algorithm": "", "gross_charge": np.nan, "discounted_cash": np.nan, "median_amount": np.nan, "p10_amount": np.nan, "p90_amount": np.nan, "count_raw": "", "additional_payer_notes": "", "source_file": "f", "source_row_ref": "r7"},
    ])
    rec, comp, summary = normalize_dataframe(raw, SYNTHETIC_TARGET_DRGS)
    assert summary["reconciled_ok"] is True
    assert summary["total_input_rows"] == 7
    assert summary["accepted_rows"] + summary["corrected_rows"] + summary["rejected_rows"] == 7
    # Check per diem conversion
    pd_row = rec[rec["source_row_ref"] == "r3"].iloc[0]
    assert pd_row["value"] == pytest.approx(14400.0, rel=1e-3)
    assert pd_row["is_estimated"] == True
    # Check percent-in-dollar correction
    p_row = rec[rec["source_row_ref"] == "r4"].iloc[0]
    assert p_row["dq_status"] == "corrected"
    assert p_row["value"] == pytest.approx(30000.0, rel=1e-3)
    # Check separate measures
    assert set(comp["measure_type"].unique()) == {"negotiated_rate_estimate", "median_allowed_amount"}
    # Check APR-DRG never enters comparable table
    assert "P6" not in comp["payer_name"].values


def test_medicare_reference_and_anomaly_high_requires_two_signals():
    """SYNTHETIC_TEST_ONLY: verifies Medicare wage adjustment math and severity inversion detection."""
    ref26 = compute_medicare_reference(weight=2.0, wage_index=1.10, fiscal_year=2026)
    # FY26 gt1: labor=4456.72, nonlabor=2295.89, capital=524.15
    expected = 2.0 * (4456.72 * 1.10 + 2295.89 + 524.15)
    assert ref26["medicare_ref_adjusted"] == pytest.approx(expected, abs=0.05)

    # Build 6 synthetic hospitals so peer group n >= 5; inject extreme outlier + severity inversion
    rows = []
    for i in range(6):
        hid = f"Hospital {chr(65+i)}"
        base_871 = 90000.0 if i == 5 else 24000.0 + i * 500
        base_872 = 14000.0 if i == 5 else 14000.0 + i * 300
        if i == 0:
            # Inject severity inversion: 871 < 872
            base_871 = 12000.0
            base_872 = 18000.0
        for drg, val in [("871", base_871), ("872", base_872)]:
            rows.append({
                "hospital_anon_id": hid, "ccn": f"99000{i}", "ms_drg_code": drg,
                "payer_name": "Aetna", "plan_name": "PPO", "methodology_norm": "case rate",
                "mrf_version": "3.0.0", "mrf_layout": "csv_tall", "mrf_last_updated_on": "2026-01-01",
                "fiscal_year_matched": 2026, "gross_charge": val * 2.5, "discounted_cash": np.nan,
                "count_raw": "15", "count_is_censored": False, "p10_amount": np.nan, "p90_amount": np.nan,
                "additional_payer_notes": "", "source_file": "syn", "source_row_ref": f"syn_{i}_{drg}",
                "dq_status": "accepted", "dq_reason": "valid",
                "measure_type": "negotiated_rate_estimate", "value": val, "basis": "case_rate_dollar",
                "is_estimated": False, "assumption": "synthetic",
            })
    comp = pd.DataFrame(rows)
    t5 = pd.DataFrame([
        {"fiscal_year": 2026, "ms_drg_code": "871", "ms_drg_title": "SYN SEPSIS MCC", "relative_weight": 1.9425, "gmlos": 4.8},
        {"fiscal_year": 2026, "ms_drg_code": "872", "ms_drg_title": "SYN SEPSIS NO MCC", "relative_weight": 1.0233, "gmlos": 3.4},
    ])
    imp = pd.DataFrame([
        {"fiscal_year": 2026, "ccn": f"99000{i}", "state_from_ccn": "OH", "cms_name": f"SYN {i}", "region_code": "3", "urban_rural": "Urban", "cbsa_geo": "18140", "wage_index": 1.0, "gaf": 1.0, "beds": 300, "size_tier": "Medium (150-399)", "resident_to_bed_ratio": 0.1, "teaching_tier": "Minor Teaching", "ime_op_factor": 0.05, "dsh_op_factor": 0.05, "operating_ccr": 0.3, "capital_ccr": 0.03, "provider_type_code": "0", "hospital_type": "IPPS Acute Care", "ownership": "Voluntary/Nonprofit", "medicare_cases": 5000, "cmi": 1.5}
        for i in range(6)
    ])
    dfb, hb = enrich_with_medicare_and_metadata(comp, t5, imp)
    flags, _, summ = detect_anomalies(dfb, hb, load_scoring_config())
    assert summ["total_flags"] > 0
    # Verify High flags always have >= 2 independent signals
    highs = flags[flags["severity"] == "High"]
    assert (highs["independent_signal_count"] >= 2).all()
    # Verify severity inversion on Hospital A caught
    inv = flags[(flags["flag_level"] == "severity_inversion") & (flags["hospital_anon_id"] == "Hospital A")]
    assert len(inv) == 1
    # Verify extreme outlier Hospital F flagged High
    hf = flags[(flags["hospital_anon_id"] == "Hospital F") & (flags["ms_drg_code"] == "871")]
    assert (hf["severity"] == "High").any()
