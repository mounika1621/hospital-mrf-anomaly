import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Shield,
  ShieldCheck,
  Briefcase,
  FileSearch,
  Building2,
  Calculator,
  ArrowRight,
  Lock,
  Mail,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { ROLES } from '../data/mediguardData.js'

const ROLE_ICONS = {
  super_admin: ShieldCheck,
  insurance_manager: Briefcase,
  insurance_auditor: FileSearch,
  hospital_compliance: Building2,
  hospital_finance: Calculator,
}

export default function LoginPage() {
  const { loginWithRole, darkMode, setDarkMode, notify } = useApp()
  const navigate = useNavigate()

  const [selectedRoleId, setSelectedRoleId] = useState('insurance_manager')
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [email, setEmail] = useState('m.sterling@aetnaguard-demo.com')
  const [password, setPassword] = useState('••••••••••••')
  const [remember, setRemember] = useState(true)

  const handleSelectRole = (role) => {
    setSelectedRoleId(role.id)
    setEmail(role.email)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const role = loginWithRole(selectedRoleId, email)
    navigate(role.defaultRoute)
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1220] flex flex-col">
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#10B981] text-slate-950">
            <Shield className="h-5 w-5" />
          </div>
          <span className="text-base font-bold text-slate-900 dark:text-white">MediGuard AI</span>
        </Link>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 dark:border-slate-800 dark:bg-[#111C2E] dark:text-slate-300"
          >
            {darkMode ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link to="/patient" className="mg-btn-secondary text-xs">
            Patient Portal
          </Link>
        </div>
      </div>

      {/* Main Auth Grid */}
      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left: Role Selection Cards */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
              Role-Based Workspace Access
            </span>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              Select your organization role
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
              Choose a persona below to explore the tailored Insurance, Hospital, or Super Admin experience.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ROLES.map((role) => {
              const Icon = ROLE_ICONS[role.id] || Shield
              const active = selectedRoleId === role.id
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleSelectRole(role)}
                  className={`mg-card relative p-4 text-left transition-all ${
                    active
                      ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/25 bg-teal-500/5 dark:bg-[#14B8A6]/10'
                      : 'hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                        active
                          ? 'bg-[#14B8A6] text-slate-950'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    {active && <CheckCircle2 className="h-4.5 w-4.5 text-[#14B8A6]" />}
                  </div>
                  <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{role.title}</div>
                  <div className="text-[11px] font-medium text-[#14B8A6]">{role.badge}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-[#94A3B8]">
                    {role.description}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Right: Login / Register Form */}
        <div className="lg:col-span-5">
          <div className="mg-card p-6 sm:p-7 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {mode === 'login' ? 'Sign in to MediGuard AI' : 'Create Demo Account'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Demo authentication for selected role
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                className="text-xs font-semibold text-[#14B8A6] hover:underline"
              >
                {mode === 'login' ? 'Register' : 'Back to Login'}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mg-input w-full pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mg-input w-full pl-9"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-600 dark:text-[#94A3B8]">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#14B8A6]"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => notify('Password reset link simulated for demo account.', 'info')}
                  className="font-medium text-[#14B8A6] hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <button type="submit" className="mg-btn-primary w-full py-2.5">
                {mode === 'login' ? 'Sign In & Open Workspace' : 'Register & Enter Workspace'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8]">
              <span className="font-semibold text-slate-900 dark:text-white">Hackathon Quick Tip:</span>{' '}
              Once signed in, you can switch instantly between all 5 roles from the top-right header switcher.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
