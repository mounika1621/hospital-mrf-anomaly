import React, { useState } from 'react'
import {
  UploadCloud,
  FileCheck2,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
} from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { VALIDATION_ISSUES } from '../../data/mediguardData.js'
import { KpiCard, StatusBadge, fmtNum } from '../../components/shared/UIPrimitives.jsx'

export default function MrfDataManagementPage() {
  const { uploads, addMrfUpload, notify } = useApp()
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(null)
  const [processingLabel, setProcessingLabel] = useState('')
  const [filterSeverity, setFilterSeverity] = useState('ALL')

  const latest = uploads[0] || {}

  const simulateFileIngest = (fileObj) => {
    const fileName = fileObj?.name || '360999_demo_hospital_standardcharges_v3.json'
    const ext = fileName.toLowerCase().endsWith('.json') ? 'JSON v3.0.0' : 'CSV Tall v3.0.0'
    const sizeMb = fileObj?.size ? `${(fileObj.size / (1024 * 1024)).toFixed(1)} MB` : '44.8 MB'

    setProgress(12)
    setProcessingLabel(`Streaming ${fileName}…`)
    setTimeout(() => {
      setProgress(48)
      setProcessingLabel('Validating CMS 45 CFR §180.50 schema & isolating MS-DRGs…')
    }, 350)
    setTimeout(() => {
      setProgress(86)
      setProcessingLabel('Checking placeholders, duplicates & missing gross charges…')
    }, 750)
    setTimeout(() => {
      setProgress(100)
      addMrfUpload({
        id: `MRF-2026-${105 + uploads.length}`,
        fileName,
        hospital: 'Demo Uploaded Facility',
        format: ext,
        size: sizeMb,
        uploadedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        status: 'Success',
        qualityScore: 95,
        totalRows: 38420,
        validRows: 37610,
        warningRows: 740,
        failedRows: 70,
        missingFields: 28,
        duplicates: 4,
      })
      setTimeout(() => {
        setProgress(null)
        setProcessingLabel('')
      }, 600)
    }, 1150)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer?.files?.[0]
    simulateFileIngest(file)
  }

  const filteredIssues = VALIDATION_ISSUES.filter(
    (v) => filterSeverity === 'ALL' || v.severity === filterSeverity,
  )

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
          CMS MRF Ingestion & Schema Validation
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">MRF Data Management</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Upload CMS v2.x / v3.0 Machine-Readable Files, inspect data quality scores, and review validation errors.
        </p>
      </div>

      {/* Drag and Drop Upload Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`mg-card border-2 border-dashed p-8 text-center transition ${
          dragging
            ? 'border-[#14B8A6] bg-teal-500/5'
            : 'border-slate-300 dark:border-slate-700'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/10 text-[#14B8A6]">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
          Drag & drop Hospital MRF file here
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
          Supported formats: CMS v2.0–v3.0.0 <span className="font-semibold">CSV Tall</span>,{' '}
          <span className="font-semibold">CSV Wide</span>, <span className="font-semibold">.csv.zip</span>, and streaming{' '}
          <span className="font-semibold">JSON</span> (multi-GB safe).
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <label className="mg-btn-primary cursor-pointer">
            Select MRF File
            <input
              type="file"
              accept=".csv,.json,.zip"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) simulateFileIngest(e.target.files[0])
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => simulateFileIngest({ name: '360006_northstar_q1_standardcharges.json', size: 54000000 })}
            className="mg-btn-secondary"
          >
            Simulate Sample Upload
          </button>
        </div>

        {progress !== null && (
          <div className="mx-auto mt-5 max-w-md space-y-1.5 text-left">
            <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>{processingLabel}</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] to-[#10B981] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Latest File Quality Indicators */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Latest Data Quality Score"
          value={`${latest.qualityScore || 0}%`}
          subtitle={latest.hospital || 'No upload selected'}
          icon={FileCheck2}
          accent={latest.qualityScore >= 90 ? 'emerald' : 'amber'}
        />
        <KpiCard
          title="Valid Rows"
          value={fmtNum(latest.validRows)}
          subtitle={`of ${fmtNum(latest.totalRows)} total rows`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title="Missing Field Indicators"
          value={fmtNum(latest.missingFields)}
          subtitle="Gross / plan / methodology gaps"
          icon={AlertTriangle}
          accent="amber"
        />
        <KpiCard
          title="Duplicate Record Warnings"
          value={fmtNum(latest.duplicates)}
          subtitle="Exact payer/plan/DRG tuples"
          icon={Copy}
          accent={latest.duplicates > 20 ? 'red' : 'teal'}
        />
      </div>

      {/* Validation Error Table */}
      <div className="mg-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Validation Error & Warning Log</h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Clear distinction between Successful, Warning, and Failed schema checks
            </p>
          </div>
          <div className="flex gap-1.5">
            {['ALL', 'Success', 'Warning', 'Failed'].map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSeverity(sev)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  filterSeverity === sev
                    ? 'bg-[#14B8A6] text-slate-950'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500 dark:bg-[#0B1220]/70 dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Rule ID</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Row Ref</th>
                <th className="px-4 py-3">Field</th>
                <th className="px-4 py-3">Issue Details</th>
                <th className="px-4 py-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredIssues.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-700 dark:text-slate-300">{v.id}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{v.hospital}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{v.rowRef}</td>
                  <td className="px-4 py-3 font-mono text-[#14B8A6]">{v.field}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-[#94A3B8]">{v.issue}</td>
                  <td className="px-4 py-3"><StatusBadge status={v.severity} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Previous Upload History */}
      <div className="mg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4.5 w-4.5 text-[#14B8A6]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Previous Upload History</h2>
          </div>
          <span className="text-xs text-slate-500">{uploads.length} files tracked</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500 dark:bg-[#0B1220]/70 dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Upload ID</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">File Name</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Quality</th>
                <th className="px-4 py-3">Valid / Warn / Fail</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {uploads.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-[#14B8A6]">{u.id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{u.hospital}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{u.fileName}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.format} ({u.size})</td>
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{u.qualityScore}%</td>
                  <td className="px-4 py-3 text-[11px]">
                    <span className="text-[#10B981] font-semibold">{fmtNum(u.validRows)}</span> /{' '}
                    <span className="text-[#F59E0B] font-semibold">{fmtNum(u.warningRows)}</span> /{' '}
                    <span className="text-[#EF4444] font-semibold">{fmtNum(u.failedRows)}</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => notify(`Re-validation queued for ${u.id}`, 'info')}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Re-scan
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
