import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HeartPulse, Search, MapPin, Star, Info, Shield, Sun, Moon, ArrowRight } from 'lucide-react'
import { PATIENT_PROCEDURES } from '../../data/mediguardData.js'
import { useApp } from '../../context/AppContext.jsx'
import { fmtUSD } from '../../components/shared/UIPrimitives.jsx'

export default function PatientPortalPage() {
  const { darkMode, setDarkMode } = useApp()
  const [selectedCode, setSelectedCode] = useState(PATIENT_PROCEDURES[0].code)
  const [procedureQuery, setProcedureQuery] = useState('')
  const [locationQuery, setLocationQuery] = useState('')

  const matchingProcedures = useMemo(() => {
    const q = procedureQuery.trim().toLowerCase()
    if (!q) return PATIENT_PROCEDURES
    return PATIENT_PROCEDURES.filter(
      (p) =>
        p.friendlyName.toLowerCase().includes(q) ||
        p.clinicalName.toLowerCase().includes(q) ||
        p.code.includes(q),
    )
  }, [procedureQuery])

  const activeProc =
    PATIENT_PROCEDURES.find((p) => p.code === selectedCode) || matchingProcedures[0] || PATIENT_PROCEDURES[0]

  const offers = useMemo(() => {
    const lq = locationQuery.trim().toLowerCase()
    return activeProc.offers
      .filter((o) => !lq || o.hospital.toLowerCase().includes(lq) || o.city.toLowerCase().includes(lq))
      .sort((a, b) => a.cashPrice - b.cashPrice)
  }, [activeProc, locationQuery])

  const lowest = offers[0]?.cashPrice || 0
  const highest = offers[offers.length - 1]?.cashPrice || 0

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1220] dark:text-slate-100">
      {/* Patient-friendly Header (completely isolated from payer/hospital investigation tools) */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C2E]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#10B981] text-slate-950">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">MediGuard Patient Guide</div>
              <div className="text-[11px] text-[#14B8A6]">Public Hospital Price Transparency</div>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/login" className="mg-btn-secondary text-xs">
              <Shield className="h-3.5 w-3.5" /> Organization Login
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Friendly Intro */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0B1220] to-[#162742] p-7 text-white shadow-lg">
          <h1 className="text-2xl font-bold sm:text-3xl">Compare Hospital Procedure Prices Clearly</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Search common hospital stays, compare published cash and estimated insured price ranges across nearby hospitals,
            and plan ahead with plain-language cost guides.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={procedureQuery}
                onChange={(e) => setProcedureQuery(e.target.value)}
                placeholder="Search procedure (e.g. knee replacement, heart, stroke)…"
                className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none"
              />
            </div>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="Filter by hospital or city (e.g. Columbus, Hershey)…"
                className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Procedure Selector Pills */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {matchingProcedures.map((p) => {
            const active = p.code === activeProc.code
            return (
              <button
                key={p.code}
                onClick={() => setSelectedCode(p.code)}
                className={`mg-card p-4 text-left transition ${
                  active ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/25' : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold text-[#14B8A6]">Care Package</div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{p.friendlyName}</div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">{p.offers.length} hospitals available</div>
              </button>
            )
          })}
        </div>

        {/* Summary Banner */}
        <div className="mg-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeProc.friendlyName}</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">{activeProc.description}</p>
          </div>
          {offers.length >= 2 && (
            <div className="rounded-xl bg-emerald-500/10 px-4 py-2.5 text-xs">
              <div className="text-slate-600 dark:text-slate-300">Published Cash Price Range</div>
              <div className="text-base font-bold text-[#10B981]">
                {fmtUSD(lowest)} – {fmtUSD(highest)}{' '}
                <span className="text-xs font-medium text-slate-500">
                  (up to {fmtUSD(highest - lowest)} difference)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Hospital Comparison Cards */}
        <div className="space-y-3">
          {offers.map((o, idx) => (
            <div key={o.hospital} className="mg-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{o.hospital}</h3>
                  {idx === 0 && (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
                      Lowest Published Cash Rate
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-[#94A3B8]">
                  <span>{o.city} ({o.distance})</span>
                  <span>· Typical stay: {o.avgStay}</span>
                  <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                    <Star className="h-3.5 w-3.5 fill-current" /> {o.qualityRating}.0 quality rating
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Cash / Uninsured Price</div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white">{fmtUSD(o.cashPrice)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Typical Insured Range</div>
                  <div className="text-sm font-bold text-[#14B8A6]">{o.insuredRange}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Plain-language Disclaimer */}
        <div className="mg-card flex items-start gap-3 border-l-4 border-l-[#14B8A6] p-4 text-xs text-slate-600 dark:text-[#94A3B8]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
          <div>
            <span className="font-semibold text-slate-900 dark:text-white">Important Cost Estimate Disclaimer: </span>
            Shown amounts are sample/published facility estimates for educational planning only. Your actual out-of-pocket cost
            depends on your specific insurance deductible, coinsurance, in-network status, and separate physician/anesthesia fees.
            Always request a Good Faith Estimate from the hospital before scheduled care.
          </div>
        </div>
      </main>
    </div>
  )
}
