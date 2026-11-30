import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoginPage from './pages/auth/LoginPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageUsersPage from './pages/admin/ManageUsersPage';
import EnrollStudentPage from './pages/admin/EnrollStudentPage';
import StudentDirectoryPage from './pages/admin/StudentDirectoryPage';
import AdminAttendancePage from './pages/admin/AdminAttendancePage';
import AdminDmcPage from './pages/admin/AdminDmcPage';
import AdminOmrPage from './pages/admin/AdminOmrPage';
import AdminPerformancePage from './pages/admin/AdminPerformancePage';
import AdminCertificatesPage from './pages/admin/AdminCertificatesPage';
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage';
import AdminGatePassPage from './pages/admin/AdminGatePassPage';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import StudentDashboard from './pages/student/StudentDashboard';
import AccountantDashboard from './pages/accountant/AccountantDashboard';

const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`/${user.role}`} replace />;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Admin Portal */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManageUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/enroll-student"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <EnrollStudentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <StudentDirectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/attendance"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminAttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dmc"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDmcPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/omr"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminOmrPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/performance"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPerformancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/certificates"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminCertificatesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notifications"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminNotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/gate-pass"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminGatePassPage />
              </ProtectedRoute>
            }
          />

          {/* Teacher Portal */}
          <Route
            path="/teacher"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />

          {/* Student Portal */}
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          {/* Accountant Portal */}
          <Route
            path="/accountant"
            element={
              <ProtectedRoute allowedRoles={['accountant']}>
                <AccountantDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;