import React, { useState } from 'react'
import { History, GitCompareArrows } from 'lucide-react'
import { fmtUSD } from '../../utils.js'

export default function PriceVersionHistory({ versionHistory }) {
  const [selected, setSelected] = useState([0, 3]) // default compare Q1 vs Q4 Demo Medical Center

  const toggleSelect = (idx) => {
    setSelected((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx)
      if (prev.length >= 2) return [prev[1], idx]
      return [...prev, idx]
    })
  }

  const vA = selected.length === 2 ? versionHistory[selected[0]] : null
  const vB = selected.length === 2 ? versionHistory[selected[1]] : null
  const diff = vA && vB ? vB.price - vA.price : null
  const pct = vA && vB && vA.price > 0 ? (diff / vA.price) * 100 : null

  return (
    <div className="space-y-4 rounded-xl border border-[#EAECF0] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#101828]">
            <History className="h-4.5 w-4.5 text-[#2563EB]" />
            Historical Price Versions
          </h2>
          <p className="text-xs text-[#667085]">
            Select any two versions below to compare side-by-side. (Synthetic demo version history.)
          </p>
        </div>
        <span className="text-xs font-medium text-[#667085]">
          {selected.length}/2 selected
        </span>
      </div>

      {/* Side-by-side comparison box */}
      {vA && vB && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
            <GitCompareArrows className="h-4 w-4" /> Side-by-Side Version Comparison
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-[#EAECF0] bg-white p-3 text-xs">
              <div className="font-mono text-[11px] text-[#667085]">{vA.versionId}</div>
              <div className="mt-0.5 font-semibold text-[#101828]">{vA.hospital} · DRG {vA.drg}</div>
              <div className="mt-1 text-lg font-bold text-[#101828]">{fmtUSD(vA.price)}</div>
              <div className="text-[11px] text-[#667085]">Effective {vA.effDate}</div>
            </div>

            <div className="rounded-lg border border-[#EAECF0] bg-white p-3 text-xs">
              <div className="font-mono text-[11px] text-[#667085]">{vB.versionId}</div>
              <div className="mt-0.5 font-semibold text-[#101828]">{vB.hospital} · DRG {vB.drg}</div>
              <div className="mt-1 text-lg font-bold text-[#101828]">{fmtUSD(vB.price)}</div>
              <div className="text-[11px] text-[#667085]">Effective {vB.effDate}</div>
            </div>

            <div className="flex flex-col justify-center rounded-lg border border-[#EAECF0] bg-white p-3 text-xs">
              <div className="text-[#667085]">Delta (B − A)</div>
              <div className={`mt-1 text-lg font-bold ${diff > 0 ? 'text-[#DC2626]' : diff < 0 ? 'text-[#16A34A]' : 'text-[#101828]'}`}>
                {diff > 0 ? '+' : ''}{fmtUSD(diff)}
              </div>
              <div className="text-[11px] font-semibold text-[#667085]">
                {pct !== null ? `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%` : 'N/A'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Version Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#EAECF0] text-xs">
          <thead className="bg-[#F9FAFB] text-left font-semibold uppercase tracking-wide text-[#667085]">
            <tr>
              <th className="px-3 py-2.5">Compare</th>
              <th className="px-3 py-2.5">Version ID</th>
              <th className="px-3 py-2.5">Hospital</th>
              <th className="px-3 py-2.5">DRG</th>
              <th className="px-3 py-2.5">Price</th>
              <th className="px-3 py-2.5">MRF Pub Date</th>
              <th className="px-3 py-2.5">Effective Date</th>
              <th className="px-3 py-2.5">File Name</th>
              <th className="px-3 py-2.5">Change from Prev</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAECF0]">
            {versionHistory.map((v, idx) => {
              const checked = selected.includes(idx)
              return (
                <tr
                  key={`${v.versionId}-${v.hospital}-${v.drg}`}
                  onClick={() => toggleSelect(idx)}
                  className={`cursor-pointer transition ${checked ? 'bg-blue-50/60' : 'hover:bg-[#F5F7FB]'}`}
                >
                  <td className="px-3 py-2.5">
                    <input type="checkbox" checked={checked} readOnly className="h-3.5 w-3.5 accent-[#2563EB]" />
                  </td>
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#2563EB]">{v.versionId}</td>
                  <td className="px-3 py-2.5 font-medium text-[#101828]">{v.hospital}</td>
                  <td className="px-3 py-2.5 font-mono text-[#101828]">{v.drg}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#101828]">{fmtUSD(v.price)}</td>
                  <td className="px-3 py-2.5 text-[#667085]">{v.pubDate}</td>
                  <td className="px-3 py-2.5 text-[#667085]">{v.effDate}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#667085]">{v.fileName}</td>
                  <td className="px-3 py-2.5 font-medium text-[#101828]">{v.changeFromPrev}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
