import React, { useEffect, useState } from 'react'
import {
  ComposedChart,
  Bar,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts'
import { apiGet, fmtUSD, fmtPct } from '../utils.js'

export default function DrgExplorerPage({ initialDrg = '871' }) {
  const [drg, setDrg] = useState(initialDrg)
  const [measure, setMeasure] = useState('negotiated_rate_estimate')
  const [stateFilter, setStateFilter] = useState('ALL')
  const [teaching, setTeaching] = useState('ALL')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setDrg(initialDrg)
  }, [initialDrg])

  useEffect(() => {
    const qs = new URLSearchParams({ drg, measure, state: stateFilter, teaching })
    apiGet(`/api/drg-explorer?${qs}`)
      .then((res) => {
        setData(res)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [drg, measure, stateFilter, teaching])

  if (error) return <div className="p-6 text-red-700">{error}</div>
  if (!data) return <div className="p-8 text-slate-500">Loading DRG explorer…</div>

  const hospRows = data.hospitals || []
  const drgList = data.filters?.drgs || []
  const currentDrgMeta = drgList.find((d) => d.ms_drg_code === drg)

  // Hospital comparison chart data (wage-adjusted median + P10-P90 range)
  const barData = hospRows.map((h) => ({
    name: h.hospital_anon_id,
    median_wa: Math.round(h.hosp_median_wage_adj || 0),
    p10: Math.round(h.hosp_p10_value || 0),
    p90: Math.round(h.hosp_p90_value || 0),
    medicare_ref: Math.round(h.medicare_ref_adjusted || 0),
    state: h.state,
    teaching: h.teaching_tier,
    payers: h.unique_payers,
  }))

  // Strip plot numeric index mapping
  const hospIndexMap = Object.fromEntries(hospRows.map((h, i) => [h.hospital_anon_id, i + 1]))
  const stripPoints = (data.points || []).map((pt) => ({
    x: hospIndexMap[pt.hospital_anon_id] || 0,
    y: Math.round(pt.value_wage_adjusted || 0),
    hospital: pt.hospital_anon_id,
    payer: pt.payer_name,
    plan: pt.plan_name,
    method: pt.methodology_norm,
    estimated: pt.is_estimated,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">DRG Explorer</h1>
        <p className="mt-1 text-sm text-slate-600">
          {currentDrgMeta
            ? `MS-DRG ${currentDrgMeta.ms_drg_code}: ${currentDrgMeta.table_5_exact_title}`
            : `MS-DRG ${drg}`}
          . Comparing like-with-like measures only (negotiated-rate estimates vs. actual v3.0 median allowed amounts stay separate).
        </p>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-end gap-4 p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">MS-DRG</label>
          <select
            value={drg}
            onChange={(e) => setDrg(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            {drgList.map((d) => (
              <option key={d.ms_drg_code} value={d.ms_drg_code}>
                {d.ms_drg_code} — {d.role === 'headline' ? '★ ' : ''}{d.table_5_exact_title.slice(0, 42)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Measure (separate)</label>
          <select
            value={measure}
            onChange={(e) => setMeasure(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="negotiated_rate_estimate">Negotiated Rate Estimate</option>
            <option value="median_allowed_amount">v3.0 Median Allowed Amount</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">State</label>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="ALL">All States</option>
            {(data.filters?.states || []).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Teaching Status</label>
          <select
            value={teaching}
            onChange={(e) => setTeaching(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="ALL">All Tiers</option>
            {(data.filters?.teaching_tiers || []).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="ml-auto flex gap-4 text-right text-xs">
          <div>
            <div className="text-slate-500">Medicare Ref Est.</div>
            <div className="text-base font-bold text-teal-700">{fmtUSD(data.medicare_ref_adjusted)}</div>
          </div>
          <div>
            <div className="text-slate-500">Cohort Median (WA)</div>
            <div className="text-base font-bold text-navy-800">{fmtUSD(data.cohort_median_wage_adj)}</div>
          </div>
        </div>
      </div>

      {/* Hospital Median Comparison Bar Chart */}
      <div className="card p-5">
        <h2 className="text-base font-semibold text-slate-900">Hospital Comparison (Wage-Adjusted Median)</h2>
        <p className="mb-3 text-xs text-slate-500">
          One median value per hospital prevents high-payer-count hospitals from dominating benchmarks. Dashed teal line = Medicare reference estimate (excludes IME/DSH/outliers).
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={barData} margin={{ top: 18, right: 110, left: 10, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-25} textAnchor="end" interval={0} height={54} />
              <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(v, label) => [fmtUSD(v), label]}
                labelFormatter={(lbl) => `${lbl}`}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="median_wa" name="Hospital Median (Wage-Adj)" fill="#16305a" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              {data.medicare_ref_adjusted && (
                <ReferenceLine
                  y={data.medicare_ref_adjusted}
                  stroke="#0d9488"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  label={{
                    value: `Medicare ${fmtUSD(data.medicare_ref_adjusted)}`,
                    position: 'right',
                    fill: '#0f766e',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Strip Plot across Individual Payer Contracts */}
      <div className="card p-5">
        <h2 className="text-base font-semibold text-slate-900">Payer-Contract Strip Plot (Wage-Adjusted)</h2>
        <p className="mb-3 text-xs text-slate-500">
          Each dot is one payer/plan contract ({stripPoints.length} points). Reveals within-hospital payer spread and extreme contract outliers.
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 20, left: 10, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                type="number"
                dataKey="x"
                domain={[0.5, Math.max(1.5, hospRows.length + 0.5)]}
                ticks={hospRows.map((_, i) => i + 1)}
                tickFormatter={(i) => hospRows[i - 1]?.hospital_anon_id || ''}
                tick={{ fontSize: 10 }}
                angle={-25}
                textAnchor="end"
                height={56}
              />
              <YAxis type="number" dataKey="y" tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 12 }} />
              <ZAxis range={[36, 36]} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ payload }) => {
                  if (!payload || !payload.length) return null
                  const p = payload[0].payload
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-md">
                      <div className="font-semibold text-slate-900">{p.hospital}</div>
                      <div className="text-slate-700">{p.payer} · {p.plan}</div>
                      <div className="mt-1 font-bold text-navy-800">{fmtUSD(p.y)} ({p.method})</div>
                      <div className="text-slate-500">{p.estimated ? 'Estimated/converted' : 'Direct dollar'}</div>
                    </div>
                  )
                }}
              />
              {data.medicare_ref_adjusted && (
                <ReferenceLine y={data.medicare_ref_adjusted} stroke="#0d9488" strokeDasharray="6 4" strokeWidth={2} />
              )}
              <Scatter name="Payer contracts" data={stripPoints} fill="#2563eb" fillOpacity={0.55} isAnimationActive={false} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Hospital Detail Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Hospital Peer-Group Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Hospital</th>
                <th className="px-4 py-2.5">State / Tier</th>
                <th className="px-4 py-2.5">Median (WA)</th>
                <th className="px-4 py-2.5">P10 – P90</th>
                <th className="px-4 py-2.5">Medicare Ratio</th>
                <th className="px-4 py-2.5">Peer Median</th>
                <th className="px-4 py-2.5">Robust Z</th>
                <th className="px-4 py-2.5">Peer Group (n)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hospRows.map((h) => (
                <tr key={h.hospital_anon_id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{h.hospital_anon_id}</td>
                  <td className="px-4 py-2.5 text-slate-600">{h.state} · {h.teaching_tier} · {h.size_tier}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{fmtUSD(h.hosp_median_wage_adj)}</td>
                  <td className="px-4 py-2.5 text-slate-600">{fmtUSD(h.hosp_p10_value)} – {fmtUSD(h.hosp_p90_value)}</td>
                  <td className="px-4 py-2.5 text-slate-800">{h.hosp_medicare_ratio ? `${h.hosp_medicare_ratio.toFixed(2)}×` : '—'}</td>
                  <td className="px-4 py-2.5 text-slate-700">{fmtUSD(h.peer_median_wage_adj)}</td>
                  <td className="px-4 py-2.5 font-mono">{h.robust_z_log !== null ? h.robust_z_log.toFixed(2) : '—'}</td>
                  <td className="px-4 py-2.5 text-slate-500">{h.peer_group_level} (n={h.peer_count})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
