import React from 'react'
import { Bell, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'

export default function NotificationsPage() {
  const { notifications, markAllNotificationsRead } = useApp()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">Alert Feed</span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
        </div>
        <button onClick={markAllNotificationsRead} className="mg-btn-secondary text-xs">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" /> Mark All Read
        </button>
      </div>

      <div className="mg-card divide-y divide-slate-100 dark:divide-slate-800">
        {notifications.map((n) => (
          <div key={n.id} className={`flex items-start gap-3 p-4 ${n.unread ? 'bg-teal-500/5' : ''}`}>
            <div className="mt-0.5 rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
              {n.type === 'critical' ? (
                <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
              ) : n.type === 'warning' ? (
                <Bell className="h-4 w-4 text-[#F59E0B]" />
              ) : (
                <Info className="h-4 w-4 text-[#14B8A6]" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-white">
                <span>{n.title}</span>
                <span className="text-xs font-normal text-slate-400">{n.time}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">{n.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
