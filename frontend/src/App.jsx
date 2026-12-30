import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortalStudentProvider } from './context/PortalStudentContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import SystemOverviewPage from './pages/SystemOverviewPage';
import UsersManagementPage from './pages/admin/UsersManagementPage';
import SystemSettingsPage from './pages/admin/SystemSettingsPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import DirectorDashboardPage from './pages/director/DirectorDashboardPage';
import DirectorApprovalsPage from './pages/director/DirectorApprovalsPage';
import InvoicesPaymentsPage from './pages/accountant/InvoicesPaymentsPage';
import RefundsPage from './pages/accountant/RefundsPage';
import PayrollPage from './pages/accountant/PayrollPage';
import CommissionsPage from './pages/accountant/CommissionsPage';
import LeadsPage from './pages/sales/LeadsPage';
import LeadDetailPage from './pages/sales/LeadDetailPage';
import SalesKpiPage from './pages/sales/SalesKpiPage';
import CatalogPage from './pages/academic/CatalogPage';
import ClassesSchedulePage from './pages/academic/ClassesSchedulePage';
import RequestsApprovalPage from './pages/academic/RequestsApprovalPage';
import TeacherSchedulePage from './pages/teacher/TeacherSchedulePage';
import TeacherScoresPage from './pages/teacher/TeacherScoresPage';
import TeacherLeaveRequestsPage from './pages/teacher/TeacherLeaveRequestsPage';
import PortalSchedulePage from './pages/portal/PortalSchedulePage';
import PortalAcademicsPage from './pages/portal/PortalAcademicsPage';
import PortalTuitionPage from './pages/portal/PortalTuitionPage';
import PortalRequestsPage from './pages/portal/PortalRequestsPage';
import RoleWorkspacePage from './pages/RoleWorkspacePage';
import { getHomeRouteForRole } from './constants/roles';

function RootRedirect() {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user?.Role)} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <PortalStudentProvider>
        <BrowserRouter>
          <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* ADMIN Routes (RBAC: ADMIN only) */}
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <UsersManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <SystemSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />

          {/* DIRECTOR Routes (RBAC: DIRECTOR only) */}
          <Route
            path="/director/dashboard"
            element={
              <ProtectedRoute allowedRoles={['DIRECTOR']}>
                <DirectorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/director/approvals"
            element={
              <ProtectedRoute allowedRoles={['DIRECTOR']}>
                <DirectorApprovalsPage />
              </ProtectedRoute>
            }
          />

          {/* ACCOUNTANT Routes (RBAC: ACCOUNTANT only) */}
          <Route
            path="/accountant/invoices"
            element={
              <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                <InvoicesPaymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/accountant/refunds"
            element={
              <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                <RefundsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/accountant/payroll"
            element={
              <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                <PayrollPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/accountant/commissions"
            element={
              <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                <CommissionsPage />
              </ProtectedRoute>
            }
          />

          {/* SALES Routes (RBAC: SALES only) */}
          <Route
            path="/sales/leads"
            element={
              <ProtectedRoute allowedRoles={['SALES']}>
                <LeadsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sales/leads/:id"
            element={
              <ProtectedRoute allowedRoles={['SALES']}>
                <LeadDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sales/kpi"
            element={
              <ProtectedRoute allowedRoles={['SALES']}>
                <SalesKpiPage />
              </ProtectedRoute>
            }
          />

          {/* ACADEMIC Routes (RBAC: ACADEMIC only) */}
          <Route
            path="/academic/catalog"
            element={
              <ProtectedRoute allowedRoles={['ACADEMIC']}>
                <CatalogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academic/classes"
            element={
              <ProtectedRoute allowedRoles={['ACADEMIC']}>
                <ClassesSchedulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academic/requests"
            element={
              <ProtectedRoute allowedRoles={['ACADEMIC']}>
                <RequestsApprovalPage />
              </ProtectedRoute>
            }
          />

          {/* TEACHER Routes (RBAC: TEACHER only, mobile-first) */}
          <Route
            path="/teacher/schedule"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <TeacherSchedulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/scores"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <TeacherScoresPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/leave-requests"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <TeacherLeaveRequestsPage />
              </ProtectedRoute>
            }
          />

          {/* STUDENT & PARENT Portal Routes (mobile-first) */}
          <Route
            path="/portal/schedule"
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'PARENT']}>
                <PortalSchedulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal/academics"
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'PARENT']}>
                <PortalAcademicsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal/tuition"
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'PARENT']}>
                <PortalTuitionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal/requests"
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'PARENT']}>
                <PortalRequestsPage />
              </ProtectedRoute>
            }
          />

          {/* Other Authenticated Roles Workspace */}
          <Route
            path="/workspace"
            element={
              <ProtectedRoute>
                <RoleWorkspacePage />
              </ProtectedRoute>
            }
          />

          {/* System DB & Seed Verification Overview (available to authenticated users) */}
          <Route path="/system" element={<SystemOverviewPage />} />

          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </PortalStudentProvider>
    </AuthProvider>
  );
}
