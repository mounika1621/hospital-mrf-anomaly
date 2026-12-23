import React, { useState } from 'react'
import { RefreshCw, Download, FileSpreadsheet, FileText, ChevronRight } from 'lucide-react'

export default function PriceChangeHeader({ lastUpdated, onRefresh, onExportCSV, onExportPDF }) {
  const [exportOpen, setExportOpen] = useState(false)

  return (
    <div className="space-y-2">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs font-medium text-[#667085]" aria-label="Breadcrumb">
        <span>Dashboard</span>
        <ChevronRight className="h-3.5 w-3.5 text-[#98A2B3]" />
        <span className="text-[#101828]">Price Change Monitor</span>
      </nav>

      {/* Main header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#101828]">Price Change Monitor</h1>
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              Synthetic Demo Data
            </span>
          </div>
          <p className="mt-1 text-sm text-[#667085]">
            Track hospital pricing changes across MRF versions and identify unusual price movements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-lg border border-[#EAECF0] bg-white px-3 py-1.5 text-xs text-[#667085]">
            Last Updated: <span className="font-semibold text-[#101828]">{lastUpdated}</span>
          </div>

          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAECF0] bg-white px-3.5 py-2 text-sm font-medium text-[#101828] shadow-sm transition hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4 text-[#667085]" />
            Refresh
          </button>

          <div className="relative">
            <button
              onClick={() => setExportOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              Export Report
            </button>
            {exportOpen && (
              <div
                className="absolute right-0 z-30 mt-1.5 w-48 overflow-hidden rounded-xl border border-[#EAECF0] bg-white py-1 shadow-lg"
                onMouseLeave={() => setExportOpen(false)}
              >
                <button
                  onClick={() => {
                    onExportCSV()
                    setExportOpen(false)
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-[#101828] hover:bg-[#F5F7FB]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
                  Export as CSV
                </button>
                <button
                  onClick={() => {
                    onExportPDF()
                    setExportOpen(false)
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-[#101828] hover:bg-[#F5F7FB]"
                >
                  <FileText className="h-4 w-4 text-[#DC2626]" />
                  Export / Print PDF
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
