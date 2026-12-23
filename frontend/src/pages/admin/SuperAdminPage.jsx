import React, { useState } from 'react'
import { Users, Building2, Shield, Activity, Lock, Plus } from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'
import { ADMIN_USERS, ADMIN_ORGS, ROLES } from '../../data/mediguardData.js'
import { KpiCard, StatusBadge } from '../../components/shared/UIPrimitives.jsx'

export default function SuperAdminPage() {
  const { activityLogs, notify } = useApp()
  const [users, setUsers] = useState(ADMIN_USERS)
  const [tab, setTab] = useState('users')
  const [mfaRequired, setMfaRequired] = useState(true)
  const [auditRetention, setAuditRetention] = useState('7 Years (HIPAA / CMS)')

  const handleInvite = () => {
    const newUser = {
      id: `USR-0${users.length + 1}`,
      name: 'New Demo Auditor',
      email: `auditor${users.length + 1}@mediguard-demo.ai`,
      role: 'Insurance Auditor',
      org: 'Apex Health Plans (Demo)',
      status: 'Invited',
      lastSeen: 'Pending activation',
    }
    setUsers([newUser, ...users])
    notify('Invited new demo user to workspace')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">
            Enterprise Governance & RBAC
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Super Admin Panel</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Manage platform users, payer & hospital tenants, role permissions, system health, and security policies.
          </p>
        </div>
        <button onClick={handleInvite} className="mg-btn-primary">
          <Plus className="h-4 w-4" /> Invite User
        </button>
      </div>

      {/* System KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Active Users" value={users.length} subtitle="Across 4 organizations" icon={Users} accent="teal" />
        <KpiCard title="Organizations" value={ADMIN_ORGS.length} subtitle="Payers & health systems" icon={Building2} accent="emerald" />
        <KpiCard title="API Uptime" value="99.98%" subtitle="All parsers healthy" icon={Activity} accent="emerald" />
        <KpiCard title="RBAC Policies" value={ROLES.length} subtitle="Strict tenant isolation" icon={Lock} accent="teal" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {[
          ['users', 'User Management'],
          ['orgs', 'Organizations'],
          ['roles', 'Role Permissions'],
          ['logs', 'Activity Logs'],
          ['security', 'Security Settings'],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === id
                ? 'bg-[#14B8A6] text-slate-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="mg-card overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500 dark:bg-[#0B1220]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{u.name}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{u.email}</td>
                  <td className="px-4 py-3 font-medium text-[#14B8A6]">{u.role}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.org}</td>
                  <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                  <td className="px-4 py-3 text-slate-500">{u.lastSeen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orgs' && (
        <div className="mg-card overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500 dark:bg-[#0B1220]">
              <tr>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Users</th>
                <th className="px-4 py-3">MRF Quota</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ADMIN_ORGS.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{o.name}</td>
                  <td className="px-4 py-3">{o.type}</td>
                  <td className="px-4 py-3">{o.state}</td>
                  <td className="px-4 py-3">{o.users}</td>
                  <td className="px-4 py-3">{o.mrfQuota}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.id} className="mg-card p-5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{r.title}</span>
                <Shield className="h-4 w-4 text-[#14B8A6]" />
              </div>
              <div className="text-[#14B8A6] font-semibold">{r.badge}</div>
              <p className="text-slate-500 dark:text-[#94A3B8]">{r.description}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'logs' && (
        <div className="mg-card divide-y divide-slate-100 text-xs dark:divide-slate-800">
          {activityLogs.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <div>
                <span className="font-mono text-[#14B8A6]">{l.id}</span> ·{' '}
                <span className="font-semibold text-slate-900 dark:text-white">{l.actor}</span> — {l.action}
              </div>
              <span className="text-slate-400">{l.time} ({l.ip})</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'security' && (
        <div className="mg-card space-y-4 p-6 text-xs max-w-2xl">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Enforce MFA Across All Tenants</div>
              <div className="text-slate-500">Required for Insurance Auditors & Hospital Compliance Officers</div>
            </div>
            <input type="checkbox" checked={mfaRequired} onChange={(e) => setMfaRequired(e.target.checked)} className="h-4 w-4 accent-[#14B8A6]" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Audit Trail Retention</label>
            <select value={auditRetention} onChange={(e) => setAuditRetention(e.target.value)} className="mg-input w-full">
              <option>7 Years (HIPAA / CMS)</option>
              <option>10 Years (Enterprise Archive)</option>
            </select>
          </div>
          <button onClick={() => notify('Security policy updated')} className="mg-btn-primary text-xs">
            Save Security Settings
          </button>
        </div>
      )}
    </div>
  )
}
