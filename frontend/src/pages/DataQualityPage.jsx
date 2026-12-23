import React from 'react'
import { CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts'
import { fmtNum } from '../utils.js'

export default function DataQualityPage({ data }) {
  if (!data) return <div className="p-8 text-slate-500">Loading data quality & methodology…</div>

  const {
    dq_summary: dq,
    validation_injection: inj,
    sensitivity_analysis: sens,
    reasons_breakdown: reasons,
    basis_breakdown: basis,
    hospitals,
    scoring_config: cfg,
    limitations,
  } = data

  const statusBadge = (s) => {
    if (s === 'accepted') return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    if (s === 'corrected') return 'bg-amber-50 text-amber-700 border border-amber-200'
    return 'bg-red-50 text-red-700 border border-red-200'
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Data Quality & Methodology</h1>
        <p className="mt-1 text-sm text-slate-600">
          Full row reconciliation (never silently dropping rows), conversion assumptions, validation results, and known limitations.
        </p>
      </div>

      {/* Reconciliation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Input Candidate Rows</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{fmtNum(dq.total_input_rows)}</div>
          <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Reconciled: {dq.reconciled_ok ? 'YES (exact)' : 'NO'}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Accepted</div>
          <div className="mt-2 text-3xl font-bold text-emerald-700">{fmtNum(dq.accepted_rows)}</div>
          <div className="mt-1 text-xs text-slate-500">Valid MS-DRG rows retained</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-600">Corrected</div>
          <div className="mt-2 text-3xl font-bold text-amber-700">{fmtNum(dq.corrected_rows)}</div>
          <div className="mt-1 text-xs text-slate-500">Explicitly converted with audit trail</div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-red-600">Rejected (Logged)</div>
          <div className="mt-2 text-3xl font-bold text-red-700">{fmtNum(dq.rejected_rows)}</div>
          <div className="mt-1 text-xs text-slate-500">Placeholders, pct bugs, dupes, APR-DRG, non-comparable</div>
        </div>
      </div>

      {/* Validation & Sensitivity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900">Sensitivity Analysis (Threshold Sweep)</h2>
          <p className="mb-3 text-xs text-slate-500">
            Shows how flag counts shift when robust z-score, IQR, and Medicare ratio thresholds change
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sens}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="scenario" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="high_flags" name="High" stackId="a" fill="#dc2626" />
                <Bar dataKey="medium_flags" name="Medium" stackId="a" fill="#d97706" />
                <Bar dataKey="low_flags" name="Low" stackId="a" fill="#0284c7" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card space-y-4 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Anomaly Injection Validation (Synthetic Copy)</h2>
            <p className="text-xs text-slate-500">
              No ground-truth answer key exists for hospital MRFs. Synthetic anomalies were injected into a COPY only (production data untouched).
            </p>
          </div>
          <div className="flex items-center gap-4 rounded-lg bg-emerald-50 p-4">
            <div>
              <div className="text-xs font-semibold uppercase text-emerald-700">Recall on Injected Anomalies</div>
              <div className="text-3xl font-bold text-emerald-800">
                {inj.caught_total} / {inj.injected_total} ({((inj.recall || 0) * 100).toFixed(1)}%)
              </div>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            {Object.entries(inj.by_kind || {}).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2">
                <span className="font-mono text-slate-700">{k}</span>
                <span className="font-semibold text-slate-900">{v.caught} / {v.injected} caught</span>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Priority Score Weights (Total = 100)</div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {Object.entries(cfg?.weights || {}).map(([k, v]) => (
                <div key={k} className="flex justify-between rounded bg-slate-50 px-2.5 py-1">
                  <span className="text-slate-600">{k}</span>
                  <span className="font-semibold text-navy-800">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* DQ Reasons + Comparable Basis Tables (full-width stacked so no columns clip at laptop/desktop widths) */}
      <div className="grid grid-cols-1 gap-6">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-900">Data Quality Reason Breakdown</h3>
          </div>
          <div className="max-h-72 overflow-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="sticky top-0 bg-slate-50 text-left font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Reason</th>
                  <th className="px-4 py-2 text-right">Rows</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reasons.map((r, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadge(r.dq_status)}`}>
                        {r.dq_status}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-slate-700">{r.dq_reason}</td>
                    <td className="px-4 py-2 text-right font-semibold">{fmtNum(r.row_count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-900">Comparable Measure & Basis Breakdown</h3>
          </div>
          <div className="max-h-72 overflow-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="sticky top-0 bg-slate-50 text-left font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">Measure</th>
                  <th className="px-4 py-2">Basis</th>
                  <th className="px-4 py-2">Estimated?</th>
                  <th className="px-4 py-2 text-right">Rows</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {basis.map((b, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2 text-slate-700">{b.measure_type}</td>
                    <td className="px-4 py-2 font-mono text-slate-700">{b.basis}</td>
                    <td className="px-4 py-2">{b.is_estimated ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-2 text-right font-semibold">{fmtNum(b.row_count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Limitations */}
      <div className="card p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-navy-700" />
          <h2 className="text-base font-semibold text-slate-900">Assumptions & Limitations</h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-700">
          {(limitations || []).map((lim, i) => (
            <li key={i} className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{lim}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Hospital Cohort Technical Summary */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Anonymized Hospital Cohort Ingestion Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Hospital</th>
                <th className="px-4 py-2">State</th>
                <th className="px-4 py-2">Layout / Ver</th>
                <th className="px-4 py-2">File Date (FY)</th>
                <th className="px-4 py-2">Teaching / Size</th>
                <th className="px-4 py-2">Wage Index</th>
                <th className="px-4 py-2 text-right">Raw Rows</th>
                <th className="px-4 py-2 text-right">MS-DRG Rows</th>
                <th className="px-4 py-2">DRG Types Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(hospitals || []).map((h) => (
                <tr key={h.hospital_anon_id}>
                  <td className="px-4 py-2 font-semibold text-slate-900">{h.hospital_anon_id}</td>
                  <td className="px-4 py-2">{h.state}</td>
                  <td className="px-4 py-2 font-mono">{h.mrf_layout} v{h.mrf_version}</td>
                  <td className="px-4 py-2">{h.mrf_last_updated_on} (FY{h.fiscal_year})</td>
                  <td className="px-4 py-2 text-slate-600">{h.teaching_tier} · {h.size_tier}</td>
                  <td className="px-4 py-2 font-mono">{h.wage_index ? Number(h.wage_index).toFixed(4) : '—'}</td>
                  <td className="px-4 py-2 text-right">{fmtNum(h.total_input_rows)}</td>
                  <td className="px-4 py-2 text-right font-semibold">{fmtNum(h.emitted_ms_drg_rows)}</td>
                  <td className="px-4 py-2 text-slate-500">{h.drg_types_seen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
