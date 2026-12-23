import React, { useState } from 'react'
import { MessageSquareMore, Paperclip, Send, CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { RiskBadge, StatusBadge, fmtUSD } from '../../components/shared/UIPrimitives.jsx'

export default function DiscrepancyResponsesPage() {
  const { cases, currentRole, addCaseMessage, updateCaseStatus } = useApp()
  const [selectedId, setSelectedId] = useState(cases[0]?.id)
  const [message, setMessage] = useState('')
  const [attachment, setAttachment] = useState('')

  const active = cases.find((c) => c.id === selectedId) || cases[0]
  const isHospitalRole = currentRole.portal === 'hospital'

  const handleSend = (e) => {
    e.preventDefault()
    if (!active || !message.trim()) return
    addCaseMessage(active.id, message.trim(), attachment.trim() || null)
    if (isHospitalRole && active.status === 'Awaiting Hospital Response') {
      updateCaseStatus(active.id, 'Under Review')
    }
    setMessage('')
    setAttachment('')
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#10B981]">
          Two-Way Investigation Response Interface
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Discrepancy Responses</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Collaborate directly between Hospital Compliance Officers and Insurance Auditors with full attachment history.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Case selector */}
        <div className="mg-card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800 xl:col-span-4">
          <div className="bg-slate-50 px-4 py-3 text-xs font-semibold uppercase text-slate-500 dark:bg-[#0B1220]">
            Active Inquiries ({cases.length})
          </div>
          {cases.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`w-full p-4 text-left transition ${
                active?.id === c.id
                  ? 'bg-teal-500/10 border-l-4 border-l-[#14B8A6]'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#14B8A6]">{c.id}</span>
                <StatusBadge status={c.status} />
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{c.hospital}</div>
              <div className="text-xs text-slate-500 dark:text-[#94A3B8]">{c.issueCategory}</div>
            </button>
          ))}
        </div>

        {/* Conversation & Actions */}
        {active && (
          <div className="mg-card flex flex-col justify-between p-6 xl:col-span-8 space-y-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#14B8A6]">{active.id}</span>
                    <RiskBadge level={active.riskLevel} />
                    <StatusBadge status={active.status} />
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {active.hospital} · MS-DRG {active.drgCode}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    Published {fmtUSD(active.publishedPrice)} vs. Peer Median {fmtUSD(active.peerBenchmark)}
                  </p>
                </div>

                {/* Role-aware actions */}
                <div className="flex flex-wrap gap-2">
                  {isHospitalRole ? (
                    <>
                      <button
                        onClick={() => addCaseMessage(active.id, 'Hospital requested clarification on peer cohort methodology.')}
                        className="mg-btn-secondary text-xs"
                      >
                        <HelpCircle className="h-3.5 w-3.5 text-[#14B8A6]" /> Request Clarification
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => updateCaseStatus(active.id, 'Resolved', 'Insurance Auditor accepted hospital explanation.')}
                        className="mg-btn-secondary text-xs text-[#10B981]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept Explanation
                      </button>
                      <button
                        onClick={() => updateCaseStatus(active.id, 'Awaiting Hospital Response', 'Requested additional supporting contract documentation.')}
                        className="mg-btn-secondary text-xs text-[#F59E0B]"
                      >
                        Request Additional Info
                      </button>
                      <button
                        onClick={() => updateCaseStatus(active.id, 'Escalated', 'Case escalated to leadership.')}
                        className="mg-btn-secondary text-xs text-[#EF4444]"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Escalate Case
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Original Anomaly */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-[#0B1220]">
                <span className="font-semibold uppercase text-slate-400">Original Anomaly Trigger: </span>
                <span className="text-slate-700 dark:text-slate-200">{active.summary}</span>
              </div>

              {/* Attachments */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500">Documents:</span>
                {active.evidenceFiles.map((f) => (
                  <span key={f} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-mono text-[11px] dark:border-slate-700">
                    <Paperclip className="h-3 w-3 text-[#14B8A6]" /> {f}
                  </span>
                ))}
              </div>

              {/* Conversation Thread */}
              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {active.timeline.map((msg) => (
                  <div key={msg.id} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-[#0B1220]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {msg.actor} <span className="font-medium text-[#14B8A6]">· {msg.role}</span>
                      </span>
                      <span className="text-[10px] text-slate-400">{msg.time}</span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-[#94A3B8]">{msg.action}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reply Form */}
            <form onSubmit={handleSend} className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <textarea
                rows={2}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isHospitalRole
                    ? 'Submit hospital explanation or contract exhibit summary…'
                    : 'Enter insurance auditor remarks or follow-up questions…'
                }
                className="mg-input w-full"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={attachment}
                  onChange={(e) => setAttachment(e.target.value)}
                  placeholder="Attach evidence file (e.g. payer_contract_2026.pdf)"
                  className="mg-input text-xs sm:w-72"
                />
                <button type="submit" className="mg-btn-primary text-xs">
                  <Send className="h-3.5 w-3.5" /> {isHospitalRole ? 'Submit Explanation & Evidence' : 'Send Remarks'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
