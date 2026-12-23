import React from 'react'
import { AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react'
import { fmtUSD } from '../../utils.js'

export default function UnusualChangesPanel({ records, reviewedIds, onReview }) {
  const alerts = records
    .filter((r) => r.isUnusual && r.percentChange !== null)
    .sort((a, b) => Math.abs(b.percentChange) - Math.abs(a.percentChange))
    .slice(0, 6)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#101828]">
            <AlertTriangle className="h-4.5 w-4.5 text-[#F59E0B]" />
            Changes Requiring Attention
          </h2>
          <p className="text-xs text-[#667085]">
            Unusually large MRF price swings (≥ 25%). These are leads to review — never automatic findings of fraud or overpayment.
          </p>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 border border-amber-200">
          {alerts.length} alerts shown
        </span>
      </div>

      {alerts.length === 0 ? (
        <div className="rounded-xl border border-[#EAECF0] bg-white p-6 text-center text-sm text-[#667085]">
          No unusual price movements (≥ 25%) match the active filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {alerts.map((r) => {
            const isHigh = r.severity === 'High'
            const isReviewed = reviewedIds.has(r.id)
            return (
              <div
                key={r.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-sm transition hover:shadow-md ${
                  isHigh ? 'border-red-200' : 'border-amber-200'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#101828]">{r.hospitalName}</div>
                      <div className="text-xs text-[#667085]">
                        DRG {r.drgCode} – {r.drgDescription}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isHigh
                          ? 'bg-red-50 text-[#DC2626] border border-red-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {r.severity}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F5F7FB] p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-[#667085]">Previous</div>
                      <div className="font-semibold text-[#101828]">{fmtUSD(r.previousPrice)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[#667085]">Current</div>
                      <div className="font-semibold text-[#101828]">{fmtUSD(r.currentPrice)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[#667085]">Change</div>
                      <div className={`font-bold ${r.percentChange > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                        {r.percentChange > 0 ? '+' : ''}{r.percentChange.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#667085]">{r.explanation}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#EAECF0] pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#667085]">
                    {isReviewed ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" /> Reviewed
                      </>
                    ) : (
                      `Effective ${r.effectiveDate}`
                    )}
                  </span>
                  <button
                    onClick={() => onReview(r)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Review <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
