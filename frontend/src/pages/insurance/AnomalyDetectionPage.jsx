import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, AlertTriangle, Briefcase, CheckCircle2, ArrowUpRight } from 'lucide-react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useApp } from '../../context/AppContext.jsx'
import { ANOMALIES, INSURANCE_METRICS } from '../../data/mediguardData.js'
import { KpiCard, RiskBadge, SlideOverDrawer, EmptyState, fmtUSD } from '../../components/shared/UIPrimitives.jsx'

export default function AnomalyDetectionPage() {
  const { createCaseFromAnomaly, globalSearch } = useApp()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [riskFilter, setRiskFilter] = useState('ALL')
  const [drgFilter, setDrgFilter] = useState('ALL')
  const [selected, setSelected] = useState(null)

  const filtered = useMemo(() => {
    const q = (search || globalSearch).trim().toLowerCase()
    return ANOMALIES.filter((a) => {
      if (riskFilter !== 'ALL' && a.risk !== riskFilter) return false
      if (drgFilter !== 'ALL' && a.drgCode !== drgFilter) return false
      if (q) {
        return (
          a.hospital.toLowerCase().includes(q) ||
          a.drgCode.includes(q) ||
          a.procedure.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [search, globalSearch, riskFilter, drgFilter])

  const counts = {
    total: INSURANCE_METRICS.anomaliesDetected,
    Critical: ANOMALIES.filter((a) => a.risk === 'Critical').length + 17,
    High: ANOMALIES.filter((a) => a.risk === 'High').length + 44,
    Medium: ANOMALIES.filter((a) => a.risk === 'Medium').length + 72,
    Low: ANOMALIES.filter((a) => a.risk === 'Low').length + 45,
  }

  const handleOpenCase = (anomaly) => {
    createCaseFromAnomaly(anomaly)
    setSelected(null)
    navigate('/insurance/investigations')
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
          Multi-Signal Pricing Surveillance
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Anomaly Detection</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Click any anomaly to inspect peer benchmarks, historical trends, supporting evidence, and verification steps.
        </p>
      </div>

      {/* Category Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard title="Total Anomalies" value={counts.total} subtitle="Portfolio leads" icon={AlertTriangle} accent="teal" />
        <KpiCard title="Critical" value={counts.Critical} subtitle="Immediate audit" accent="red" />
        <KpiCard title="High" value={counts.High} subtitle="Multi-signal" accent="amber" />
        <KpiCard title="Medium" value={counts.Medium} subtitle="Monitor closely" accent="teal" />
        <KpiCard title="Low" value={counts.Low} subtitle="Informational" accent="slate" />
      </div>

      {/* Search & Filter */}
      <div className="mg-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hospital, DRG, procedure, ID…"
            className="mg-input w-full pl-9"
          />
        </div>
        <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="mg-input">
          <option value="ALL">All Risk Levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select value={drgFilter} onChange={(e) => setDrgFilter(e.target.value)} className="mg-input">
          <option value="ALL">All DRGs</option>
          <option value="871">DRG 871 – Sepsis</option>
          <option value="470">DRG 470 – Joint Replacement</option>
          <option value="291">DRG 291 – Heart Failure</option>
          <option value="064">DRG 064 – Stroke</option>
        </select>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No matching anomalies"
          description="Try clearing your risk or DRG filters to view all detected pricing anomalies."
          action={
            <button
              onClick={() => {
                setSearch('')
                setRiskFilter('ALL')
                setDrgFilter('ALL')
              }}
              className="mg-btn-secondary"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="mg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500 dark:bg-[#0B1220]/70 dark:text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Hospital Name</th>
                  <th className="px-4 py-3">DRG / Procedure</th>
                  <th className="px-4 py-3">Published Price</th>
                  <th className="px-4 py-3">Peer Benchmark</th>
                  <th className="px-4 py-3">Variation</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Detected</th>
                  <th className="px-4 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setSelected(a)}
                    className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{a.hospital}</div>
                      <div className="text-[11px] text-slate-500">{a.state} · {a.payer}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono font-semibold text-[#14B8A6]">DRG {a.drgCode}</div>
                      <div className="max-w-[220px] truncate text-slate-500 dark:text-[#94A3B8]">{a.procedure}</div>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">{fmtUSD(a.publishedPrice)}</td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{fmtUSD(a.peerBenchmark)}</td>
                    <td className={`px-4 py-3.5 font-bold ${a.variationPct > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>
                      {a.variationPct > 0 ? '+' : ''}{a.variationPct}%
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div className="h-full bg-[#14B8A6]" style={{ width: `${a.confidence}%` }} />
                        </div>
                        <span className="font-semibold">{a.confidence}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5"><RiskBadge level={a.risk} /></td>
                    <td className="px-4 py-3.5 text-slate-500">{a.detectedDate}</td>
                    <td className="px-4 py-3.5 text-right">
                      <button className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#14B8A6] hover:bg-teal-500/10 dark:border-slate-700">
                        Details <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Investigation Slide-over Drawer */}
      <SlideOverDrawer
        open={Boolean(selected)}
        title={selected ? `${selected.hospital} · DRG ${selected.drgCode}` : ''}
        subtitle={selected ? `${selected.id} · ${selected.procedure} (${selected.payer})` : ''}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-slate-500">Source: {selected.sourceRef}</span>
              <div className="flex gap-2">
                <button onClick={() => setSelected(null)} className="mg-btn-secondary text-xs">
                  Close
                </button>
                <button onClick={() => handleOpenCase(selected)} className="mg-btn-primary text-xs">
                  <Briefcase className="h-3.5 w-3.5" /> Open Investigation Case
                </button>
              </div>
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-5 text-xs">
            {/* Price comparison */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="text-[11px] text-slate-500">Published Price</div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{fmtUSD(selected.publishedPrice)}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="text-[11px] text-slate-500">Peer Benchmark</div>
                <div className="mt-1 text-lg font-bold text-[#14B8A6]">{fmtUSD(selected.peerBenchmark)}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="text-[11px] text-slate-500">Medicare Ref Est.</div>
                <div className="mt-1 text-lg font-bold text-slate-700 dark:text-slate-200">{fmtUSD(selected.medicareRef)}</div>
              </div>
            </div>

            {/* Historical pricing chart */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="mb-2 font-semibold text-slate-900 dark:text-white">Historical Pricing vs. Peer Median</div>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={selected.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                    <XAxis dataKey="quarter" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fill: '#94A3B8' }} width={40} />
                    <Tooltip formatter={(v) => fmtUSD(v)} />
                    <Line type="monotone" dataKey="hospital" name="Hospital" stroke="#EF4444" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="peer" name="Peer Median" stroke="#14B8A6" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Peer Hospital Comparison Mini Bar */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="mb-2 font-semibold text-slate-900 dark:text-white">Peer Comparison Snapshot</div>
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      { label: 'Published', value: selected.publishedPrice },
                      { label: 'Peer Median', value: selected.peerBenchmark },
                      { label: 'Medicare Ref', value: selected.medicareRef },
                    ]}
                    layout="vertical"
                    margin={{ left: 16, right: 16 }}
                  >
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} width={82} />
                    <Tooltip formatter={(v) => fmtUSD(v)} />
                    <Bar dataKey="value" fill="#14B8A6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Explanation */}
            <div>
              <h3 className="mb-1.5 font-semibold uppercase tracking-wide text-slate-500">Detection Explanation</h3>
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-200">
                {selected.explanation}
              </p>
            </div>

            {/* Supporting Evidence */}
            <div>
              <h3 className="mb-1.5 font-semibold uppercase tracking-wide text-slate-500">Supporting Evidence</h3>
              <ul className="space-y-1.5">
                {selected.evidence.map((ev) => (
                  <li key={ev} className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-[#0B1220]">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14B8A6]" />
                    <span className="text-slate-700 dark:text-slate-200">{ev}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Recommended Verification Steps */}
            <div>
              <h3 className="mb-1.5 font-semibold uppercase tracking-wide text-slate-500">Recommended Verification Steps</h3>
              <ol className="list-decimal space-y-1.5 pl-4 text-slate-600 dark:text-[#94A3B8]">
                {selected.verificationSteps.map((st) => (
                  <li key={st}>{st}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  )
}
