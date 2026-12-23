import React, { useMemo, useState } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { HOSPITAL_BENCHMARKS } from '../../data/mediguardData.js'
import { fmtUSD } from '../../components/shared/UIPrimitives.jsx'

export default function HospitalBenchmarkingPage() {
  const [drgKey, setDrgKey] = useState('drg470')
  const [stateFilter, setStateFilter] = useState('ALL')
  const [tierFilter, setTierFilter] = useState('ALL')

  const drgMeta = {
    drg871: { label: 'MS-DRG 871 – Sepsis w/ MCC', medicare: 13650 },
    drg470: { label: 'MS-DRG 470 – Major Joint Replacement', medicare: 13560 },
    drg291: { label: 'MS-DRG 291 – Heart Failure w/ MCC', medicare: 9020 },
    drg064: { label: 'MS-DRG 064 – Stroke / ICH w/ MCC', medicare: 14130 },
  }[drgKey]

  const rows = useMemo(() => {
    return HOSPITAL_BENCHMARKS.filter((h) => {
      if (stateFilter !== 'ALL' && h.state !== stateFilter) return false
      if (tierFilter !== 'ALL' && h.tier !== tierFilter) return false
      return true
    }).sort((a, b) => b[drgKey] - a[drgKey])
  }, [drgKey, stateFilter, tierFilter])

  const peerMedian = rows.length
    ? rows.slice().sort((a, b) => a[drgKey] - b[drgKey])[Math.floor(rows.length / 2)][drgKey]
    : 0

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
          Peer Cohort Analytics
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Hospital Benchmarking</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Compare published inpatient rates across peer hospitals, teaching tiers, and Medicare IPPS estimates.
        </p>
      </div>

      {/* Filters */}
      <div className="mg-card flex flex-wrap items-end gap-4 p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-500">MS-DRG</label>
          <select value={drgKey} onChange={(e) => setDrgKey(e.target.value)} className="mg-input">
            <option value="drg470">DRG 470 – Joint Replacement</option>
            <option value="drg871">DRG 871 – Sepsis</option>
            <option value="drg291">DRG 291 – Heart Failure</option>
            <option value="drg064">DRG 064 – Stroke</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-500">State</label>
          <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="mg-input">
            <option value="ALL">All States</option>
            <option value="OH">Ohio (OH)</option>
            <option value="PA">Pennsylvania (PA)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-500">Teaching Tier</label>
          <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} className="mg-input">
            <option value="ALL">All Tiers</option>
            <option value="Major Teaching">Major Teaching</option>
            <option value="Community Teaching">Community Teaching</option>
            <option value="Minor Teaching">Minor Teaching</option>
            <option value="Non-Teaching">Non-Teaching</option>
          </select>
        </div>

        <div className="ml-auto flex gap-6 text-right text-xs">
          <div>
            <div className="text-slate-500">Peer Median</div>
            <div className="text-lg font-bold text-[#14B8A6]">{fmtUSD(peerMedian)}</div>
          </div>
          <div>
            <div className="text-slate-500">Medicare IPPS Ref</div>
            <div className="text-lg font-bold text-slate-900 dark:text-white">{fmtUSD(drgMeta.medicare)}</div>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="mg-card p-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{drgMeta.label}</h2>
        <p className="mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
          Dashed amber line = Medicare IPPS Reference Estimate (IME/DSH/outliers excluded)
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 16, right: 24, left: 8, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
              <XAxis
                dataKey="hospital"
                tick={{ fontSize: 10, fill: '#94A3B8' }}
                angle={-18}
                textAnchor="end"
                height={52}
                interval={0}
              />
              <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip formatter={(v) => fmtUSD(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={drgMeta.medicare} stroke="#F59E0B" strokeDasharray="6 4" strokeWidth={2} />
              <Bar dataKey={drgKey} name="Published Median Rate" fill="#14B8A6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table */}
      <div className="mg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500 dark:bg-[#0B1220]/70 dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Teaching Tier</th>
                <th className="px-4 py-3">Beds</th>
                <th className="px-4 py-3">Selected DRG</th>
                <th className="px-4 py-3">vs. Peer Median</th>
                <th className="px-4 py-3">MRF Quality</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => {
                const diffPct = peerMedian ? ((r[drgKey] - peerMedian) / peerMedian) * 100 : 0
                return (
                  <tr key={r.hospital} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{r.hospital}</td>
                    <td className="px-4 py-3">{r.state}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-[#94A3B8]">{r.tier}</td>
                    <td className="px-4 py-3">{r.beds}</td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{fmtUSD(r[drgKey])}</td>
                    <td className={`px-4 py-3 font-semibold ${diffPct > 20 ? 'text-[#EF4444]' : diffPct < -10 ? 'text-[#10B981]' : 'text-slate-600 dark:text-slate-300'}`}>
                      {diffPct > 0 ? '+' : ''}{diffPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#14B8A6]">{r.qualityScore}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
