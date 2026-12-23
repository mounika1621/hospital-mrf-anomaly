import React, { useState } from 'react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { HOSPITAL_BENCHMARKS } from '../../data/mediguardData.js'
import { fmtUSD } from '../../components/shared/UIPrimitives.jsx'

const PAYER_MIX_RATES = [
  { payer: 'Apex Commercial PPO', drg871: 36400, drg470: 38900, drg291: 23800 },
  { payer: 'BlueShield Choice', drg871: 28900, drg470: 31200, drg291: 10455 },
  { payer: 'Cigna Open Access', drg871: 31400, drg470: 33100, drg291: 19200 },
  { payer: 'Medicare Advantage', drg871: 14100, drg470: 14900, drg291: 9600 },
  { payer: 'Medicaid Managed', drg871: 11800, drg470: 12400, drg291: 8200 },
]

const QUARTERLY_VERSIONS = [
  { period: 'Q1 2026', published: 29800, peer: 22900, medicare: 13560 },
  { period: 'Q2 2026', published: 31200, peer: 23300, medicare: 13560 },
  { period: 'Q3 2026', published: 35600, peer: 23800, medicare: 13560 },
  { period: 'Q4 2026', published: 38900, peer: 24100, medicare: 13560 },
]

export default function HospitalAnalyticsPage({ mode = 'analytics' }) {
  const [selectedDrg, setSelectedDrg] = useState('drg470')
  const title = mode === 'trends' ? 'Historical Price Trends' : 'Hospital Pricing Analytics'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#10B981]">
            Revenue Integrity Intelligence
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Analyze payer-specific negotiated spreads, version-over-version price movements, and peer benchmarks.
          </p>
        </div>

        <select value={selectedDrg} onChange={(e) => setSelectedDrg(e.target.value)} className="mg-input">
          <option value="drg470">DRG 470 – Major Joint Replacement</option>
          <option value="drg871">DRG 871 – Sepsis</option>
          <option value="drg291">DRG 291 – Heart Failure</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="mg-card p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Payer-Specific Negotiated Spread</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
            Commercial PPO vs. Medicare Advantage & Medicaid published schedules
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={PAYER_MIX_RATES}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis dataKey="payer" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip formatter={(v) => fmtUSD(v)} />
                <Bar dataKey={selectedDrg} name="Published Rate" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mg-card p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Version-over-Version Movement</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
            Quarterly MRF updates vs. peer median and Medicare IPPS baseline
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={QUARTERLY_VERSIONS}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip formatter={(v) => fmtUSD(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="published" name="Your MRF" stroke="#10B981" strokeWidth={2.5} />
                <Line type="monotone" dataKey="peer" name="Peer Median" stroke="#14B8A6" strokeWidth={2} />
                <Line type="monotone" dataKey="medicare" name="Medicare Ref" stroke="#94A3B8" strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Peer Benchmark Table */}
      <div className="mg-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Peer Benchmark Comparison</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500 dark:bg-[#0B1220]">
              <tr>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">DRG 871</th>
                <th className="px-4 py-3">DRG 470</th>
                <th className="px-4 py-3">DRG 291</th>
                <th className="px-4 py-3">Quality Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {HOSPITAL_BENCHMARKS.map((h) => (
                <tr key={h.hospital} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{h.hospital}</td>
                  <td className="px-4 py-3 text-slate-500">{h.tier}</td>
                  <td className="px-4 py-3 font-medium">{fmtUSD(h.drg871)}</td>
                  <td className="px-4 py-3 font-medium">{fmtUSD(h.drg470)}</td>
                  <td className="px-4 py-3 font-medium">{fmtUSD(h.drg291)}</td>
                  <td className="px-4 py-3 font-bold text-[#10B981]">{h.qualityScore}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
