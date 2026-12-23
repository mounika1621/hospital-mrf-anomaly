import React, { useMemo } from 'react'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { DRG_OPTIONS } from '../../services/priceChangeDemoService.js'

const TYPE_COLORS = {
  Increased: '#DC2626',
  Decreased: '#16A34A',
  Unchanged: '#98A2B3',
  New: '#2563EB',
  Removed: '#475467',
}

export default function PriceChangeDistribution({ records }) {
  const donutData = useMemo(() => {
    const counts = { Increased: 0, Decreased: 0, Unchanged: 0, New: 0, Removed: 0 }
    records.forEach((r) => {
      if (r.changeType === 'Price Increase') counts.Increased += 1
      else if (r.changeType === 'Price Decrease') counts.Decreased += 1
      else if (r.changeType === 'Unchanged') counts.Unchanged += 1
      else if (r.changeType === 'New Record') counts.New += 1
      else if (r.changeType === 'Removed Record') counts.Removed += 1
    })
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value, color: TYPE_COLORS[name] }))
  }, [records])

  const drgData = useMemo(() => {
    return DRG_OPTIONS.map((d) => {
      const sub = records.filter((r) => r.drgCode === d.code && r.changeType !== 'Unchanged')
      return {
        drg: `DRG ${d.code}`,
        changes: sub.length,
        increases: sub.filter((r) => r.changeType === 'Price Increase').length,
        decreases: sub.filter((r) => r.changeType === 'Price Decrease').length,
      }
    })
  }, [records])

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* A. Donut Chart: Price Change by Type */}
      <div className="rounded-xl border border-[#EAECF0] bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-[#101828]">Price Change by Type</h2>
        <p className="mb-3 text-xs text-[#667085]">Breakdown of records across price movement classifications.</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={donutData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={88}
                paddingAngle={2}
              >
                {donutData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* B. Vertical Bar Chart: Price Change by DRG */}
      <div className="rounded-xl border border-[#EAECF0] bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-[#101828]">Price Change by DRG</h2>
        <p className="mb-3 text-xs text-[#667085]">Number of detected price changes for the four headline MS-DRGs.</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={drgData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
              <XAxis dataKey="drg" tick={{ fontSize: 12, fill: '#667085' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#667085' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="increases" name="Increases" fill="#DC2626" radius={[4, 4, 0, 0]} />
              <Bar dataKey="decreases" name="Decreases" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
