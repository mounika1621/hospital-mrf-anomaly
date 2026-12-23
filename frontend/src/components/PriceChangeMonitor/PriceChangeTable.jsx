import React, { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ArrowUpDown, CheckCircle2, Search } from 'lucide-react'
import { fmtUSD } from '../../utils.js'

const typeBadge = (r) => {
  if (r.isUnusual) return 'bg-amber-50 text-amber-800 border border-amber-200'
  if (r.changeType === 'Price Decrease') return 'bg-emerald-50 text-[#16A34A] border border-emerald-200'
  if (r.changeType === 'Price Increase') return 'bg-red-50 text-[#DC2626] border border-red-200'
  if (r.changeType === 'New Record') return 'bg-blue-50 text-[#2563EB] border border-blue-200'
  if (r.changeType === 'Removed Record') return 'bg-slate-100 text-slate-600 border border-slate-200'
  if (r.changeType === 'Non-Comparable' || r.changeType === 'Invalid Baseline') {
    return 'bg-amber-50 text-amber-700 border border-amber-200'
  }
  return 'bg-slate-50 text-[#667085] border border-[#EAECF0]'
}

export default function PriceChangeTable({ records, reviewedIds, onSelectRow }) {
  const [tableSearch, setTableSearch] = useState('')
  const [sortKey, setSortKey] = useState('effectiveDate')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  const filtered = useMemo(() => {
    const q = tableSearch.trim().toLowerCase()
    if (!q) return records
    return records.filter(
      (r) =>
        r.hospitalName.toLowerCase().includes(q) ||
        r.drgCode.includes(q) ||
        r.drgDescription.toLowerCase().includes(q) ||
        r.changeType.toLowerCase().includes(q) ||
        r.state.toLowerCase().includes(q),
    )
  }, [records, tableSearch])

  const sorted = useMemo(() => {
    const copy = [...filtered]
    copy.sort((a, b) => {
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
    return copy
  }, [filtered, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage))
  const safePage = Math.min(page, totalPages)
  const pageRows = sorted.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage)

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir('desc')
    }
    setPage(1)
  }

  const cols = [
    ['hospitalName', 'Hospital Name'],
    ['state', 'State'],
    ['drgCode', 'DRG Code'],
    ['drgDescription', 'DRG Description'],
    ['previousPrice', 'Previous Price'],
    ['currentPrice', 'Current Price'],
    ['difference', 'Difference'],
    ['percentChange', '% Change'],
    ['effectiveDate', 'Effective Date'],
    ['changeType', 'Change Type'],
  ]

  return (
    <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECF0] px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#101828]">Recent Hospital Price Changes</h2>
          <p className="text-xs text-[#667085]">
            Synthetic demo records ({sorted.length} matching). Click any row to open the detail drawer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#98A2B3]" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search table…"
              className="w-48 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <select
            value={rowsPerPage}
            onChange={(e) => {
              setRowsPerPage(Number(e.target.value))
              setPage(1)
            }}
            className="rounded-lg border border-[#EAECF0] bg-white px-2.5 py-1.5 text-xs text-[#101828]"
          >
            {[10, 20, 30].map((n) => (
              <option key={n} value={n}>{n} / page</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#EAECF0] text-xs">
          <thead className="bg-[#F9FAFB] text-left font-semibold uppercase tracking-wide text-[#667085]">
            <tr>
              {cols.map(([key, label]) => (
                <th
                  key={key}
                  onClick={() => toggleSort(key)}
                  className="cursor-pointer select-none whitespace-nowrap px-3.5 py-3 hover:text-[#101828]"
                >
                  <span className="inline-flex items-center gap-1">
                    {label}
                    <ArrowUpDown className="h-3 w-3 text-[#98A2B3]" />
                  </span>
                </th>
              ))}
              <th className="px-3.5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAECF0] bg-white">
            {pageRows.map((r) => {
              const isReviewed = reviewedIds.has(r.id)
              return (
                <tr
                  key={r.id}
                  onClick={() => onSelectRow(r)}
                  className="cursor-pointer transition hover:bg-[#F5F7FB]"
                >
                  <td className="whitespace-nowrap px-3.5 py-3 font-semibold text-[#101828]">
                    <div className="flex items-center gap-1.5">
                      {r.hospitalName}
                      {isReviewed && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" title="Marked as reviewed" />
                      )}
                    </div>
                  </td>
                  <td className="px-3.5 py-3 text-[#667085]">{r.state}</td>
                  <td className="px-3.5 py-3 font-mono font-semibold text-[#2563EB]">{r.drgCode}</td>
                  <td className="px-3.5 py-3 text-[#667085]">{r.drgDescription}</td>
                  <td className="whitespace-nowrap px-3.5 py-3 font-medium text-[#101828]">
                    {r.previousPrice === null ? '—' : fmtUSD(r.previousPrice)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 font-medium text-[#101828]">
                    {r.currentPrice === null ? '—' : fmtUSD(r.currentPrice)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 font-medium text-[#101828]">
                    {r.difference === null
                      ? '—'
                      : `${r.difference > 0 ? '+' : ''}${fmtUSD(r.difference)}`}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    {r.percentChange === null ? (
                      <span className="text-[11px] text-amber-700" title={r.nonComparableReason || ''}>
                        N/A
                      </span>
                    ) : (
                      <span
                        className={`font-semibold ${
                          r.percentChange > 0
                            ? 'text-[#DC2626]'
                            : r.percentChange < 0
                            ? 'text-[#16A34A]'
                            : 'text-[#667085]'
                        }`}
                      >
                        {r.percentChange > 0 ? '+' : ''}{r.percentChange.toFixed(2)}%
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-[#667085]">{r.effectiveDate}</td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${typeBadge(r)}`}>
                      {r.isUnusual ? 'Unusual Change' : r.changeType}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectRow(r)
                      }}
                      className="rounded-md border border-[#EAECF0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50"
                    >
                      {isReviewed ? 'Reviewed' : 'Review'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] bg-[#F9FAFB] px-5 py-3 text-xs text-[#667085]">
        <div>
          Page <span className="font-semibold text-[#101828]">{safePage}</span> of{' '}
          <span className="font-semibold text-[#101828]">{totalPages}</span> ({sorted.length} total)
        </div>
        <div className="flex items-center gap-1.5">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAECF0] bg-white px-2.5 py-1 font-medium text-[#101828] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAECF0] bg-white px-2.5 py-1 font-medium text-[#101828] disabled:opacity-40"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
