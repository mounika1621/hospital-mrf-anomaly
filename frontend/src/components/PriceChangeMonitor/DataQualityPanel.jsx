import React from 'react'
import { ShieldCheck, AlertTriangle, XCircle, Info } from 'lucide-react'

const statusUI = (status) => {
  if (status === 'ok') return { icon: ShieldCheck, cls: 'bg-emerald-50 text-[#16A34A] border-emerald-200', label: 'Clean' }
  if (status === 'critical') return { icon: XCircle, cls: 'bg-red-50 text-[#DC2626] border-red-200', label: 'Guarded' }
  if (status === 'info') return { icon: Info, cls: 'bg-blue-50 text-[#2563EB] border-blue-200', label: 'Info' }
  return { icon: AlertTriangle, cls: 'bg-amber-50 text-amber-800 border-amber-200', label: 'Review' }
}

export default function DataQualityPanel({ indicators }) {
  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-5 shadow-sm">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-[#101828]">Data Quality Indicators</h2>
        <p className="text-xs text-[#667085]">
          Guardrail rule: price-change percentages are never calculated when the previous price is $0 or payment methods are not comparable.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {indicators.map((item) => {
          const { icon: Icon, cls, label } = statusUI(item.status)
          return (
            <div key={item.label} className="rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#101828]">{item.label}</span>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>
                  <Icon className="h-3 w-3" /> {label}
                </span>
              </div>
              <div className="mt-1.5 text-xl font-bold text-[#101828]">{item.count}</div>
              <p className="mt-0.5 text-[11px] text-[#667085]">{item.note}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
