import React from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

export function fmtUSD(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(val))
}

export function fmtNum(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  return new Intl.NumberFormat('en-US').format(Number(val))
}

export function RiskBadge({ level }) {
  const map = {
    Critical: 'bg-red-500/10 text-red-600 border-red-500/25 dark:text-red-400',
    High: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400',
    Medium: 'bg-teal-500/10 text-teal-700 border-teal-500/25 dark:text-teal-300',
    Low: 'bg-slate-500/10 text-slate-600 border-slate-500/25 dark:text-slate-300',
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${map[level] || map.Low}`}>
      {level}
    </span>
  )
}

export function StatusBadge({ status }) {
  const map = {
    Success: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
    Validated: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
    Approved: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
    Resolved: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
    Verified: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
    Active: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
    Warning: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400',
    Pending: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400',
    'Awaiting Hospital Response': 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400',
    'Action Required': 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400',
    'Under Review': 'bg-teal-500/10 text-teal-700 border-teal-500/25 dark:text-teal-300',
    'Explanation Drafted': 'bg-teal-500/10 text-teal-700 border-teal-500/25 dark:text-teal-300',
    Submitted: 'bg-sky-500/10 text-sky-700 border-sky-500/25 dark:text-sky-300',
    New: 'bg-sky-500/10 text-sky-700 border-sky-500/25 dark:text-sky-300',
    Failed: 'bg-red-500/10 text-red-600 border-red-500/25 dark:text-red-400',
    Escalated: 'bg-red-500/10 text-red-600 border-red-500/25 dark:text-red-400',
    'Review Needed': 'bg-red-500/10 text-red-600 border-red-500/25 dark:text-red-400',
    Closed: 'bg-slate-500/10 text-slate-600 border-slate-500/25 dark:text-slate-400',
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${map[status] || map.Closed}`}>
      {status}
    </span>
  )
}

export function KpiCard({ title, value, subtitle, icon: Icon, trend, accent = 'teal' }) {
  const accentMap = {
    teal: 'bg-teal-500/10 text-[#14B8A6]',
    emerald: 'bg-emerald-500/10 text-[#10B981]',
    amber: 'bg-amber-500/10 text-[#F59E0B]',
    red: 'bg-red-500/10 text-[#EF4444]',
    slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  }
  return (
    <div className="mg-card p-5 hover:border-teal-500/40 transition-all">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#94A3B8]">
          {title}
        </span>
        {Icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentMap[accent]}`}>
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
      <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{value}</div>
      {(subtitle || trend) && (
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
          <span>{subtitle}</span>
          {trend && <span className="font-semibold text-[#10B981]">{trend}</span>}
        </div>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="mg-card flex flex-col items-center justify-center p-10 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-[#94A3B8]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="mg-card animate-pulse p-5">
      <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="mt-3 h-7 w-20 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="mt-2 h-2.5 w-32 rounded bg-slate-200 dark:bg-slate-700" />
    </div>
  )
}

export function ToastStack({ toasts }) {
  if (!toasts?.length) return null
  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-900 shadow-xl dark:border-slate-700 dark:bg-[#111C2E] dark:text-white"
        >
          {t.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
          ) : t.tone === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-[#14B8A6]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
          )}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}

export function SlideOverDrawer({ open, title, subtitle, onClose, children, footer }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0B1220]/50 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111C2E]">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-[#0B1220]/60">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
