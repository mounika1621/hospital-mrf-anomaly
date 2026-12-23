import React, { useMemo, useState } from 'react'
import { Calculator, AlertCircle, DollarSign, TrendingUp } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { fmtUSD, fmtNum } from '../../components/shared/UIPrimitives.jsx'

export default function FinancialImpactSimulatorPage() {
  const [priceDiff, setPriceDiff] = useState(14800)
  const [claimVolume, setClaimVolume] = useState(180)
  const [periodMonths, setPeriodMonths] = useState(12)

  const annualFactor = periodMonths / 12
  const simulatedExposure = Math.round(priceDiff * claimVolume * annualFactor)

  const scenarios = useMemo(() => {
    return [
      { name: 'Conservative (50% vol)', exposure: Math.round(simulatedExposure * 0.5), notes: 'Half of claims paid at anomalous tier' },
      { name: 'Baseline (Selected)', exposure: simulatedExposure, notes: `${fmtNum(claimVolume)} claims × ${fmtUSD(priceDiff)} delta` },
      { name: 'High Growth (+25% vol)', exposure: Math.round(simulatedExposure * 1.25), notes: 'Projected utilization increase' },
      { name: 'With Peer Cap (75% saved)', exposure: Math.round(simulatedExposure * 0.25), notes: 'Residual variance after contract renegotiation' },
    ]
  }, [simulatedExposure, claimVolume, priceDiff])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
            Interactive Scenario Modeling
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Financial Impact Simulator</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Model potential payer exposure from observed MRF price variances across claim volumes and contract periods.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <AlertCircle className="h-3.5 w-3.5" /> Simulated Values Only — Planning Estimate
        </span>
      </div>

      {/* Controls + Main Result */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="mg-card space-y-5 p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <Calculator className="h-4.5 w-4.5 text-[#14B8A6]" /> Simulation Parameters
          </h2>

          <div>
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-600 dark:text-[#94A3B8]">Price Difference per Case (USD)</span>
              <span className="font-bold text-slate-900 dark:text-white">{fmtUSD(priceDiff)}</span>
            </div>
            <input
              type="range"
              min={1000}
              max={40000}
              step={200}
              value={priceDiff}
              onChange={(e) => setPriceDiff(Number(e.target.value))}
              className="mt-2 w-full accent-[#14B8A6]"
            />
            <input
              type="number"
              value={priceDiff}
              onChange={(e) => setPriceDiff(Math.max(0, Number(e.target.value)))}
              className="mg-input mt-2 w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-600 dark:text-[#94A3B8]">Estimated Claim Volume (Annualized)</span>
              <span className="font-bold text-slate-900 dark:text-white">{fmtNum(claimVolume)} claims</span>
            </div>
            <input
              type="range"
              min={10}
              max={1000}
              step={10}
              value={claimVolume}
              onChange={(e) => setClaimVolume(Number(e.target.value))}
              className="mt-2 w-full accent-[#14B8A6]"
            />
            <input
              type="number"
              value={claimVolume}
              onChange={(e) => setClaimVolume(Math.max(1, Number(e.target.value)))}
              className="mg-input mt-2 w-full"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Time Period
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[3, 6, 12, 24].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPeriodMonths(m)}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    periodMonths === m
                      ? 'bg-[#14B8A6] text-slate-950'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {m} mo
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Simulated Output + Chart */}
        <div className="space-y-5 lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="mg-card border-l-4 border-l-[#14B8A6] p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>Simulated Financial Exposure</span>
                <DollarSign className="h-4 w-4 text-[#14B8A6]" />
              </div>
              <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                {fmtUSD(simulatedExposure)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                Simulated over {periodMonths} months (not audited claim dollars)
              </div>
            </div>

            <div className="mg-card border-l-4 border-l-[#10B981] p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>Potential Peer-Alignment Savings</span>
                <TrendingUp className="h-4 w-4 text-[#10B981]" />
              </div>
              <div className="mt-2 text-3xl font-extrabold text-[#10B981]">
                {fmtUSD(Math.round(simulatedExposure * 0.75))}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                Simulated 75% gap-closure scenario
              </div>
            </div>
          </div>

          <div className="mg-card p-5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Scenario Comparison (Simulated)</h3>
            <div className="mt-3 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scenarios} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000000 * 10) / 10}M`} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip formatter={(v) => [fmtUSD(v), 'Simulated Exposure']} />
                  <Bar dataKey="exposure" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Scenario Summary Table */}
      <div className="mg-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Scenario Summary (Simulated)</h3>
        </div>
        <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
          {scenarios.map((s) => (
            <div key={s.name} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                <div className="text-slate-500 dark:text-[#94A3B8]">{s.notes}</div>
              </div>
              <div className="text-base font-bold text-[#14B8A6]">{fmtUSD(s.exposure)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
