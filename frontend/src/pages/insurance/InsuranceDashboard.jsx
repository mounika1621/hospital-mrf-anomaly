import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  Database,
  AlertTriangle,
  Flame,
  Clock,
  DollarSign,
  ArrowRight,
  MapPin,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { useApp } from '../../context/AppContext.jsx'
import {
  INSURANCE_METRICS,
  MONTHLY_ANOMALY_TRENDS,
  RISK_DISTRIBUTION,
  HOSPITAL_BENCHMARKS,
  REGIONAL_PRICING,
  ANOMALIES,
} from '../../data/mediguardData.js'
import { KpiCard, RiskBadge, StatusBadge, fmtNum, fmtUSD } from '../../components/shared/UIPrimitives.jsx'

export default function InsuranceDashboard() {
  const { cases, globalSearch } = useApp()
  const navigate = useNavigate()

  const highPriorityCases = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    return cases
      .filter((c) => !q || c.hospital.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.drgCode.includes(q))
      .slice(0, 5)
  }, [cases, globalSearch])

  const pendingCount = cases.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
            Insurance Payment Integrity
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Executive Risk & Anomaly Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Portfolio-wide MRF variance tracking across monitored acute-care hospitals (interactive demo dataset).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate('/insurance/anomalies')} className="mg-btn-secondary">
            Explore Anomalies
          </button>
          <button onClick={() => navigate('/insurance/investigations')} className="mg-btn-primary">
            Investigation Center <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 6 Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          title="Hospitals Monitored"
          value={fmtNum(INSURANCE_METRICS.hospitalsMonitored)}
          subtitle="OH & PA acute care"
          icon={Building2}
          accent="teal"
        />
        <KpiCard
          title="MRF Records Analyzed"
          value={fmtNum(INSURANCE_METRICS.mrfRecordsAnalyzed)}
          subtitle="CSV & JSON v3.0"
          icon={Database}
          accent="emerald"
        />
        <KpiCard
          title="Anomalies Detected"
          value={fmtNum(INSURANCE_METRICS.anomaliesDetected)}
          subtitle="Multi-signal leads"
          icon={AlertTriangle}
          accent="amber"
        />
        <KpiCard
          title="Critical Cases"
          value={fmtNum(INSURANCE_METRICS.criticalCases)}
          subtitle="≥ 2 indep. signals"
          icon={Flame}
          accent="red"
        />
        <KpiCard
          title="Pending Investigations"
          value={fmtNum(pendingCount + 23)}
          subtitle="Active audit queue"
          icon={Clock}
          accent="amber"
        />
        <KpiCard
          title="Est. Financial Exposure"
          value="$4.82M"
          subtitle="Simulated annual impact"
          icon={DollarSign}
          accent="teal"
        />
      </div>

      {/* Row 1 Charts: Monthly Anomaly Trends + Risk Distribution Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="mg-card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Monthly Anomaly Trends</h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Detected anomalies vs. resolved investigations across the past 6 months
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={MONTHLY_ANOMALY_TRENDS} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mgTealGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="mgEmerGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="total" name="Detected Anomalies" stroke="#14B8A6" strokeWidth={2.5} fill="url(#mgTealGrad)" />
                <Area type="monotone" dataKey="resolved" name="Resolved Cases" stroke="#10B981" strokeWidth={2} fill="url(#mgEmerGrad)" />
                <Area type="monotone" dataKey="critical" name="Critical Leads" stroke="#EF4444" strokeWidth={2} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mg-card p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Risk Distribution</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
            Classification of active anomaly leads
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={RISK_DISTRIBUTION}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {RISK_DISTRIBUTION.map((e) => (
                    <Cell key={e.name} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Hospital Price Comparison + Regional Pricing */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="mg-card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Hospital Price Comparison (MS-DRG 470 vs. 871)
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Published commercial medians compared across peer hospitals
              </p>
            </div>
            <button onClick={() => navigate('/insurance/benchmarking')} className="text-xs font-semibold text-[#14B8A6] hover:underline">
              Full Benchmarks →
            </button>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={HOSPITAL_BENCHMARKS.slice(0, 6)} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis
                  dataKey="hospital"
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  tickFormatter={(v) => v.split(' ').slice(0, 2).join(' ')}
                />
                <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip formatter={(v) => fmtUSD(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="drg470" name="DRG 470 (Joint)" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="drg871" name="DRG 871 (Sepsis)" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mg-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#14B8A6]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Regional Pricing Snapshot</h2>
          </div>
          <div className="space-y-3">
            {REGIONAL_PRICING.map((reg) => (
              <div key={reg.region} className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">{reg.region}</span>
                  <span className="font-semibold text-[#14B8A6]">{reg.hospitals} hospitals</span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{fmtUSD(reg.avgNegotiated)}</span>
                  <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Medicare {fmtUSD(reg.medicareRef)} · {reg.anomalyRate}% flag rate
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Recent Alerts + High-Priority Investigation List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="mg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recent Anomaly Alerts</h2>
            <button onClick={() => navigate('/insurance/anomalies')} className="text-xs font-semibold text-[#14B8A6] hover:underline">
              View All →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {ANOMALIES.slice(0, 4).map((a) => (
              <div
                key={a.id}
                onClick={() => navigate('/insurance/anomalies')}
                className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{a.id}</span>
                    <RiskBadge level={a.risk} />
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {a.hospital} · DRG {a.drgCode}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-[#94A3B8]">{a.procedure}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{fmtUSD(a.publishedPrice)}</div>
                  <div className={`text-xs font-semibold ${a.variationPct > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>
                    {a.variationPct > 0 ? '+' : ''}{a.variationPct}% vs peer
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">High-Priority Investigations</h2>
            <button onClick={() => navigate('/insurance/investigations')} className="text-xs font-semibold text-[#14B8A6] hover:underline">
              Open Queue →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {highPriorityCases.map((c) => (
              <div
                key={c.id}
                onClick={() => navigate('/insurance/investigations')}
                className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#14B8A6]">{c.id}</span>
                    <RiskBadge level={c.riskLevel} />
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {c.hospital}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-[#94A3B8]">
                    {c.issueCategory} · {c.assignedInvestigator}
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
