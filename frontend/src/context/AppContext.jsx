import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  ROLES,
  INITIAL_CASES,
  INITIAL_MRF_UPLOADS,
  INITIAL_REPORTS,
  INITIAL_NOTIFICATIONS,
  COMPLIANCE_ALERTS,
} from '../data/mediguardData.js'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('mg_theme')
    return saved ? saved === 'dark' : false
  })

  const [currentRole, setCurrentRole] = useState(() => {
    const saved = localStorage.getItem('mg_role')
    return ROLES.find((r) => r.id === saved) || ROLES[1] // Insurance Manager default
  })

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('mg_auth') === 'true'
  })

  const [cases, setCases] = useState(INITIAL_CASES)
  const [uploads, setUploads] = useState(INITIAL_MRF_UPLOADS)
  const [reports, setReports] = useState(INITIAL_REPORTS)
  const [alerts, setAlerts] = useState(COMPLIANCE_ALERTS)
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS)
  const [toasts, setToasts] = useState([])
  const [globalSearch, setGlobalSearch] = useState('')
  const [activityLogs, setActivityLogs] = useState([
    { id: 'LOG-105', time: '2026-12-23 16:05', actor: 'Dr. Hannah Brooks', action: 'Submitted response on CASE-2026-409', ip: '10.24.18.42' },
    { id: 'LOG-104', time: '2026-12-23 14:18', actor: 'System Ingest', action: 'Validated 360085_northstar_medical_center_standardcharges_v3.json', ip: 'internal' },
    { id: 'LOG-103', time: '2026-12-23 10:30', actor: 'Priya Nair, CPC', action: 'Requested documentation for ANM-8841 (DRG 470)', ip: '10.24.9.11' },
    { id: 'LOG-102', time: '2026-12-22 15:00', actor: 'Marcus Sterling', action: 'Resolved CASE-2026-381 (Keystone Valley Regional)', ip: '10.24.9.04' },
  ])

  useEffect(() => {
    const root = document.documentElement
    if (darkMode) root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem('mg_theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  const notify = (message, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev, { id, message, tone }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3500)
  }

  const logActivity = (action) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
    setActivityLogs((prev) => [
      { id: `LOG-${106 + prev.length}`, time: now, actor: currentRole.userName, action, ip: 'session' },
      ...prev,
    ])
  }

  const loginWithRole = (roleId, emailOverride) => {
    const found = ROLES.find((r) => r.id === roleId) || ROLES[1]
    const updated = emailOverride ? { ...found, email: emailOverride } : found
    setCurrentRole(updated)
    setIsAuthenticated(true)
    localStorage.setItem('mg_role', found.id)
    localStorage.setItem('mg_auth', 'true')
    notify(`Signed in as ${found.title} (${found.userName})`)
    return found
  }

  const switchRole = (roleId) => {
    const found = ROLES.find((r) => r.id === roleId)
    if (!found) return null
    setCurrentRole(found)
    setIsAuthenticated(true)
    localStorage.setItem('mg_role', found.id)
    localStorage.setItem('mg_auth', 'true')
    notify(`Switched workspace to ${found.title}`, 'info')
    return found
  }

  const logout = () => {
    setIsAuthenticated(false)
    localStorage.removeItem('mg_auth')
    notify('Signed out of MediGuard AI', 'info')
  }

  const updateCaseStatus = (caseId, newStatus, commentText) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c
        const nextTimeline = commentText
          ? [
              ...c.timeline,
              {
                id: `t-${Date.now()}`,
                actor: currentRole.userName,
                role: currentRole.title,
                time: now,
                action: `[Status → ${newStatus}] ${commentText}`,
              },
            ]
          : [
              ...c.timeline,
              {
                id: `t-${Date.now()}`,
                actor: currentRole.userName,
                role: currentRole.title,
                time: now,
                action: `Updated case status to "${newStatus}".`,
              },
            ]
        return { ...c, status: newStatus, timeline: nextTimeline }
      }),
    )
    logActivity(`Updated ${caseId} status to ${newStatus}`)
    notify(`${caseId} updated to ${newStatus}`)
  }

  const addCaseMessage = (caseId, message, attachmentName = null) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c
        const extraFiles = attachmentName ? [...c.evidenceFiles, attachmentName] : c.evidenceFiles
        return {
          ...c,
          evidenceFiles: extraFiles,
          timeline: [
            ...c.timeline,
            {
              id: `t-${Date.now()}`,
              actor: currentRole.userName,
              role: currentRole.title,
              time: now,
              action: attachmentName ? `${message} (Attached: ${attachmentName})` : message,
            },
          ],
        }
      }),
    )
    logActivity(`Posted response on ${caseId}`)
    notify(`Response recorded on ${caseId}`)
  }

  const createCaseFromAnomaly = (anomaly) => {
    const existing = cases.find((c) => c.anomalyId === anomaly.id)
    if (existing) {
      notify(`Case ${existing.id} already exists for ${anomaly.id}`, 'info')
      return existing
    }
    const newCase = {
      id: `CASE-2026-${410 + cases.length}`,
      anomalyId: anomaly.id,
      hospital: anomaly.hospital,
      state: anomaly.state,
      drgCode: anomaly.drgCode,
      issueCategory: `${anomaly.risk} Price Variance (${anomaly.variationPct > 0 ? '+' : ''}${anomaly.variationPct}%)`,
      riskLevel: anomaly.risk,
      assignedInvestigator: currentRole.userName,
      createdDate: '2026-12-23',
      status: 'New',
      estimatedExposure: Math.abs(anomaly.publishedPrice - anomaly.peerBenchmark) * 18,
      publishedPrice: anomaly.publishedPrice,
      peerBenchmark: anomaly.peerBenchmark,
      summary: anomaly.explanation,
      evidenceFiles: [`${anomaly.id.toLowerCase()}_source_extract.json`],
      timeline: [
        {
          id: `t-${Date.now()}`,
          actor: currentRole.userName,
          role: currentRole.title,
          time: new Date().toISOString().slice(0, 16).replace('T', ' '),
          action: `Created investigation case from anomaly ${anomaly.id}.`,
        },
      ],
    }
    setCases((prev) => [newCase, ...prev])
    logActivity(`Created ${newCase.id} from ${anomaly.id}`)
    notify(`Created ${newCase.id}`)
    return newCase
  }

  const addMrfUpload = (fileMeta) => {
    setUploads((prev) => [fileMeta, ...prev])
    logActivity(`Uploaded MRF ${fileMeta.fileName}`)
    notify(`Processed ${fileMeta.fileName} (Quality Score: ${fileMeta.qualityScore}%)`)
  }

  const updateAlertStatus = (alertId, status, note) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, status, explanationNote: note } : a)),
    )
    logActivity(`Compliance response on ${alertId}: ${status}`)
    notify(`Submitted compliance update for ${alertId}`)
  }

  const addReport = (report) => {
    setReports((prev) => [report, ...prev])
    logActivity(`Generated compliance report ${report.id}`)
    notify(`Report ${report.id} generated`)
  }

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
  }

  return (
    <AppContext.Provider
      value={{
        darkMode,
        setDarkMode,
        currentRole,
        isAuthenticated,
        loginWithRole,
        switchRole,
        logout,
        cases,
        updateCaseStatus,
        addCaseMessage,
        createCaseFromAnomaly,
        uploads,
        addMrfUpload,
        reports,
        addReport,
        alerts,
        updateAlertStatus,
        notifications,
        markAllNotificationsRead,
        toasts,
        notify,
        globalSearch,
        setGlobalSearch,
        activityLogs,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
