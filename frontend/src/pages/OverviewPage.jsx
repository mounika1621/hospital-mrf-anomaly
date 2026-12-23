import React from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  Cell,
} from 'recharts'
import { Building2, FileSpreadsheet, Flag, AlertTriangle, ArrowRight } from 'lucide-react'
import { fmtUSD, fmtPct, fmtNum, severityBadgeClass } from '../utils.js'

export default function OverviewPage({ data, onNavigateFlags, onOpenDrg }) {
  if (!data) return <div className="p-8 text-slate-500">Loading overview…</div>

  const { summary, top_flags: topFlags, drg_distributions: drgDist, hospitals } = data
  const dq = summary.dq_summary || {}
  const anom = summary.anomaly_summary || {}
  const bySev = anom.by_severity || {}

  const distChart = (drgDist || []).map((d) => ({
    drg: `DRG ${d.ms_drg_code}`,
    code: d.ms_drg_code,
    median: Math.round(d.median_val || 0),
    p25: Math.round(d.p25_val || 0),
    p75: Math.round(d.p75_val || 0),
    medicare: Math.round(d.avg_medicare_ref || 0),
    max: Math.round(d.max_val || 0),
  }))

  const sevChart = [
    { name: 'High', count: bySev.High || 0, color: '#dc2626' },
    { name: 'Medium', count: bySev.Medium || 0, color: '#d97706' },
    { name: 'Low', count: bySev.Low || 0, color: '#0284c7' },
  ]

  const layoutCounts = summary.layouts || {}

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Anonymized inpatient MS-DRG price-transparency audit across{' '}
            <span className="font-semibold text-slate-800">{summary.hospital_count} hospitals</span>{' '}
            ({(summary.states || []).join(' & ')}). Every flag is a{' '}
            <span className="font-semibold text-slate-800">lead to investigate</span>, never proof of overpayment or fraud.
          </p>
        </div>
        <button
          onClick={onNavigateFlags}
          className="inline-flex items-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700"
        >
          Review All Flags <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hospitals</span>
            <Building2 className="h-5 w-5 text-navy-700" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{summary.hospital_count}</div>
          <div className="mt-1 text-xs text-slate-500">
            {Object.entries(layoutCounts).map(([k, v]) => `${k}: ${v}`).join(' · ')}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Raw Rows Scanned</span>
            <FileSpreadsheet className="h-5 w-5 text-navy-700" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {fmtNum(summary.total_raw_mrf_rows_scanned)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {fmtNum(dq.total_input_rows)} target MS-DRG candidate rows reconciled
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Flags</span>
            <Flag className="h-5 w-5 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{fmtNum(anom.total_flags)}</div>
          <div className="mt-1 text-xs text-slate-500">
            {fmtNum(anom.severity_inversions_raw)} severity inversions detected
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">High Priority Leads</span>
            <AlertTriangle className="h-5 w-5 text-red-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-red-700">{fmtNum(bySev.High || 0)}</div>
          <div className="mt-1 text-xs text-slate-500">Requires ≥ 2 independent signals</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                MS-DRG Wage-Adjusted Median vs. Medicare Reference
              </h2>
              <p className="text-xs text-slate-500">
                Hospital-level median negotiated rate estimate (one value per hospital) vs. FY-matched IPPS estimate
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distChart} margin={{ top: 10, right: 16, left: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="drg" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => fmtUSD(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="median" name="Peer Median (Wage-Adj)" fill="#16305a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="medicare" name="Medicare Ref Estimate" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900">Flags by Priority Tier</h2>
          <p className="mb-3 text-xs text-slate-500">
            Score 0–100 is an investigation triage score, not fraud probability
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sevChart} layout="vertical" margin={{ top: 8, right: 20, left: 10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={64} />
                <Tooltip />
                <Bar dataKey="count" name="Flags" radius={[0, 4, 4, 0]}>
                  {sevChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Cohort mix:</span>{' '}
            {hospitals.filter((h) => h.state === 'OH').length} OH ·{' '}
            {hospitals.filter((h) => h.state === 'PA').length} PA ·{' '}
            {hospitals.filter((h) => h.teaching_tier === 'Major Teaching').length} Major Teaching
          </div>
        </div>
      </div>

      {/* Top Findings Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Top Investigation Leads</h2>
            <p className="text-xs text-slate-500">Highest priority scores across hospital rollups, severity inversions, and payer contracts</p>
          </div>
          <button
            onClick={onNavigateFlags}
            className="text-xs font-semibold text-navy-700 hover:underline"
          >
            View all →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Flag</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">DRG</th>
                <th className="px-4 py-3">Observed</th>
                <th className="px-4 py-3">vs. Peer</th>
                <th className="px-4 py-3">Signals</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(topFlags || []).slice(0, 8).map((f) => (
                <tr key={f.flag_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{f.flag_id}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${severityBadgeClass(f.severity)}`}>
                      {f.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{f.priority_score}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{f.hospital_anon_id}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onOpenDrg(f.ms_drg_code)}
                      className="font-mono text-xs font-semibold text-navy-700 hover:underline"
                    >
                      {f.ms_drg_code}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{fmtUSD(f.observed_value)}</td>
                  <td className="px-4 py-3 text-slate-700">{fmtPct(f.pct_vs_peer)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{f.methods_triggered_str}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
