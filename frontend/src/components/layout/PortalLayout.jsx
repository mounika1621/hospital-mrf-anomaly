import React, { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Shield,
  LayoutDashboard,
  UploadCloud,
  AlertTriangle,
  Briefcase,
  BarChart3,
  Calculator,
  FileText,
  Sparkles,
  Bell,
  Settings,
  Building2,
  ShieldAlert,
  MessageSquareMore,
  TrendingUp,
  Sun,
  Moon,
  Search,
  LogOut,
  Users,
  Menu,
  X,
  ArrowLeftRight,
} from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { ROLES } from '../../data/mediguardData.js'

const INSURANCE_NAV = [
  { to: '/insurance', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/insurance/mrf-data', label: 'MRF Data Management', icon: UploadCloud },
  { to: '/insurance/anomalies', label: 'Anomaly Detection', icon: AlertTriangle },
  { to: '/insurance/investigations', label: 'Investigation Center', icon: Briefcase },
  { to: '/insurance/benchmarking', label: 'Hospital Benchmarking', icon: BarChart3 },
  { to: '/insurance/simulator', label: 'Financial Impact', icon: Calculator },
  { to: '/insurance/reports', label: 'Reports', icon: FileText },
  { to: '/insurance/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/insurance/notifications', label: 'Notifications', icon: Bell },
  { to: '/insurance/settings', label: 'Settings', icon: Settings },
]

const HOSPITAL_NAV = [
  { to: '/hospital', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/hospital/mrf-management', label: 'MRF Management', icon: UploadCloud },
  { to: '/hospital/analytics', label: 'Pricing Analytics', icon: BarChart3 },
  { to: '/hospital/benchmarking', label: 'Peer Benchmarking', icon: Building2 },
  { to: '/hospital/compliance', label: 'Compliance Alerts', icon: ShieldAlert },
  { to: '/hospital/responses', label: 'Discrepancy Responses', icon: MessageSquareMore },
  { to: '/hospital/trends', label: 'Historical Trends', icon: TrendingUp },
  { to: '/hospital/reports', label: 'Reports', icon: FileText },
  { to: '/hospital/settings', label: 'Settings', icon: Settings },
]

const ADMIN_NAV = [
  { to: '/admin', label: 'Super Admin Panel', icon: Users, end: true },
  ...INSURANCE_NAV,
]

export default function PortalLayout({ portal = 'insurance', children }) {
  const {
    darkMode,
    setDarkMode,
    currentRole,
    switchRole,
    logout,
    notifications,
    markAllNotificationsRead,
    globalSearch,
    setGlobalSearch,
  } = useApp()

  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)

  const navItems =
    currentRole.id === 'super_admin' && portal === 'admin'
      ? ADMIN_NAV
      : portal === 'hospital'
      ? HOSPITAL_NAV
      : currentRole.id === 'super_admin'
      ? ADMIN_NAV
      : INSURANCE_NAV

  const unreadCount = notifications.filter((n) => n.unread).length
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const handleRoleSwitch = (roleId) => {
    const next = switchRole(roleId)
    setRoleMenuOpen(false)
    if (next) navigate(next.defaultRoute)
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1220] dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0B1220] text-slate-200 border-r border-slate-800/80 transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#10B981] text-slate-950 shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">MediGuard AI</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-[#14B8A6]">
                {portal === 'hospital' ? 'Hospital Portal' : currentRole.id === 'super_admin' ? 'Enterprise Admin' : 'Payment Integrity'}
              </div>
            </div>
          </button>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-[#14B8A6]/15 text-[#14B8A6] border border-[#14B8A6]/30'
                    : 'text-[#94A3B8] hover:bg-[#111C2E] hover:text-white border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Portal Shortcuts & Sign Out */}
        <div className="border-t border-slate-800 p-3 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => navigate('/patient')}
              className="rounded-lg border border-slate-800 bg-[#111C2E] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-[#14B8A6]/50 hover:text-white"
            >
              Patient Portal
            </button>
            <button
              onClick={() => navigate('/login')}
              className="rounded-lg border border-slate-800 bg-[#111C2E] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-[#14B8A6]/50 hover:text-white"
            >
              Switch Login
            </button>
          </div>
          <button
            onClick={() => {
              logout()
              navigate('/')
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-[#111C2E] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-[#111C2E]/90 lg:px-7">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Welcome back, {currentRole.userName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {todayLabel} · {currentRole.org}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Search */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search hospitals, DRGs, cases…"
                className="w-60 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#14B8A6] focus:bg-white dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100"
              />
            </div>

            {/* Dark/Light toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300 dark:hover:bg-slate-800"
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#EF4444] text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#111C2E]"
                  onMouseLeave={() => setNotifOpen(false)}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">Notifications</span>
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#14B8A6] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {notifications.map((n) => (
                      <div key={n.id} className={`p-3 text-xs ${n.unread ? 'bg-teal-500/5' : ''}`}>
                        <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                          <span>{n.title}</span>
                          <span className="text-[10px] font-normal text-slate-400">{n.time}</span>
                        </div>
                        <p className="mt-0.5 text-slate-500 dark:text-[#94A3B8]">{n.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Instant Role Switcher (for hackathon demo convenience) */}
            <div className="relative">
              <button
                onClick={() => setRoleMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1220] dark:hover:bg-slate-800"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#14B8A6] to-[#10B981] text-xs font-bold text-slate-950">
                  {currentRole.userName.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                </div>
                <div className="hidden sm:block">
                  <div className="text-xs font-semibold leading-tight text-slate-900 dark:text-white">
                    {currentRole.title}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">{currentRole.badge}</div>
                </div>
                <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {roleMenuOpen && (
                <div
                  className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#111C2E]"
                  onMouseLeave={() => setRoleMenuOpen(false)}
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Switch Role Workspace
                  </div>
                  {ROLES.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => handleRoleSwitch(r.id)}
                      className={`flex w-full items-start justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        currentRole.id === r.id
                          ? 'bg-[#14B8A6]/15 text-[#14B8A6]'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="font-semibold">{r.title}</div>
                        <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">{r.userName}</div>
                      </div>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {r.portal}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 lg:p-7">{children}</main>
      </div>
    </div>
  )
}
