import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  Activity,
  AlertTriangle,
  MessageSquareMore,
  TrendingUp,
  ArrowRight,
  FileCheck,
} from 'lucide-react'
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
  Legend,
} from 'recharts'
import { useApp } from '../../context/AppContext.jsx'
import { HOSPITAL_BENCHMARKS } from '../../data/mediguardData.js'
import { KpiCard, RiskBadge, StatusBadge, fmtUSD } from '../../components/shared/UIPrimitives.jsx'

const HOSP_TREND = [
  { quarter: 'Q1 2026', drg470: 29800, drg871: 31200, drg291: 17100 },
  { quarter: 'Q2 2026', drg470: 31200, drg871: 32900, drg291: 17400 },
  { quarter: 'Q3 2026', drg470: 35600, drg871: 34800, drg291: 10455 },
  { quarter: 'Q4 2026', drg470: 38900, drg871: 36400, drg291: 10455 },
]

export default function HospitalDashboard() {
  const { alerts, cases, uploads } = useApp()
  const navigate = useNavigate()

  const myHospital = 'Northstar Medical Center'
  const myCases = cases.filter((c) => c.hospital === myHospital)
  const pendingResp = myCases.filter((c) => c.status === 'Awaiting Hospital Response' || c.status === 'Under Review').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#10B981]">
            Hospital Compliance & Revenue Integrity
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{myHospital}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Monitor CMS 45 CFR §180.50 compliance readiness, peer rate positioning, and payer inquiry responses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate('/hospital/compliance')} className="mg-btn-secondary">
            Compliance Center
          </button>
          <button onClick={() => navigate('/hospital/responses')} className="mg-btn-primary">
            Respond to Payer Inquiries <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 5 Hospital KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="MRF Data Quality" value="86%" subtitle="CMS v3.0.0 schema" icon={ShieldCheck} accent="emerald" />
        <KpiCard title="Pricing Consistency" value="91.4%" subtitle="1 severity inversion" icon={Activity} accent="teal" />
        <KpiCard title="Open Compliance Issues" value={alerts.filter((a) => a.status !== 'Resolved').length} subtitle="Missing gross & dupes" icon={AlertTriangle} accent="amber" />
        <KpiCard title="Pending Responses" value={pendingResp} subtitle="Payer inquiries open" icon={MessageSquareMore} accent="red" />
        <KpiCard title="Historical Price Changes" value="+14.2%" subtitle="YoY commercial avg" icon={TrendingUp} accent="teal" />
      </div>

      {/* Charts: Hospital Pricing Trends + Peer Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="mg-card p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Hospital Pricing Trends (2026)</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
            Published commercial median rates across key inpatient MS-DRGs
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={HOSP_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis dataKey="quarter" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip formatter={(v) => fmtUSD(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="drg470" name="DRG 470 (Joint)" stroke="#14B8A6" strokeWidth={2.5} />
                <Line type="monotone" dataKey="drg871" name="DRG 871 (Sepsis)" stroke="#10B981" strokeWidth={2.5} />
                <Line type="monotone" dataKey="drg291" name="DRG 291 (HF)" stroke="#EF4444" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mg-card p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Peer Comparison (DRG 470)</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
            Your facility vs. regional OH/PA acute-care peers
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={HOSPITAL_BENCHMARKS.slice(0, 5)} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis type="number" tickFormatter={(v) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis type="category" dataKey="hospital" width={130} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip formatter={(v) => fmtUSD(v)} />
                <Bar dataKey="drg470" name="DRG 470 Median" fill="#10B981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom: Compliance Alerts + Recent MRF Updates + Open Cases */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="mg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Compliance Alerts</h3>
            <button onClick={() => navigate('/hospital/compliance')} className="text-xs font-semibold text-[#14B8A6] hover:underline">
              Manage →
            </button>
          </div>
          {alerts.slice(0, 3).map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">{a.category}</span>
                <RiskBadge level={a.severity} />
              </div>
              <p className="mt-1 text-slate-500 dark:text-[#94A3B8]">{a.title}</p>
            </div>
          ))}
        </div>

        <div className="mg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent MRF Updates</h3>
            <button onClick={() => navigate('/hospital/mrf-management')} className="text-xs font-semibold text-[#14B8A6] hover:underline">
              Upload →
            </button>
          </div>
          {uploads.slice(0, 3).map((u) => (
            <div key={u.id} className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
              <FileCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-slate-900 dark:text-white">{u.fileName}</div>
                <div className="mt-0.5 flex items-center justify-between text-slate-500">
                  <span>{u.format}</span>
                  <StatusBadge status={u.status} />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Open Payer Cases</h3>
            <button onClick={() => navigate('/hospital/responses')} className="text-xs font-semibold text-[#14B8A6] hover:underline">
              Respond →
            </button>
          </div>
          {myCases.map((c) => (
            <div key={c.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#14B8A6]">{c.id}</span>
                <StatusBadge status={c.status} />
              </div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-white">{c.issueCategory}</div>
              <p className="mt-0.5 line-clamp-2 text-slate-500 dark:text-[#94A3B8]">{c.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
