import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { DoctorLayout } from '@/components/doctor/DoctorLayout';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { ProfilePage } from '@/pages/dashboard/ProfilePage';
import { AppointmentsPage } from '@/pages/dashboard/AppointmentsPage';
import { QueuePage } from '@/pages/dashboard/QueuePage';
import { ReportsPage } from '@/pages/dashboard/ReportsPage';
import { HistoryPage } from '@/pages/dashboard/HistoryPage';
import { PrescriptionsPage } from '@/pages/dashboard/PrescriptionsPage';
import { PrescriptionScanPage } from '@/pages/dashboard/PrescriptionScanPage';
import { ReferralsPage } from '@/pages/dashboard/ReferralsPage';
import { NotificationsPage } from '@/pages/dashboard/NotificationsPage';
import { ModuleTestReportPage } from '@/pages/dashboard/ModuleTestReportPage';
import { DoctorDashboardPage } from '@/pages/doctor/DoctorDashboardPage';
import { DoctorAppointmentsPage } from '@/pages/doctor/DoctorAppointmentsPage';
import { DoctorQueuePage } from '@/pages/doctor/DoctorQueuePage';
import { DoctorPrescriptionsPage } from '@/pages/doctor/DoctorPrescriptionsPage';
import { DoctorHistoryPage } from '@/pages/doctor/DoctorHistoryPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminDoctorsPage } from '@/pages/admin/AdminDoctorsPage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Auth routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Patient routes */}
          <Route
            path="/patient"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="queue" element={<QueuePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="prescriptions" element={<PrescriptionsPage />} />
            <Route path="prescription-scan" element={<PrescriptionScanPage />} />
            <Route path="referrals" element={<ReferralsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="module-test-report" element={<ModuleTestReportPage />} />
          </Route>

          {/* Doctor routes */}
          <Route
            path="/doctor"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<DoctorDashboardPage />} />
            <Route path="appointments" element={<DoctorAppointmentsPage />} />
            <Route path="queue" element={<DoctorQueuePage />} />
            <Route path="prescriptions" element={<DoctorPrescriptionsPage />} />
            <Route path="history" element={<DoctorHistoryPage />} />
          </Route>

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="doctors" element={<AdminDoctorsPage />} />
          </Route>

          {/* Default redirects */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
