import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { AdminDashboardPage } from './pages/dashboard/AdminDashboardPage';
import { MembersPage } from './pages/members/MembersPage';
import { MembershipsPage } from './pages/memberships/MembershipsPage';
import { WorkoutsPage } from './pages/workouts/WorkoutsPage';
import { TrainersPage } from './pages/trainers/TrainersPage';
import { PaymentsPage } from './pages/payments/PaymentsPage';
import { ExpensesPage } from './pages/expenses/ExpensesPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { MemberDashboardPage } from './pages/member/MemberDashboardPage';

// Protected Route Component Guard
const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({
  children,
  allowedRoles,
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Loading GymCore...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && user) {
    const hasPermission = user.roles.some((r) => allowedRoles.includes(r));
    if (!hasPermission) {
      // Redirect member to their portal if trying to access admin
      if (user.roles.includes('member')) {
        return <Navigate to="/portal" replace />;
      }
      return <Navigate to="/" replace />;
    }
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <Routes>
      {/* Public Route */}
      <Route path="/login" element={<LoginPage />} />

      {/* Staff & Admin Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute allowedRoles={['admin', 'receptionist', 'trainer']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="memberships" element={<MembershipsPage />} />
        <Route path="workouts" element={<WorkoutsPage />} />
        <Route path="trainers" element={<TrainersPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Dedicated Member Self-Service Portal Routes */}
      <Route
        path="/portal"
        element={
          <ProtectedRoute allowedRoles={['member', 'admin']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<MemberDashboardPage />} />
        <Route path="profile" element={<MemberDashboardPage />} />
        <Route path="membership" element={<MemberDashboardPage />} />
        <Route path="workouts" element={<MemberDashboardPage />} />
        <Route path="progress" element={<MemberDashboardPage />} />
        <Route path="payments" element={<MemberDashboardPage />} />
        <Route path="notifications" element={<MemberDashboardPage />} />
        <Route path="settings" element={<MemberDashboardPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
export default App;
