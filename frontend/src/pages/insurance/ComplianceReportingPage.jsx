import React, { useState } from 'react'
import { FileText, Download, Plus, Eye } from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { StatusBadge, SlideOverDrawer } from '../../components/shared/UIPrimitives.jsx'

export default function ComplianceReportingPage() {
  const { reports, addReport, notify } = useApp()
  const [preview, setPreview] = useState(reports[0] || null)

  const handleGenerate = () => {
    const newRpt = {
      id: `RPT-2026-${20 + reports.length}`,
      hospital: 'Susquehanna Heart & Spine',
      state: 'PA',
      category: 'Percent-of-Charges Outlier Audit',
      drgSummary: 'MS-DRG 064 (+53.9% vs peer median)',
      peerComparison: 'Susquehanna $39,400 vs. PA Teaching Peer Median $25,600 (Medicare Ref $14,130)',
      investigatorComments: 'Generated from Investigation Center queue; stop-loss verification pending.',
      hospitalResponse: 'Pending formal compliance submission.',
      outcome: 'Draft Ready for Review',
      status: 'Submitted',
      createdAt: new Date().toISOString().slice(0, 10),
    }
    addReport(newRpt)
    setPreview(newRpt)
  }

  const handleDownload = (rpt) => {
    const content = [
      `MEDIGUARD AI — COMPLIANCE AUDIT REPORT (${rpt.id})`,
      `Date: ${rpt.createdAt} | Status: ${rpt.status}`,
      `Hospital: ${rpt.hospital} (${rpt.state})`,
      `Issue Category: ${rpt.category}`,
      `Anomaly Evidence: ${rpt.drgSummary}`,
      `Peer Comparison: ${rpt.peerComparison}`,
      `Investigator Comments: ${rpt.investigatorComments}`,
      `Hospital Response: ${rpt.hospitalResponse}`,
      `Final Outcome: ${rpt.outcome}`,
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${rpt.id}_compliance_report.txt`
    a.click()
    URL.revokeObjectURL(url)
    notify(`Downloaded ${rpt.id} report package`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
            Audit & Regulatory Documentation
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Compliance Reporting Center</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Preview, export, and track formal payment integrity and CMS compliance reports.
          </p>
        </div>
        <button onClick={handleGenerate} className="mg-btn-primary">
          <Plus className="h-4 w-4" /> Generate New Report
        </button>
      </div>

      {/* Submission History */}
      <div className="mg-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Submission History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500 dark:bg-[#0B1220]/70 dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Report ID</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Issue Category</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reports.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-[#14B8A6]">{r.id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{r.hospital} ({r.state})</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-[#94A3B8]">{r.category}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{r.outcome}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-slate-500">{r.createdAt}</td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => setPreview(r)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Eye className="h-3 w-3" /> PDF Preview
                    </button>
                    <button
                      onClick={() => handleDownload(r)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#14B8A6] px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-teal-400"
                    >
                      <Download className="h-3 w-3" /> Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline PDF Preview Card */}
      {preview && (
        <div className="mg-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-[#14B8A6]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-mono text-[#14B8A6]">PDF PREVIEW · {preview.id}</div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{preview.hospital}</h3>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => window.print()} className="mg-btn-secondary text-xs">
                Print PDF
              </button>
              <button onClick={() => handleDownload(preview)} className="mg-btn-primary text-xs">
                <Download className="h-3.5 w-3.5" /> Download Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0B1220]">
              <div className="font-semibold uppercase text-slate-400">Hospital & Issue Category</div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-white">{preview.hospital} ({preview.state})</div>
              <div className="mt-0.5 text-slate-600 dark:text-[#94A3B8]">{preview.category}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0B1220]">
              <div className="font-semibold uppercase text-slate-400">Anomaly Evidence & Peer Comparison</div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-white">{preview.drgSummary}</div>
              <div className="mt-0.5 text-slate-600 dark:text-[#94A3B8]">{preview.peerComparison}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0B1220]">
              <div className="font-semibold uppercase text-slate-400">Investigator Comments</div>
              <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">{preview.investigatorComments}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0B1220]">
              <div className="font-semibold uppercase text-slate-400">Hospital Response & Final Outcome</div>
              <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">{preview.hospitalResponse}</p>
              <div className="mt-2 font-bold text-[#14B8A6]">Outcome: {preview.outcome}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
