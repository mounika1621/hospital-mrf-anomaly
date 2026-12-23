import React, { useMemo, useState } from 'react'
import { generatePriceChangeDataset } from '../../services/priceChangeDemoService.js'
import PriceChangeHeader from './PriceChangeHeader.jsx'
import PriceChangeKPICards from './PriceChangeKPICards.jsx'
import PriceChangeFilters from './PriceChangeFilters.jsx'
import HospitalPriceTrendChart from './HospitalPriceTrendChart.jsx'
import PriceChangeDistribution from './PriceChangeDistribution.jsx'
import PriceChangeTable from './PriceChangeTable.jsx'
import UnusualChangesPanel from './UnusualChangesPanel.jsx'
import PriceChangeDetailDrawer from './PriceChangeDetailDrawer.jsx'
import PriceVersionHistory from './PriceVersionHistory.jsx'
import DataQualityPanel from './DataQualityPanel.jsx'

const DEFAULT_FILTERS = {
  search: '',
  state: 'ALL',
  drg: 'ALL',
  changeType: 'All Changes',
  dateFrom: '',
  pctRange: 'ALL',
}

function nowLabel() {
  return new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function PriceChangeMonitorPage() {
  const [dataset] = useState(() => generatePriceChangeDataset())
  const [lastUpdated, setLastUpdated] = useState(() => nowLabel())
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS)
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [reviewedIds, setReviewedIds] = useState(() => new Set())
  const [investigations, setInvestigations] = useState(() => new Set())
  const [toast, setToast] = useState('')

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const states = useMemo(
    () => Array.from(new Set(dataset.records.map((r) => r.state))).sort(),
    [dataset.records],
  )

  const filteredRecords = useMemo(() => {
    return dataset.records.filter((r) => {
      if (appliedFilters.search.trim()) {
        const q = appliedFilters.search.trim().toLowerCase()
        if (!r.hospitalName.toLowerCase().includes(q)) return false
      }
      if (appliedFilters.state !== 'ALL' && r.state !== appliedFilters.state) return false
      if (appliedFilters.drg !== 'ALL' && r.drgCode !== appliedFilters.drg) return false
      if (appliedFilters.changeType !== 'All Changes' && r.changeType !== appliedFilters.changeType) {
        return false
      }
      if (appliedFilters.dateFrom && r.effectiveDate < appliedFilters.dateFrom) return false
      if (appliedFilters.pctRange !== 'ALL') {
        if (r.percentChange === null) return false
        if (appliedFilters.pctRange === 'GT_25' && Math.abs(r.percentChange) < 25) return false
        if (appliedFilters.pctRange === 'GT_10' && r.percentChange < 10) return false
        if (appliedFilters.pctRange === '0_TO_10' && (r.percentChange < 0 || r.percentChange > 10)) return false
        if (appliedFilters.pctRange === 'NEGATIVE' && r.percentChange >= 0) return false
      }
      return true
    })
  }, [dataset.records, appliedFilters])

  const kpis = useMemo(() => {
    const hospitalsMonitored = new Set(filteredRecords.map((r) => r.hospitalName)).size
    const recordsCompared = filteredRecords.length
    const priceChanges = filteredRecords.filter((r) => r.changeType !== 'Unchanged').length
    const priceIncreases = filteredRecords.filter((r) => r.changeType === 'Price Increase').length
    const priceDecreases = filteredRecords.filter((r) => r.changeType === 'Price Decrease').length
    const unusualChanges = filteredRecords.filter((r) => r.isUnusual).length
    return {
      hospitalsMonitored,
      recordsCompared,
      priceChanges,
      priceIncreases,
      priceDecreases,
      unusualChanges,
    }
  }, [filteredRecords])

  const handleRefresh = () => {
    setLastUpdated(nowLabel())
    showToast('Price Change Monitor refreshed (synthetic demo dataset).')
  }

  const handleApplyFilters = () => {
    setAppliedFilters(draftFilters)
    showToast('Filters applied.')
  }

  const handleResetFilters = () => {
    setDraftFilters(DEFAULT_FILTERS)
    setAppliedFilters(DEFAULT_FILTERS)
    showToast('Filters reset.')
  }

  const handleMarkReviewed = (id) => {
    setReviewedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    showToast(`Updated review status for ${id}.`)
  }

  const handleCreateInvestigation = (rec) => {
    setInvestigations((prev) => {
      const next = new Set(prev)
      next.add(rec.id)
      return next
    })
    showToast(`Investigation ticket created for ${rec.hospitalName} (DRG ${rec.drgCode}).`)
  }

  const handleExportCSV = () => {
    const headers = [
      'Hospital',
      'State',
      'DRG',
      'DRG Description',
      'Previous Price',
      'Current Price',
      'Difference',
      'Percentage Change',
      'Effective Date',
      'Change Classification',
      'Dataset Label',
    ]
    const lines = [headers.join(',')]
    filteredRecords.forEach((r) => {
      const row = [
        `"${r.hospitalName}"`,
        r.state,
        r.drgCode,
        `"${r.drgDescription}"`,
        r.previousPrice ?? '',
        r.currentPrice ?? '',
        r.difference ?? '',
        r.percentChange ?? '',
        r.effectiveDate,
        `"${r.isUnusual ? 'Unusual Change' : r.changeType}"`,
        'SYNTHETIC_DEMO_DATA',
      ]
      lines.push(row.join(','))
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'payguard_price_change_report_synthetic_demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${filteredRecords.length} filtered records to CSV.`)
  }

  const handleExportPDF = () => {
    window.print()
  }

  return (
    <div className="space-y-6 bg-[#F5F7FB]">
      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#101828] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* 1. Page Header */}
      <PriceChangeHeader
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        onExportCSV={handleExportCSV}
        onExportPDF={handleExportPDF}
      />

      {/* Active Investigations Counter Banner (when created) */}
      {investigations.size > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-[#2563EB]">
          {investigations.size} investigation{investigations.size > 1 ? 's' : ''} queued in this session:{' '}
          <span className="font-mono">{Array.from(investigations).join(', ')}</span>
        </div>
      )}

      {/* 2. Six KPI Cards */}
      <PriceChangeKPICards kpis={kpis} />

      {/* 3. Filter Panel */}
      <PriceChangeFilters
        draft={draftFilters}
        onChange={setDraftFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        states={states}
      />

      {/* 4. Main Hospital Price Trend Chart */}
      <HospitalPriceTrendChart records={filteredRecords} />

      {/* 5. Price Change Distribution (Donut + Bar) */}
      <PriceChangeDistribution records={filteredRecords} />

      {/* 6. Recent Hospital Price Changes Table */}
      <PriceChangeTable
        records={filteredRecords}
        reviewedIds={reviewedIds}
        onSelectRow={setSelectedRecord}
      />

      {/* 7. Changes Requiring Attention (Unusual Price Changes) */}
      <UnusualChangesPanel
        records={filteredRecords}
        reviewedIds={reviewedIds}
        onReview={setSelectedRecord}
      />

      {/* 8. Historical Price Versions */}
      <PriceVersionHistory versionHistory={dataset.versionHistory} />

      {/* 9. Data Quality Indicators */}
      <DataQualityPanel indicators={dataset.dataQualityIndicators} />

      {/* Slide-over Detail Drawer */}
      <PriceChangeDetailDrawer
        record={selectedRecord}
        isReviewed={selectedRecord ? reviewedIds.has(selectedRecord.id) : false}
        hasInvestigation={selectedRecord ? investigations.has(selectedRecord.id) : false}
        onClose={() => setSelectedRecord(null)}
        onMarkReviewed={handleMarkReviewed}
        onCreateInvestigation={handleCreateInvestigation}
      />
    </div>
  )
}
