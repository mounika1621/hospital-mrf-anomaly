/**
 * SYNTHETIC DEMO DATA SERVICE — Price Change Monitor (PAYGUARD AI)
 *
 * IMPORTANT: The live backend currently holds a single MRF snapshot per hospital.
 * Because historical multi-version MRF archives are not yet loaded, this module
 * supplies clearly labelled SYNTHETIC DEMO data structured identically to a
 * future `/api/price-changes` backend response so it can be swapped cleanly.
 *
 * No real hospital names, CCNs, or claim records are included here.
 */

export const DRG_OPTIONS = [
  { code: '871', short: 'Sepsis', description: 'DRG 871 – Sepsis' },
  { code: '470', short: 'Major Joint Replacement', description: 'DRG 470 – Major Joint Replacement' },
  { code: '291', short: 'Heart Failure', description: 'DRG 291 – Heart Failure' },
  { code: '064', short: 'Stroke', description: 'DRG 064 – Stroke' },
]

export const CHANGE_TYPES = [
  'All Changes',
  'Price Increase',
  'Price Decrease',
  'New Record',
  'Removed Record',
]

export const DEMO_HOSPITALS = [
  { name: 'Demo Medical Center', state: 'OH', type: 'Acute Care', teaching: 'Major Teaching' },
  { name: 'Demo City Hospital', state: 'OH', type: 'Acute Care', teaching: 'Community Teaching' },
  { name: 'Demo General Hospital', state: 'PA', type: 'Acute Care', teaching: 'Non-Teaching' },
  { name: 'Demo Regional Hospital', state: 'PA', type: 'Acute Care', teaching: 'Minor Teaching' },
  { name: 'Demo Valley Health', state: 'OH', type: 'Acute Care', teaching: 'Non-Teaching' },
  { name: 'Demo Metro University', state: 'PA', type: 'Acute Care', teaching: 'Major Teaching' },
]

const PAYERS = [
  'Demo Aetna PPO',
  'Demo BlueCross Core',
  'Demo Cigna Commercial',
  'Demo UnitedHealthcare Choice',
  'Demo Humana Medicare Adv',
]

const METHODS = ['case rate', 'case rate', 'case rate', 'per diem', 'fee schedule']

/**
 * Safely compute percent change.
 * Returns null if previousPrice is null/undefined/0 OR payment methods are not comparable.
 */
export function computePercentChange(prevPrice, currPrice, comparable = true) {
  if (!comparable) return { pct: null, diff: null, reason: 'Non-comparable payment methods' }
  if (prevPrice === null || prevPrice === undefined) return { pct: null, diff: null, reason: 'New record (no previous price)' }
  if (currPrice === null || currPrice === undefined) return { pct: null, diff: null, reason: 'Removed record (no current price)' }
  if (Number(prevPrice) === 0) return { pct: null, diff: Number(currPrice), reason: 'Previous price is $0 — % change undefined' }
  const diff = Number(currPrice) - Number(prevPrice)
  const pct = (diff / Number(prevPrice)) * 100
  return { pct: Number(pct.toFixed(2)), diff: Number(diff.toFixed(2)), reason: null }
}

/** Deterministic PRNG for reproducible synthetic demo records */
function seededRandom(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function generatePriceChangeDataset() {
  const rand = seededRandom(20261223)

  // Anchored illustrative headline rows from the specification
  const anchored = [
    {
      id: 'PC-1001',
      hospitalName: 'Demo Medical Center',
      state: 'OH',
      hospitalType: 'Acute Care',
      teachingStatus: 'Major Teaching',
      drgCode: '470',
      drgDescription: 'Major Joint Replacement',
      payer: 'Demo Aetna PPO',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'case rate',
      previousPrice: 22000,
      currentPrice: 39500,
      effectiveDate: '2026-10-01',
      prevVersionDate: '2026-04-01',
      currVersionDate: '2026-10-01',
      prevFile: 'demo_medical_center_2026_q2_mrf.json',
      currFile: 'demo_medical_center_2026_q4_mrf.json',
      sourceRef: 'json_item:470.sc:0.pi:1',
      isSyntheticDemo: true,
    },
    {
      id: 'PC-1002',
      hospitalName: 'Demo City Hospital',
      state: 'OH',
      hospitalType: 'Acute Care',
      teachingStatus: 'Community Teaching',
      drgCode: '871',
      drgDescription: 'Sepsis',
      payer: 'Demo BlueCross Core',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'case rate',
      previousPrice: 35000,
      currentPrice: 39000,
      effectiveDate: '2026-10-15',
      prevVersionDate: '2026-04-15',
      currVersionDate: '2026-10-15',
      prevFile: 'demo_city_hospital_2026_q2_mrf.csv',
      currFile: 'demo_city_hospital_2026_q4_mrf.csv',
      sourceRef: 'csv_row:1428',
      isSyntheticDemo: true,
    },
    {
      id: 'PC-1003',
      hospitalName: 'Demo General Hospital',
      state: 'PA',
      hospitalType: 'Acute Care',
      teachingStatus: 'Non-Teaching',
      drgCode: '291',
      drgDescription: 'Heart Failure',
      payer: 'Demo Cigna Commercial',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'case rate',
      previousPrice: 18000,
      currentPrice: 16500,
      effectiveDate: '2026-09-01',
      prevVersionDate: '2026-03-01',
      currVersionDate: '2026-09-01',
      prevFile: 'demo_general_hospital_2026_q1_mrf.csv',
      currFile: 'demo_general_hospital_2026_q3_mrf.csv',
      sourceRef: 'csv_row:892|payer:Demo Cigna',
      isSyntheticDemo: true,
    },
    {
      id: 'PC-1004',
      hospitalName: 'Demo Regional Hospital',
      state: 'PA',
      hospitalType: 'Acute Care',
      teachingStatus: 'Minor Teaching',
      drgCode: '064',
      drgDescription: 'Stroke',
      payer: 'Demo UnitedHealthcare Choice',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'case rate',
      previousPrice: 30000,
      currentPrice: 42000,
      effectiveDate: '2026-11-01',
      prevVersionDate: '2026-05-01',
      currVersionDate: '2026-11-01',
      prevFile: 'demo_regional_hospital_2026_q2_mrf.json',
      currFile: 'demo_regional_hospital_2026_q4_mrf.json',
      sourceRef: 'json_item:64.sc:0.pi:3',
      isSyntheticDemo: true,
    },
    {
      id: 'PC-1005',
      hospitalName: 'Demo Medical Center',
      state: 'OH',
      hospitalType: 'Acute Care',
      teachingStatus: 'Major Teaching',
      drgCode: '470',
      drgDescription: 'Major Joint Replacement',
      payer: 'Demo Humana Medicare Adv',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'case rate',
      previousPrice: 22000,
      currentPrice: 27500,
      effectiveDate: '2026-08-15',
      prevVersionDate: '2026-02-15',
      currVersionDate: '2026-08-15',
      prevFile: 'demo_medical_center_2026_q1_mrf.json',
      currFile: 'demo_medical_center_2026_q3_mrf.json',
      sourceRef: 'json_item:470.sc:0.pi:4',
      isSyntheticDemo: true,
    },
    // Edge case: non-comparable payment methods
    {
      id: 'PC-1006',
      hospitalName: 'Demo Valley Health',
      state: 'OH',
      hospitalType: 'Acute Care',
      teachingStatus: 'Non-Teaching',
      drgCode: '871',
      drgDescription: 'Sepsis',
      payer: 'Demo Cigna Commercial',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'per diem',
      previousPrice: 4800,
      currentPrice: 24200,
      effectiveDate: '2026-10-01',
      prevVersionDate: '2026-04-01',
      currVersionDate: '2026-10-01',
      prevFile: 'demo_valley_health_2026_q2_mrf.csv',
      currFile: 'demo_valley_health_2026_q4_mrf.csv',
      sourceRef: 'csv_row:2104',
      isSyntheticDemo: true,
    },
    // Edge case: previous price $0 (must NOT compute % change)
    {
      id: 'PC-1007',
      hospitalName: 'Demo Metro University',
      state: 'PA',
      hospitalType: 'Acute Care',
      teachingStatus: 'Major Teaching',
      drgCode: '291',
      drgDescription: 'Heart Failure',
      payer: 'Demo Aetna PPO',
      paymentMethod: 'case rate',
      prevPaymentMethod: 'case rate',
      previousPrice: 0,
      currentPrice: 19400,
      effectiveDate: '2026-11-10',
      prevVersionDate: '2026-05-10',
      currVersionDate: '2026-11-10',
      prevFile: 'demo_metro_univ_2026_q2_mrf.json',
      currFile: 'demo_metro_univ_2026_q4_mrf.json',
      sourceRef: 'json_item:291.sc:0.pi:0',
      isSyntheticDemo: true,
    },
  ]

  // Generate 53 more realistic synthetic records (total = 60 rows)
  const generated = []
  const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']
  const baseByDrg = { '871': 24000, '470': 23500, '291': 15500, '064': 25000 }

  for (let i = 0; i < 53; i++) {
    const h = DEMO_HOSPITALS[Math.floor(rand() * DEMO_HOSPITALS.length)]
    const drg = DRG_OPTIONS[Math.floor(rand() * DRG_OPTIONS.length)]
    const payer = PAYERS[Math.floor(rand() * PAYERS.length)]
    const method = METHODS[Math.floor(rand() * METHODS.length)]
    const month = months[Math.floor(rand() * months.length)]
    const day = String(1 + Math.floor(rand() * 27)).padStart(2, '0')
    const effDate = `${month}-${day}`
    const prevDate = `${month === '2026-06' ? '2025-12' : '2026-0' + (Math.max(1, Number(month.slice(5)) - 6))}-${day}`

    const base = baseByDrg[drg.code] * (0.78 + rand() * 0.52)
    const prevPrice = Math.round(base / 50) * 50

    const roll = rand()
    let pPrice = prevPrice
    let cPrice = prevPrice
    if (roll < 0.08) {
      // New record
      pPrice = null
      cPrice = prevPrice
    } else if (roll < 0.14) {
      // Removed record
      pPrice = prevPrice
      cPrice = null
    } else if (roll < 0.28) {
      // Unchanged
      cPrice = prevPrice
    } else if (roll < 0.56) {
      // Decrease (-2% to -28%)
      cPrice = Math.round((prevPrice * (0.72 + rand() * 0.26)) / 50) * 50
    } else if (roll < 0.88) {
      // Increase (+2% to +22%)
      cPrice = Math.round((prevPrice * (1.02 + rand() * 0.20)) / 50) * 50
    } else {
      // Unusual spike (+32% to +68%)
      cPrice = Math.round((prevPrice * (1.32 + rand() * 0.36)) / 50) * 50
    }

    const slug = h.name.toLowerCase().replace(/\s+/g, '_')
    generated.push({
      id: `PC-${1008 + i}`,
      hospitalName: h.name,
      state: h.state,
      hospitalType: h.type,
      teachingStatus: h.teaching,
      drgCode: drg.code,
      drgDescription: drg.short,
      payer,
      paymentMethod: method,
      prevPaymentMethod: method,
      previousPrice: pPrice,
      currentPrice: cPrice,
      effectiveDate: effDate,
      prevVersionDate: prevDate,
      currVersionDate: effDate,
      prevFile: `${slug}_prev_mrf.json`,
      currFile: `${slug}_curr_mrf.json`,
      sourceRef: `json_item:${Number(drg.code) * 3 + i}.sc:0.pi:${Math.floor(rand() * 5)}`,
      isSyntheticDemo: true,
    })
  }

  // Normalize computed fields
  const records = [...anchored, ...generated].map((r) => {
    const comparable = r.paymentMethod === r.prevPaymentMethod
    const { pct, diff, reason } = computePercentChange(r.previousPrice, r.currentPrice, comparable)

    let changeType = 'Unchanged'
    if (r.previousPrice === null) changeType = 'New Record'
    else if (r.currentPrice === null) changeType = 'Removed Record'
    else if (!comparable) changeType = 'Non-Comparable'
    else if (r.previousPrice === 0) changeType = 'Invalid Baseline'
    else if (diff > 0) changeType = 'Price Increase'
    else if (diff < 0) changeType = 'Price Decrease'

    const isUnusual = pct !== null && Math.abs(pct) >= 25
    const severity = pct !== null && Math.abs(pct) >= 40 ? 'High' : isUnusual ? 'Medium' : 'Low'

    let explanation = ''
    if (!comparable) {
      explanation = `Payment methodology changed from "${r.prevPaymentMethod}" to "${r.paymentMethod}". Percentage change is intentionally withheld because methods are not directly comparable.`
    } else if (r.previousPrice === 0) {
      explanation = `Previous MRF version reported $0.00. Percentage change is withheld to avoid division by zero; verify whether the prior filing used a placeholder.`
    } else if (changeType === 'New Record') {
      explanation = `New pricing record added in the latest MRF version at $${r.currentPrice.toLocaleString()}. No prior version exists for comparison.`
    } else if (changeType === 'Removed Record') {
      explanation = `Previously listed pricing record ($${r.previousPrice.toLocaleString()}) is absent from the latest MRF version. Verify whether the contract terminated or moved.`
    } else if (isUnusual) {
      explanation = `The current price has changed substantially (${pct > 0 ? '+' : ''}${pct}%) compared with the previous MRF version. This change requires review to determine whether it reflects a genuine pricing update, a change in payment arrangement, or a data-quality issue.`
    } else if (changeType === 'Unchanged') {
      explanation = `Reported rate remained unchanged across compared MRF versions.`
    } else {
      explanation = `Moderate ${changeType.toLowerCase()} of ${pct > 0 ? '+' : ''}${pct}% between MRF versions. Within typical contract renewal bounds.`
    }

    // Mini sparkline history (4 points ending in currentPrice)
    const anchor = r.previousPrice && r.previousPrice > 0 ? r.previousPrice : (r.currentPrice || 20000)
    const end = r.currentPrice !== null ? r.currentPrice : anchor
    const historySeries = [
      { date: 'Q1 2026', previous: Math.round(anchor * 0.96), current: Math.round(anchor * 0.98) },
      { date: 'Q2 2026', previous: anchor, current: Math.round((anchor + end) * 0.48) },
      { date: 'Q3 2026', previous: anchor, current: Math.round((anchor + end) * 0.56) },
      { date: 'Q4 2026', previous: anchor, current: end },
    ]

    return {
      ...r,
      comparable,
      difference: diff,
      percentChange: pct,
      nonComparableReason: reason,
      changeType,
      isUnusual,
      severity,
      explanation,
      historySeries,
    }
  })

  // Historical version timeline rows for section 10
  const versionHistory = [
    { versionId: 'v3.0-2026Q1', hospital: 'Demo Medical Center', drg: '470', price: 20500, pubDate: '2026-01-15', effDate: '2026-01-01', fileName: 'demo_medical_center_2026_q1_mrf.json', changeFromPrev: 'Baseline' },
    { versionId: 'v3.0-2026Q2', hospital: 'Demo Medical Center', drg: '470', price: 22000, pubDate: '2026-04-12', effDate: '2026-04-01', fileName: 'demo_medical_center_2026_q2_mrf.json', changeFromPrev: '+$1,500 (+7.3%)' },
    { versionId: 'v3.0-2026Q3', hospital: 'Demo Medical Center', drg: '470', price: 27500, pubDate: '2026-07-14', effDate: '2026-07-01', fileName: 'demo_medical_center_2026_q3_mrf.json', changeFromPrev: '+$5,500 (+25.0%)' },
    { versionId: 'v3.0-2026Q4', hospital: 'Demo Medical Center', drg: '470', price: 39500, pubDate: '2026-10-10', effDate: '2026-10-01', fileName: 'demo_medical_center_2026_q4_mrf.json', changeFromPrev: '+$12,000 (+43.6%)' },
    { versionId: 'v3.0-2026Q2', hospital: 'Demo Regional Hospital', drg: '064', price: 30000, pubDate: '2026-05-03', effDate: '2026-05-01', fileName: 'demo_regional_hospital_2026_q2_mrf.json', changeFromPrev: 'Baseline' },
    { versionId: 'v3.0-2026Q4', hospital: 'Demo Regional Hospital', drg: '064', price: 42000, pubDate: '2026-11-02', effDate: '2026-11-01', fileName: 'demo_regional_hospital_2026_q4_mrf.json', changeFromPrev: '+$12,000 (+40.0%)' },
    { versionId: 'v3.0-2026Q1', hospital: 'Demo General Hospital', drg: '291', price: 18000, pubDate: '2026-03-04', effDate: '2026-03-01', fileName: 'demo_general_hospital_2026_q1_mrf.csv', changeFromPrev: 'Baseline' },
    { versionId: 'v3.0-2026Q3', hospital: 'Demo General Hospital', drg: '291', price: 16500, pubDate: '2026-09-05', effDate: '2026-09-01', fileName: 'demo_general_hospital_2026_q3_mrf.csv', changeFromPrev: '-$1,500 (-8.3%)' },
  ]

  // Data quality indicator summary derived from actual synthetic records
  const dataQualityIndicators = [
    {
      label: 'Missing previous price records',
      count: records.filter((r) => r.previousPrice === null).length,
      status: 'info',
      note: 'New records with no prior MRF version baseline.',
    },
    {
      label: 'Missing current price records',
      count: records.filter((r) => r.currentPrice === null).length,
      status: 'warning',
      note: 'Removed records present in previous MRF only.',
    },
    {
      label: 'Duplicate pricing records',
      count: 0,
      status: 'ok',
      note: 'Deduplicated by hospital, DRG, payer, and effective date.',
    },
    {
      label: 'Invalid pricing values ($0 baseline)',
      count: records.filter((r) => r.previousPrice === 0 || r.currentPrice === 0).length,
      status: 'critical',
      note: 'Percentage change withheld when previous price is $0.',
    },
    {
      label: 'Inconsistent payment methods',
      count: records.filter((r) => !r.comparable).length,
      status: 'warning',
      note: 'Contract switched methodology (e.g., per diem → case rate).',
    },
    {
      label: 'Records not directly comparable',
      count: records.filter((r) => !r.comparable || r.previousPrice === 0 || r.previousPrice === null || r.currentPrice === null).length,
      status: 'warning',
      note: 'Excluded from automatic % change calculations.',
    },
  ]

  return { records, versionHistory, dataQualityIndicators }
}

/** Aggregate trend points for Daily / Weekly / Monthly chart modes */
export function buildTrendSeries(records, granularity = 'Monthly') {
  const buckets = new Map()
  records.forEach((r) => {
    if (r.previousPrice === null || r.currentPrice === null || r.previousPrice === 0 || !r.comparable) return
    const d = r.effectiveDate // YYYY-MM-DD
    let key = d.slice(0, 7) // Monthly YYYY-MM
    if (granularity === 'Daily') {
      key = d
    } else if (granularity === 'Weekly') {
      const dayNum = Number(d.slice(8, 10))
      const wk = Math.min(4, Math.ceil(dayNum / 7))
      key = `${d.slice(0, 7)} W${wk}`
    }
    if (!buckets.has(key)) buckets.set(key, { date: key, prevSum: 0, currSum: 0, count: 0 })
    const b = buckets.get(key)
    b.prevSum += r.previousPrice
    b.currSum += r.currentPrice
    b.count += 1
  })
  return Array.from(buckets.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((b) => ({
      date: b.date,
      previous: Math.round(b.prevSum / b.count),
      current: Math.round(b.currSum / b.count),
      records: b.count,
    }))
}
