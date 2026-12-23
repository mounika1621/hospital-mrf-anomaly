import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext.jsx'
import { ToastStack } from './components/shared/UIPrimitives.jsx'
import PortalLayout from './components/layout/PortalLayout.jsx'

import LandingPage from './pages/LandingPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import PatientPortalPage from './pages/patient/PatientPortalPage.jsx'
import SuperAdminPage from './pages/admin/SuperAdminPage.jsx'

import InsuranceDashboard from './pages/insurance/InsuranceDashboard.jsx'
import MrfDataManagementPage from './pages/insurance/MrfDataManagementPage.jsx'
import AnomalyDetectionPage from './pages/insurance/AnomalyDetectionPage.jsx'
import InvestigationCenterPage from './pages/insurance/InvestigationCenterPage.jsx'
import HospitalBenchmarkingPage from './pages/insurance/HospitalBenchmarkingPage.jsx'
import FinancialImpactSimulatorPage from './pages/insurance/FinancialImpactSimulatorPage.jsx'
import ComplianceReportingPage from './pages/insurance/ComplianceReportingPage.jsx'
import AiAssistantPage from './pages/insurance/AiAssistantPage.jsx'

import HospitalDashboard from './pages/hospital/HospitalDashboard.jsx'
import HospitalComplianceCenterPage from './pages/hospital/HospitalComplianceCenterPage.jsx'
import DiscrepancyResponsesPage from './pages/hospital/DiscrepancyResponsesPage.jsx'
import HospitalAnalyticsPage from './pages/hospital/HospitalAnalyticsPage.jsx'

import NotificationsPage from './pages/shared/NotificationsPage.jsx'
import SettingsPage from './pages/shared/SettingsPage.jsx'

function AppRoutes() {
  const { toasts } = useApp()

  return (
    <>
      <ToastStack toasts={toasts} />
      <Routes>
        {/* Public Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/patient" element={<PatientPortalPage />} />

        {/* Super Admin */}
        <Route
          path="/admin"
          element={
            <PortalLayout portal="admin">
              <SuperAdminPage />
            </PortalLayout>
          }
        />

        {/* Insurance Portal */}
        <Route path="/insurance" element={<PortalLayout portal="insurance"><InsuranceDashboard /></PortalLayout>} />
        <Route path="/insurance/mrf-data" element={<PortalLayout portal="insurance"><MrfDataManagementPage /></PortalLayout>} />
        <Route path="/insurance/anomalies" element={<PortalLayout portal="insurance"><AnomalyDetectionPage /></PortalLayout>} />
        <Route path="/insurance/investigations" element={<PortalLayout portal="insurance"><InvestigationCenterPage /></PortalLayout>} />
        <Route path="/insurance/benchmarking" element={<PortalLayout portal="insurance"><HospitalBenchmarkingPage /></PortalLayout>} />
        <Route path="/insurance/simulator" element={<PortalLayout portal="insurance"><FinancialImpactSimulatorPage /></PortalLayout>} />
        <Route path="/insurance/reports" element={<PortalLayout portal="insurance"><ComplianceReportingPage /></PortalLayout>} />
        <Route path="/insurance/assistant" element={<PortalLayout portal="insurance"><AiAssistantPage /></PortalLayout>} />
        <Route path="/insurance/notifications" element={<PortalLayout portal="insurance"><NotificationsPage /></PortalLayout>} />
        <Route path="/insurance/settings" element={<PortalLayout portal="insurance"><SettingsPage /></PortalLayout>} />

        {/* Hospital Portal */}
        <Route path="/hospital" element={<PortalLayout portal="hospital"><HospitalDashboard /></PortalLayout>} />
        <Route path="/hospital/mrf-management" element={<PortalLayout portal="hospital"><MrfDataManagementPage /></PortalLayout>} />
        <Route path="/hospital/analytics" element={<PortalLayout portal="hospital"><HospitalAnalyticsPage mode="analytics" /></PortalLayout>} />
        <Route path="/hospital/benchmarking" element={<PortalLayout portal="hospital"><HospitalBenchmarkingPage /></PortalLayout>} />
        <Route path="/hospital/compliance" element={<PortalLayout portal="hospital"><HospitalComplianceCenterPage /></PortalLayout>} />
        <Route path="/hospital/responses" element={<PortalLayout portal="hospital"><DiscrepancyResponsesPage /></PortalLayout>} />
        <Route path="/hospital/trends" element={<PortalLayout portal="hospital"><HospitalAnalyticsPage mode="trends" /></PortalLayout>} />
        <Route path="/hospital/reports" element={<PortalLayout portal="hospital"><ComplianceReportingPage /></PortalLayout>} />
        <Route path="/hospital/settings" element={<PortalLayout portal="hospital"><SettingsPage /></PortalLayout>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  )
}
