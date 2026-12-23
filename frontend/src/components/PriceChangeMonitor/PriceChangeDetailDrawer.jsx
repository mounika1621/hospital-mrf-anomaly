import React, { useState } from 'react'
import { X, CheckCircle2, FolderPlus, FileCode2 } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { fmtUSD } from '../../utils.js'

export default function PriceChangeDetailDrawer({
  record,
  isReviewed,
  hasInvestigation,
  onClose,
  onMarkReviewed,
  onCreateInvestigation,
}) {
  const [showSource, setShowSource] = useState(false)

  if (!record) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between border-b border-[#EAECF0] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-[#667085]">{record.id}</span>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                Synthetic Demo
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#101828]">{record.hospitalName}</h2>
            <p className="text-xs text-[#667085]">
              DRG {record.drgCode} – {record.drgDescription}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#667085] hover:bg-slate-100 hover:text-[#101828]"
            aria-label="Close Drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs">
          {/* Price Comparison Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#EAECF0] bg-[#F5F7FB] p-3.5">
              <div className="text-[11px] font-medium text-[#667085]">Previous Price</div>
              <div className="mt-1 text-xl font-bold text-[#101828]">
                {record.previousPrice === null ? '—' : fmtUSD(record.previousPrice)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">{record.prevVersionDate}</div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
              <div className="text-[11px] font-medium text-[#2563EB]">Current Price</div>
              <div className="mt-1 text-xl font-bold text-[#101828]">
                {record.currentPrice === null ? '—' : fmtUSD(record.currentPrice)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">{record.currVersionDate}</div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#EAECF0] bg-white px-4 py-2.5">
            <div>
              <span className="text-[#667085]">Difference: </span>
              <span className="font-bold text-[#101828]">
                {record.difference === null
                  ? '—'
                  : `${record.difference > 0 ? '+' : ''}${fmtUSD(record.difference)}`}
              </span>
            </div>
            <div>
              <span className="text-[#667085]">% Change: </span>
              {record.percentChange === null ? (
                <span className="font-semibold text-amber-700">{record.nonComparableReason}</span>
              ) : (
                <span className={`font-bold ${record.percentChange > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                  {record.percentChange > 0 ? '+' : ''}{record.percentChange.toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          {/* Mini Historical Price Chart */}
          <div className="rounded-xl border border-[#EAECF0] p-3.5">
            <h3 className="mb-2 text-xs font-semibold text-[#101828]">Historical Price Visualization</h3>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={record.historySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#667085' }} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fill: '#667085' }} width={42} />
                  <Tooltip formatter={(v) => fmtUSD(v)} />
                  <Line type="monotone" dataKey="previous" name="Previous" stroke="#60A5FA" strokeWidth={2} dot={{ r: 2.5 }} />
                  <Line type="monotone" dataKey="current" name="Current" stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hospital & DRG Info */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-3.5">
            <div>
              <h4 className="mb-1.5 font-semibold text-[#101828]">Hospital Information</h4>
              <div className="space-y-1 text-[#667085]">
                <div>Name: <span className="font-medium text-[#101828]">{record.hospitalName}</span></div>
                <div>State: <span className="font-medium text-[#101828]">{record.state}</span></div>
                <div>Type: <span className="font-medium text-[#101828]">{record.hospitalType}</span></div>
                <div>Teaching: <span className="font-medium text-[#101828]">{record.teachingStatus}</span></div>
              </div>
            </div>
            <div>
              <h4 className="mb-1.5 font-semibold text-[#101828]">DRG Information</h4>
              <div className="space-y-1 text-[#667085]">
                <div>DRG: <span className="font-mono font-semibold text-[#101828]">{record.drgCode}</span></div>
                <div>Title: <span className="font-medium text-[#101828]">{record.drgDescription}</span></div>
                <div>Method: <span className="font-medium text-[#101828]">{record.paymentMethod}</span></div>
                <div>Payer: <span className="font-medium text-[#101828]">{record.payer}</span></div>
              </div>
            </div>
          </div>

          {/* Change Explanation */}
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#667085]">Change Explanation</h3>
            <p className="rounded-xl border border-[#EAECF0] bg-[#F5F7FB] p-3.5 leading-relaxed text-[#101828]">
              {record.explanation}
            </p>
          </div>

          {/* Source Information */}
          <div className="rounded-xl border border-[#EAECF0] p-3.5 space-y-1 text-[#667085]">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#667085]">Source Information</h3>
            <div>Previous MRF: <span className="font-mono text-[11px] text-[#101828]">{record.prevFile}</span></div>
            <div>Current MRF: <span className="font-mono text-[11px] text-[#101828]">{record.currFile}</span></div>
            <div>Previous Version Date: <span className="text-[#101828]">{record.prevVersionDate}</span></div>
            <div>Current Version Date: <span className="text-[#101828]">{record.currVersionDate}</span></div>
            <div>Effective Date: <span className="text-[#101828]">{record.effectiveDate}</span></div>
            <div>Source Record Ref: <span className="font-mono text-[11px] text-[#101828]">{record.sourceRef}</span></div>
          </div>

          {showSource && (
            <pre className="overflow-x-auto rounded-lg bg-[#101828] p-3 text-[11px] text-slate-100">
{JSON.stringify(
  {
    id: record.id,
    hospital: record.hospitalName,
    drg_code: record.drgCode,
    payer: record.payer,
    prev_method: record.prevPaymentMethod,
    curr_method: record.paymentMethod,
    previous_price: record.previousPrice,
    current_price: record.currentPrice,
    source_ref: record.sourceRef,
    synthetic_demo: true,
  },
  null,
  2,
)}
            </pre>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EAECF0] bg-[#F9FAFB] px-5 py-3.5">
          <button
            onClick={() => onMarkReviewed(record.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              isReviewed
                ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200'
                : 'bg-[#16A34A] text-white hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isReviewed ? 'Reviewed' : 'Mark as Reviewed'}
          </button>

          <button
            onClick={() => onCreateInvestigation(record)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              hasInvestigation
                ? 'bg-blue-50 text-[#2563EB] border border-blue-200'
                : 'bg-[#2563EB] text-white hover:bg-blue-700'
            }`}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            {hasInvestigation ? 'Investigation Created' : 'Create Investigation'}
          </button>

          <button
            onClick={() => setShowSource((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAECF0] bg-white px-3 py-2 text-xs font-semibold text-[#101828] hover:bg-slate-50"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            {showSource ? 'Hide Source' : 'View Source Record'}
          </button>

          <button
            onClick={onClose}
            className="ml-auto rounded-lg border border-[#EAECF0] bg-white px-3 py-2 text-xs font-semibold text-[#667085] hover:bg-slate-50 hover:text-[#101828]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
