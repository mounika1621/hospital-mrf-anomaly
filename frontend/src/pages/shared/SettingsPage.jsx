import React, { useState } from 'react'
import { Settings, Sun, Moon, Save } from 'lucide-react'
import { useApp } from '../../context/AppContext.jsx'

export default function SettingsPage() {
  const { darkMode, setDarkMode, currentRole, notify } = useApp()
  const [zThresh, setZThresh] = useState(2.5)
  const [medicareThresh, setMedicareThresh] = useState(2.5)
  const [autoAssign, setAutoAssign] = useState(true)

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6]">Preferences</span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Workspace Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Configure appearance, anomaly thresholds, and notification routing for {currentRole.org}.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="mg-card space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <Settings className="h-4 w-4 text-[#14B8A6]" /> Appearance & Profile
          </h2>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Theme Mode</div>
              <div className="text-xs text-slate-500 dark:text-[#94A3B8]">Toggle between Light Mode and Deep Navy Dark Mode</div>
            </div>
            <button onClick={() => setDarkMode(!darkMode)} className="mg-btn-secondary text-xs">
              {darkMode ? <><Sun className="h-4 w-4 text-[#F59E0B]" /> Light Mode</> : <><Moon className="h-4 w-4" /> Dark Mode</>}
            </button>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-1 dark:bg-[#0B1220]">
            <div><span className="text-slate-500">Signed-in Role:</span> <span className="font-semibold text-slate-900 dark:text-white">{currentRole.title}</span></div>
            <div><span className="text-slate-500">User:</span> <span className="font-semibold text-slate-900 dark:text-white">{currentRole.userName} ({currentRole.email})</span></div>
            <div><span className="text-slate-500">Organization:</span> <span className="font-semibold text-slate-900 dark:text-white">{currentRole.org}</span></div>
          </div>
        </div>

        <div className="mg-card space-y-4 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Alert Sensitivity Controls</h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Robust Z-Score Threshold ({zThresh})
            </label>
            <input type="range" min="1.5" max="4.0" step="0.25" value={zThresh} onChange={(e) => setZThresh(Number(e.target.value))} className="w-full accent-[#14B8A6]" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Medicare Ratio Flag Threshold ({medicareThresh}×)
            </label>
            <input type="range" min="1.5" max="5.0" step="0.25" value={medicareThresh} onChange={(e) => setMedicareThresh(Number(e.target.value))} className="w-full accent-[#14B8A6]" />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={autoAssign} onChange={(e) => setAutoAssign(e.target.checked)} className="accent-[#14B8A6]" />
            Auto-create Critical investigation leads on MRF ingestion
          </label>
          <button onClick={() => notify('Workspace settings saved')} className="mg-btn-primary text-xs">
            <Save className="h-3.5 w-3.5" /> Save Preferences
          </button>
        </div>
      </div>
    </div>
  )
}
