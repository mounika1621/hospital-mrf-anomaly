import React from 'react'
import { Hospital, Database, Activity, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react'
import { fmtNum } from '../../utils.js'

export default function PriceChangeKPICards({ kpis }) {
  const cards = [
    {
      label: 'Hospitals Monitored',
      value: kpis.hospitalsMonitored,
      desc: 'Hospitals with pricing records.',
      icon: Hospital,
      iconBg: 'bg-blue-50',
      iconColor: 'text-[#2563EB]',
      valColor: 'text-[#101828]',
    },
    {
      label: 'Records Compared',
      value: kpis.recordsCompared,
      desc: 'Historical pricing records analyzed.',
      icon: Database,
      iconBg: 'bg-slate-100',
      iconColor: 'text-[#101828]',
      valColor: 'text-[#101828]',
    },
    {
      label: 'Price Changes',
      value: kpis.priceChanges,
      desc: 'Records with detected changes.',
      icon: Activity,
      iconBg: 'bg-sky-50',
      iconColor: 'text-[#2563EB]',
      valColor: 'text-[#2563EB]',
    },
    {
      label: 'Price Increases',
      value: kpis.priceIncreases,
      desc: 'Pricing records that increased.',
      icon: TrendingUp,
      iconBg: 'bg-red-50',
      iconColor: 'text-[#DC2626]',
      valColor: 'text-[#DC2626]',
    },
    {
      label: 'Price Decreases',
      value: kpis.priceDecreases,
      desc: 'Pricing records that decreased.',
      icon: TrendingDown,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#16A34A]',
      valColor: 'text-[#16A34A]',
    },
    {
      label: 'Unusual Changes',
      value: kpis.unusualChanges,
      desc: 'Changes requiring review.',
      icon: AlertTriangle,
      iconBg: 'bg-amber-50',
      iconColor: 'text-[#F59E0B]',
      valColor: 'text-[#D97706]',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map(({ label, value, desc, icon: Icon, iconBg, iconColor, valColor }) => (
        <div
          key={label}
          className="rounded-xl border border-[#EAECF0] bg-white p-4 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold text-[#667085]">{label}</span>
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
              <Icon className={`h-4 w-4 ${iconColor}`} />
            </div>
          </div>
          <div className={`mt-2 text-2xl font-bold tracking-tight ${valColor}`}>{fmtNum(value)}</div>
          <p className="mt-1 text-[11px] leading-snug text-[#667085]">{desc}</p>
        </div>
      ))}
    </div>
  )
}
