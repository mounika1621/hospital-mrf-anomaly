# MediGuard AI
## Hospital MRF Payment Integrity & Intelligence Platform

**Team Name:** NEXORA  
**Team Members:** Madhumitha G, Mounika S, Shiny P

---

## 1. Project Overview

MediGuard AI is an intelligent hospital payment integrity and anomaly detection platform designed to analyze publicly available US hospital Machine-Readable Files (MRFs).

The platform identifies unusual inpatient MS-DRG payment rates, compares hospital prices against Medicare IPPS reference estimates and peer hospitals, and provides transparent explanations to support payment-integrity auditors.

It combines large-scale data engineering, statistical analysis, machine learning, benchmarking, and an interactive web interface to make hospital pricing analysis more efficient and explainable.

## 2. Problem Statement

Hospitals in the United States publish pricing information through Machine-Readable Files. However, these files present several challenges:

- Large files containing millions of records.
- Different CSV and JSON formats and schema layouts.
- Missing, invalid, or misleading pricing values.
- Different payment methodologies, including case rates, per-diem rates, and percentage-of-charge rates.
- Difficulty comparing hospital prices fairly.
- Limited explainability in conventional anomaly detection systems.

These challenges make manual hospital price auditing difficult and time-consuming.

## 3. Proposed Solution

MediGuard AI provides an integrated platform that:

1. Collects and processes hospital MRF data.
2. Handles different CMS v3.0 file layouts.
3. Normalizes pricing records into comparable measures where supported.
4. Benchmarks hospital prices against Medicare IPPS reference estimates.
5. Compares prices across appropriate peer groups.
6. Detects unusual pricing patterns using statistical and machine learning techniques.
7. Assigns priority scores to detected anomalies.
8. Generates understandable explanations for auditors.
9. Supports investigation and reporting.

## 4. Key Features

### Data Engineering
- Streaming ingestion of large CSV and JSON files.
- Support for CSV Tall, CSV Wide, and nested JSON layouts.
- UTF-8 BOM-safe JSON processing.
- Data validation and normalization.
- MS-DRG code validation.
- Duplicate and invalid record handling.
- Preservation of original source files and SHA-256 hashes.

### Medicare Benchmarking
- Uses CMS IPPS reference data.
- Calculates reference estimates using MS-DRG relative weights and standardized base rates.
- Applies wage-index adjustments using CMS Impact File information.
- Aligns reference data with the relevant fiscal year.
- Clearly identifies Medicare estimates as reference benchmarks rather than final claim payments.

### Peer Hospital Benchmarking
- Compares hospitals with suitable peers.
- Considers hospital type, teaching status, size, and geographic region.
- Uses one median value per hospital to avoid payer-count bias.
- Applies progressive peer-group widening when sufficient comparisons are unavailable.

### AI and Anomaly Detection
The platform uses six independent and supporting signals:

- Robust Z-Score using log-MAD.
- Interquartile Range (IQR) detection.
- Wage-adjusted Medicare ratio.
- DRG severity inversion detection.
- Within-hospital payer spread.
- Isolation Forest as supporting evidence.

A high-priority finding requires at least two independent signals.

### Explainable Audit Results
- Priority scores from 0–100.
- Plain-English anomaly explanations.
- Peer and Medicare comparisons.
- Source record traceability.
- Suggested next investigation steps.
- Separation of data-quality defects from pricing anomalies.

### Interactive Platform
- Executive dashboard.
- Hospital data management.
- Price and payment analytics.
- Benchmark analysis.
- Anomaly investigation.
- Case management.
- Ask MediGuard AI assistant.
- Reports and visual analytics.

## 5. Dataset and Scope

The project analyzes publicly available hospital pricing information.

| Dataset detail | Project coverage |
|---|---|
| Hospitals | 16 |
| States | Ohio and Pennsylvania |
| Ohio hospitals | 12 |
| Pennsylvania hospitals | 4 |
| Raw records scanned | 3,050,556 |
| CMS layouts | JSON, CSV Wide, CSV Tall |
| MS-DRG codes | 10 |
| CMS fiscal years | FY2025 and FY2026 |

### Target MS-DRG Codes

The project focuses on the following DRG groups:

- 871 and 872
- 470 and 469
- 291, 292, and 293
- 064, 065, and 066

## 6. Data Sources

The project uses publicly available data sources:

- Hospital Machine-Readable Files (MRFs).
- CMS IPPS Table 5.
- CMS IPPS Tables 1A–1E.
- CMS Impact File.
- CMS hospital-related public datasets.
- HCRIS-derived cost-to-charge ratio information.

Hospital records are anonymized as Hospital A–P in analytical outputs and default exports.

## 7. System Architecture

The general processing workflow is:

```text
Hospital Machine-Readable Files
             |
             v
      Data Ingestion
             |
             v
     Streaming Processing
             |
             v
   Data Cleaning & Validation
             |
             v
      Data Normalization
             |
             v
   Medicare & Peer Benchmarking
             |
             v
     Anomaly Detection
             |
             v
      Priority Scoring
             |
             v
  Explainable Audit Findings
             |
             v
 Investigation & Reporting
```

## 8. Technology Stack

### Data Engineering and Machine Learning
- Python 3.11
- Pandas
- ijson
- PyArrow
- DuckDB
- Scikit-learn
- Pytest

### Backend
- FastAPI
- Python

### Frontend
- React
- Vite
- Tailwind CSS
- Recharts
- Lucide React
- React Router

## 9. Anomaly Detection and Priority Scoring

MediGuard AI combines statistical and machine learning signals to identify unusual hospital payment patterns.

The platform generates a priority score between 0 and 100.

The score helps auditors prioritize findings for review. It is not a probability of fraud or proof of overpayment.

High-priority findings require multiple independent signals to reduce false positives.

## 10. Project Validation

The project includes controlled synthetic anomaly injection to evaluate detection behavior without modifying production data.

Reported validation results:

- 12 out of 12 injected anomalies detected.
- 4 out of 4 high-price spikes detected.
- 4 out of 4 low-price drops detected.
- 4 out of 4 severity inversions detected.
- 6 out of 6 automated tests passed on clearly labelled synthetic fixtures.

These results represent controlled synthetic validation and should not be interpreted as real-world detection accuracy.

## 11. Installation and Execution

### Prerequisites

- Python 3.11
- Node.js and npm
- Git

### Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd hospital-mrf-anomaly-main
```

### Install Python Dependencies

If the repository contains a `requirements.txt` file:

```bash
pip install -r requirements.txt
```

### Run the Data Pipeline

```bash
python scripts/run_pipeline.py
```

### Run the Application

```bash
python scripts/run_app.py
```

### Run Tests

```bash
python -m pytest -v tests/test_pipeline.py
```

**Note:** Follow the actual repository's dependency files and configuration instructions if they differ from these commands.

## 12. Expected Benefits

- Faster identification of unusual hospital pricing patterns.
- More consistent hospital price comparisons.
- Improved data-quality validation.
- Reduced manual auditing effort.
- Explainable anomaly findings.
- Better investigation traceability.
- Improved transparency in hospital payment analysis.

## 13. Limitations and Responsible Use

- Anomaly flags are investigation leads, not proof of fraud or overpayment.
- Medicare reference estimates exclude certain payment adjustments, including IME, DSH, uncompensated care, and outlier payments.
- Different payment methodologies must not be mixed without valid conversion assumptions.
- Some public datasets may be unavailable or restricted.
- Synthetic validation results do not establish real-world model performance.
- The platform uses public data and does not require patient health information.

## 14. AI Disclosure

Antigravity (Gemini) assisted with code scaffolding, parsers, user-interface development, and documentation drafting.

Runtime auditor explanations are generated using deterministic templates. Reported analytical values are derived from the project's public data files.

## 15. Future Enhancements

- Expand hospital coverage across additional US states.
- Support additional CMS MRF schema versions.
- Improve historical price-change monitoring.
- Add more peer-group comparison capabilities.
- Enhance auditor investigation workflows.
- Integrate additional public healthcare datasets.
- Improve interactive reporting and analytics.



---

### Smarter Insights. Transparent Payments.

**MediGuard AI – Making Hospital Payment Integrity More Intelligent, Explainable, and Transparent.**
