import React, { useEffect, useMemo, useState } from 'react'
import { Download, Search, X } from 'lucide-react'
import { apiGet, fmtUSD, fmtPct, severityBadgeClass } from '../utils.js'

export default function FlagsPage() {
  const [severity, setSeverity] = useState('ALL')
  const [flagLevel, setFlagLevel] = useState('ALL')
  const [drg, setDrg] = useState('ALL')
  const [hospital, setHospital] = useState('ALL')
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState('priority_score')
  const [sortDir, setSortDir] = useState('desc')
  const [data, setData] = useState(null)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const qs = new URLSearchParams({ severity, flag_level: flagLevel, drg, hospital, search })
    fetch(`/api/flags?${qs}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`API ${res.status}`)
        return res.json()
      })
      .then((res) => {
        setData(res)
        setError('')
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message)
      })
    return () => controller.abort()
  }, [severity, flagLevel, drg, hospital, search])

  const sortedFlags = useMemo(() => {
    const rows = [...(data?.flags || [])]
    rows.sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      if (av === null || av === undefined) return 1
      if (bv === null || bv === undefined) return -1
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av))
    })
    return rows
  }, [data, sortKey, sortDir])

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const exportUrl = `/api/flags/export?${new URLSearchParams({ severity, flag_level: flagLevel, drg, hospital })}`

  const parsedBreakdown = useMemo(() => {
    if (!selected?.score_breakdown_json) return {}
    try {
      return JSON.parse(selected.score_breakdown_json)
    } catch {
      return {}
    }
  }, [selected])

  if (error) return <div className="p-6 text-red-700">{error}</div>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Flagged Leads to Investigate</h1>
          <p className="mt-1 text-sm text-slate-600">
            Click any row for the non-technical auditor explanation, score breakdown, and exact source row reference.
          </p>
        </div>
        <a
          href={exportUrl}
          className="inline-flex items-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700"
        >
          <Download className="h-4 w-4" /> Export Anonymized CSV
        </a>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search payer, flag ID, row ref, explanation…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
          />
        </div>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value="ALL">All Severities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select value={flagLevel} onChange={(e) => setFlagLevel(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value="ALL">All Flag Types</option>
          <option value="hospital_drg">Hospital-DRG Rollup</option>
          <option value="severity_inversion">Severity Inversion</option>
          <option value="payer_contract">Payer Contract Outlier</option>
        </select>
        <select value={drg} onChange={(e) => setDrg(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value="ALL">All DRGs</option>
          {(data?.drgs || []).map((d) => <option key={d} value={d}>DRG {d}</option>)}
        </select>
        <select value={hospital} onChange={(e) => setHospital(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value="ALL">All Hospitals</option>
          {(data?.hospitals || []).map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
        <span className="text-xs font-medium text-slate-500">{sortedFlags.length} flags</span>
      </div>

      {/* Main Split: Table + Detail Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className={`card overflow-hidden ${selected ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
          <div className="max-h-[640px] overflow-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="sticky top-0 bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  {[
                    ['flag_id', 'Flag'],
                    ['severity', 'Sev'],
                    ['priority_score', 'Score'],
                    ['hospital_anon_id', 'Hospital'],
                    ['ms_drg_code', 'DRG'],
                    ['flag_level', 'Type'],
                    ['observed_value', 'Observed'],
                    ['pct_vs_peer', 'vs. Ref'],
                  ].map(([key, label]) => (
                    <th
                      key={key}
                      onClick={() => toggleSort(key)}
                      className="cursor-pointer select-none px-3 py-3 hover:text-slate-900"
                    >
                      {label} {sortKey === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedFlags.slice(0, 250).map((f) => (
                  <tr
                    key={f.flag_id}
                    onClick={() => setSelected(f)}
                    className={`cursor-pointer hover:bg-sky-50/50 ${
                      selected?.flag_id === f.flag_id ? 'bg-sky-50' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5 font-mono text-slate-700">{f.flag_id}</td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${severityBadgeClass(f.severity)}`}>
                        {f.severity}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-900">{f.priority_score}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-800">{f.hospital_anon_id}</td>
                    <td className="px-3 py-2.5 font-mono text-navy-700">{f.ms_drg_code}</td>
                    <td className="px-3 py-2.5 text-slate-600">{f.flag_level.replace('_', ' ')}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{fmtUSD(f.observed_value)}</td>
                    <td className="px-3 py-2.5 text-slate-700">{fmtPct(f.pct_vs_peer)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sortedFlags.length > 250 && (
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
              Showing top 250 of {sortedFlags.length} matching flags. Use filters or Export CSV for the full list.
            </div>
          )}
        </div>

        {/* Detail Drawer */}
        {selected && (
          <div className="card h-fit space-y-4 p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{selected.flag_id}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${severityBadgeClass(selected.severity)}`}>
                    {selected.severity}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {selected.hospital_anon_id} · DRG {selected.ms_drg_code}
                </h2>
                <p className="text-xs text-slate-500">{selected.measure_type} · {selected.payer_name}</p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <div className="text-slate-500">Observed</div>
                <div className="text-base font-bold text-slate-900">{fmtUSD(selected.observed_value)}</div>
              </div>
              <div>
                <div className="text-slate-500">Priority Score</div>
                <div className="text-base font-bold text-navy-800">{selected.priority_score} / 100</div>
              </div>
              <div>
                <div className="text-slate-500">Peer Median (WA)</div>
                <div className="font-semibold text-slate-800">{fmtUSD(selected.peer_median_wage_adj)} ({fmtPct(selected.pct_vs_peer)})</div>
              </div>
              <div>
                <div className="text-slate-500">Medicare Ref Est.</div>
                <div className="font-semibold text-teal-700">{fmtUSD(selected.medicare_ref_adjusted)} ({fmtPct(selected.pct_vs_medicare)})</div>
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Auditor Explanation</h3>
              <p className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700">
                {selected.explanation}
              </p>
            </div>

            <div>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Score Breakdown</h3>
              <div className="space-y-1.5">
                {Object.entries(parsedBreakdown).map(([k, pts]) => (
                  <div key={k} className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5 text-xs">
                    <span className="font-medium text-slate-700">{k}</span>
                    <span className="font-bold text-navy-800">+{pts} pts</span>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Independent signals: {selected.independent_signal_count} (Isolation Forest is supporting evidence only).
              </p>
            </div>

            <div className="border-t border-slate-200 pt-3 text-xs text-slate-600">
              <div><span className="font-semibold">Peer group:</span> {selected.peer_group_level} (n={selected.peer_count})</div>
              <div><span className="font-semibold">Value type:</span> {selected.is_estimated ? 'Estimated / converted' : 'Directly reported'}</div>
              <div><span className="font-semibold">Source file:</span> <span className="font-mono text-[11px]">{selected.source_file}</span></div>
              <div><span className="font-semibold">Source row:</span> <span className="font-mono text-[11px]">{selected.source_row_ref}</span></div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
