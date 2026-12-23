import React, { useMemo, useState } from 'react'
import {
  Briefcase,
  Paperclip,
  Send,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
} from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { RiskBadge, StatusBadge, fmtUSD } from '../../components/shared/UIPrimitives.jsx'

const ALL_STATUSES = [
  'All',
  'New',
  'Pending',
  'Under Review',
  'Awaiting Hospital Response',
  'Escalated',
  'Resolved',
  'Closed',
]

export default function InvestigationCenterPage() {
  const { cases, updateCaseStatus, addCaseMessage, globalSearch } = useApp()
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedId, setSelectedId] = useState(() => cases[0]?.id || null)
  const [comment, setComment] = useState('')
  const [attachment, setAttachment] = useState('')

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    return cases.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false
      if (q) {
        return (
          c.id.toLowerCase().includes(q) ||
          c.hospital.toLowerCase().includes(q) ||
          c.issueCategory.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [cases, statusFilter, globalSearch])

  const activeCase = cases.find((c) => c.id === selectedId) || filtered[0] || null

  const handlePostRemark = (e) => {
    e.preventDefault()
    if (!activeCase || !comment.trim()) return
    addCaseMessage(activeCase.id, comment.trim(), attachment.trim() || null)
    setComment('')
    setAttachment('')
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
          Structured Audit Workflow
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Investigation Center</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Manage anomaly cases across the 7-stage lifecycle, review hospital evidence, and document audit decisions.
        </p>
      </div>

      {/* Status Pills */}
      <div className="flex flex-wrap gap-1.5">
        {ALL_STATUSES.map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              statusFilter === st
                ? 'bg-[#14B8A6] text-slate-950'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111C2E] dark:text-[#94A3B8]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Split Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Case List */}
        <div className="mg-card overflow-hidden xl:col-span-5">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800">
            Cases ({filtered.length})
          </div>
          <div className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {filtered.map((c) => {
              const active = activeCase?.id === c.id
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`cursor-pointer p-4 transition ${
                    active
                      ? 'bg-teal-500/10 border-l-4 border-l-[#14B8A6]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#14B8A6]">{c.id}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{c.hospital}</div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">{c.issueCategory}</div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <RiskBadge level={c.riskLevel} />
                    <span className="text-slate-400">
                      {c.assignedInvestigator} · {c.createdDate}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Case Details & Timeline */}
        <div className="xl:col-span-7">
          {!activeCase ? (
            <div className="mg-card p-10 text-center text-sm text-slate-500">Select a case to inspect details.</div>
          ) : (
            <div className="mg-card space-y-5 p-6">
              {/* Case Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#14B8A6]">{activeCase.id}</span>
                    <RiskBadge level={activeCase.riskLevel} />
                    <StatusBadge status={activeCase.status} />
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                    {activeCase.hospital} · DRG {activeCase.drgCode}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    Assigned to {activeCase.assignedInvestigator} · Created {activeCase.createdDate}
                  </p>
                </div>

                {/* Status Selector */}
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Case Status</label>
                  <select
                    value={activeCase.status}
                    onChange={(e) => updateCaseStatus(activeCase.id, e.target.value, 'Status updated in Investigation Center.')}
                    className="mg-input text-xs font-semibold"
                  >
                    {ALL_STATUSES.filter((s) => s !== 'All').map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Financial Context */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0B1220]">
                  <div className="text-slate-500">Published Rate</div>
                  <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">{fmtUSD(activeCase.publishedPrice)}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0B1220]">
                  <div className="text-slate-500">Peer Benchmark</div>
                  <div className="mt-1 text-base font-bold text-[#14B8A6]">{fmtUSD(activeCase.peerBenchmark)}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0B1220]">
                  <div className="text-slate-500">Est. Exposure</div>
                  <div className="mt-1 text-base font-bold text-[#F59E0B]">{fmtUSD(activeCase.estimatedExposure)}</div>
                </div>
              </div>

              {/* Anomaly Explanation */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Anomaly Explanation</h3>
                <p className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-200">
                  {activeCase.summary}
                </p>
              </div>

              {/* Evidence Attachments */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Evidence Attachments</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeCase.evidenceFiles.map((f) => (
                    <span
                      key={f}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-[#14B8A6]" /> {f}
                    </span>
                  ))}
                </div>
              </div>

              {/* Timeline */}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Investigation Timeline & Two-Way Log
                </h3>
                <div className="relative space-y-4 pl-5 before:absolute before:left-1.5 before:top-1.5 before:bottom-1.5 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {activeCase.timeline.map((item) => (
                    <div key={item.id} className="relative">
                      <span className="absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#14B8A6] dark:border-[#111C2E]" />
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-[#0B1220]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {item.actor} <span className="font-normal text-[#14B8A6]">({item.role})</span>
                          </span>
                          <span className="text-[10px] text-slate-400">{item.time}</span>
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-600 dark:text-[#94A3B8]">{item.action}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Controls + Add Comment */}
              <form onSubmit={handlePostRemark} className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add investigator comment, clarification request, or resolution note…"
                  className="mg-input w-full"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={attachment}
                    onChange={(e) => setAttachment(e.target.value)}
                    placeholder="Optional attachment name (e.g. exhibit_b.pdf)"
                    className="mg-input text-xs sm:w-64"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => updateCaseStatus(activeCase.id, 'Awaiting Hospital Response', 'Sent inquiry to Hospital Compliance.')}
                      className="mg-btn-secondary text-xs"
                    >
                      <Clock className="h-3.5 w-3.5 text-[#F59E0B]" /> Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCaseStatus(activeCase.id, 'Escalated', 'Escalated to SIU Director.')}
                      className="mg-btn-secondary text-xs text-[#EF4444]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" /> Escalate
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCaseStatus(activeCase.id, 'Resolved', 'Verified and marked Resolved.')}
                      className="mg-btn-secondary text-xs text-[#10B981]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                    </button>
                    <button type="submit" className="mg-btn-primary text-xs">
                      <Send className="h-3.5 w-3.5" /> Post Comment
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
