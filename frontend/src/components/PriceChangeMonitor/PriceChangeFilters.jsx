import React from 'react'
import { Search, Filter, RotateCcw } from 'lucide-react'
import { DRG_OPTIONS, CHANGE_TYPES } from '../../services/priceChangeDemoService.js'

export default function PriceChangeFilters({ draft, onChange, onApply, onReset, states }) {
  const setField = (key, val) => onChange({ ...draft, [key]: val })

  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#667085]">
        <Filter className="h-3.5 w-3.5 text-[#2563EB]" />
        Filter & Search Pricing Records
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {/* Search Hospital */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#667085]">Search Hospital</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#98A2B3]" />
            <input
              type="text"
              value={draft.search}
              onChange={(e) => setField('search', e.target.value)}
              placeholder="e.g. Demo Medical…"
              className="w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] py-1.5 pl-8 pr-2.5 text-sm text-[#101828] outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
        </div>

        {/* State */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#667085]">State</label>
          <select
            value={draft.state}
            onChange={(e) => setField('state', e.target.value)}
            className="w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-2.5 py-1.5 text-sm text-[#101828] outline-none focus:border-[#2563EB] focus:bg-white"
          >
            <option value="ALL">All States</option>
            {states.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        {/* DRG */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#667085]">DRG Code</label>
          <select
            value={draft.drg}
            onChange={(e) => setField('drg', e.target.value)}
            className="w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-2.5 py-1.5 text-sm text-[#101828] outline-none focus:border-[#2563EB] focus:bg-white"
          >
            <option value="ALL">All DRGs</option>
            {DRG_OPTIONS.map((d) => (
              <option key={d.code} value={d.code}>{d.description}</option>
            ))}
          </select>
        </div>

        {/* Change Type */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#667085]">Change Type</label>
          <select
            value={draft.changeType}
            onChange={(e) => setField('changeType', e.target.value)}
            className="w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-2.5 py-1.5 text-sm text-[#101828] outline-none focus:border-[#2563EB] focus:bg-white"
          >
            {CHANGE_TYPES.map((ct) => (
              <option key={ct} value={ct}>{ct}</option>
            ))}
          </select>
        </div>

        {/* Date Range */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#667085]">Effective Date From</label>
          <input
            type="date"
            value={draft.dateFrom}
            onChange={(e) => setField('dateFrom', e.target.value)}
            className="w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-2.5 py-1.5 text-sm text-[#101828] outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>

        {/* Percentage Change Range */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#667085]">% Change Range</label>
          <select
            value={draft.pctRange}
            onChange={(e) => setField('pctRange', e.target.value)}
            className="w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-2.5 py-1.5 text-sm text-[#101828] outline-none focus:border-[#2563EB] focus:bg-white"
          >
            <option value="ALL">Any % Change</option>
            <option value="GT_25">Unusual (≥ 25% swing)</option>
            <option value="GT_10">Large (≥ +10%)</option>
            <option value="0_TO_10">Moderate (0% to +10%)</option>
            <option value="NEGATIVE">Decreases (&lt; 0%)</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#EAECF0] pt-3">
        <button
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAECF0] bg-white px-3 py-1.5 text-xs font-semibold text-[#667085] hover:bg-slate-50 hover:text-[#101828]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Filters
        </button>
        <button
          onClick={onApply}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Apply Filters
        </button>
      </div>
    </div>
  )
}
