export const fmtUSD = (val) => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(val))
}

export const fmtPct = (val) => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  const n = Number(val)
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}%`
}

export const fmtNum = (val) => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  return new Intl.NumberFormat('en-US').format(Number(val))
}

export const apiGet = async (path) => {
  const res = await fetch(path)
  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`API ${res.status}: ${txt}`)
  }
  return res.json()
}

export const severityBadgeClass = (sev) => {
  if (sev === 'High') return 'bg-red-50 text-red-700 border border-red-200'
  if (sev === 'Medium') return 'bg-amber-50 text-amber-700 border border-amber-200'
  return 'bg-sky-50 text-sky-700 border border-sky-200'
}
