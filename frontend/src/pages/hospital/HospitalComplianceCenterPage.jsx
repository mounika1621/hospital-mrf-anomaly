import React, { useState } from 'react'
import { ShieldAlert, CheckCircle2, FileWarning, Send } from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { RiskBadge, StatusBadge, SlideOverDrawer } from '../../components/shared/UIPrimitives.jsx'

export default function HospitalComplianceCenterPage() {
  const { alerts, updateAlertStatus } = useApp()
  const [selected, setSelected] = useState(null)
  const [explanationText, setExplanationText] = useState('')

  const openModal = (alert) => {
    setSelected(alert)
    setExplanationText(alert.explanationNote || '')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!selected || !explanationText.trim()) return
    updateAlertStatus(selected.id, 'Explanation Submitted', explanationText.trim())
    setSelected(null)
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#10B981]">
          CMS 45 CFR §180.50 Readiness
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Hospital Compliance Center</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Review MRF validation findings, missing data alerts, duplicate records, outdated files, and pricing discrepancies.
        </p>
      </div>

      {/* Checklist Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5 text-xs">
        {[
          { label: 'MRF Validation Score', val: '86 / 100', tone: 'text-[#14B8A6]' },
          { label: 'Missing Data Alerts', val: '34 items', tone: 'text-[#F59E0B]' },
          { label: 'Invalid Price Warnings', val: '12 sentinels', tone: 'text-[#EF4444]' },
          { label: 'Duplicate Records', val: '24 rows', tone: 'text-[#F59E0B]' },
          { label: 'Outdated File Notices', val: '1 campus', tone: 'text-slate-500' },
        ].map((box) => (
          <div key={box.label} className="mg-card p-4">
            <div className="text-slate-500 dark:text-[#94A3B8]">{box.label}</div>
            <div className={`mt-1 text-lg font-bold ${box.tone}`}>{box.val}</div>
          </div>
        ))}
      </div>

      {/* Issue Cards */}
      <div className="space-y-4">
        {alerts.map((a) => (
          <div key={a.id} className="mg-card flex flex-wrap items-start justify-between gap-4 p-5">
            <div className="max-w-2xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#14B8A6]">{a.id}</span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {a.category}
                </span>
                <RiskBadge level={a.severity} />
                <StatusBadge status={a.status} />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{a.title}</h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">{a.description}</p>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-600 dark:bg-[#0B1220] dark:text-slate-300">
                <FileWarning className="h-3.5 w-3.5 text-[#F59E0B]" /> Evidence: {a.evidence}
              </div>
              {a.explanationNote && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                  <span className="font-semibold">Submitted Explanation:</span> {a.explanationNote}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={() => openModal(a)} className="mg-btn-secondary text-xs">
                Review
              </button>
              <button onClick={() => openModal(a)} className="mg-btn-primary text-xs">
                <CheckCircle2 className="h-3.5 w-3.5" /> Submit Explanation
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Explanation Drawer */}
      <SlideOverDrawer
        open={Boolean(selected)}
        title={selected ? `${selected.id} · ${selected.category}` : ''}
        subtitle={selected?.title}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-[#0B1220]">
              <div className="font-semibold text-slate-900 dark:text-white">Issue Description</div>
              <p className="mt-1 text-slate-600 dark:text-[#94A3B8]">{selected.description}</p>
              <div className="mt-2 font-mono text-[11px] text-[#14B8A6]">Evidence: {selected.evidence}</div>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-200">
                Hospital Compliance Explanation & Remediation Plan
              </label>
              <textarea
                rows={4}
                required
                value={explanationText}
                onChange={(e) => setExplanationText(e.target.value)}
                placeholder="Provide root-cause notes, contract context, or EHR export remediation timeline…"
                className="mg-input w-full"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelected(null)} className="mg-btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" className="mg-btn-primary text-xs">
                <Send className="h-3.5 w-3.5" /> Submit Explanation
              </button>
            </div>
          </form>
        )}
      </SlideOverDrawer>
    </div>
  )
}
