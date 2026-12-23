import React, { useMemo, useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { buildTrendSeries } from '../../services/priceChangeDemoService.js'
import { fmtUSD } from '../../utils.js'

const PERIODS = ['Daily', 'Weekly', 'Monthly']

export default function HospitalPriceTrendChart({ records }) {
  const [period, setPeriod] = useState('Monthly')

  const data = useMemo(() => buildTrendSeries(records, period), [records, period])

  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#101828]">Hospital Price Trends</h2>
          <p className="text-xs text-[#667085]">
            Historical pricing movements across selected hospitals and DRGs (average comparable case rate, USD).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#EAECF0] bg-[#F5F7FB] p-0.5">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                period === p
                  ? 'bg-white text-[#2563EB] shadow-sm'
                  : 'text-[#667085] hover:text-[#101828]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="h-80">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-[#667085]">
            No comparable pricing records match the current filters.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#667085' }} />
              <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#667085' }} />
              <Tooltip
                formatter={(val, name) => [fmtUSD(val), name]}
                contentStyle={{
                  borderRadius: '10px',
                  borderColor: '#EAECF0',
                  boxShadow: '0 4px 12px rgba(16,24,40,0.08)',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="previous"
                name="Previous Pricing"
                stroke="#60A5FA"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                activeDot={{ r: 6 }}
                animationDuration={450}
              />
              <Line
                type="monotone"
                dataKey="current"
                name="Current Pricing"
                stroke="#2563EB"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                activeDot={{ r: 6 }}
                animationDuration={450}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
