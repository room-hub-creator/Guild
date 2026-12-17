import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.tsx';
import { ProtectedRoute } from './auth/ProtectedRoute.tsx';
import { ToastProvider } from './components/ToastContext.tsx';
import { ClassRepProfilePage } from './pages/ClassRepProfilePage.tsx';
import { ClassRepsPage } from './pages/ClassRepsPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { GuildCouncilPage } from './pages/GuildCouncilPage.tsx';
import { GuildProfilePage } from './pages/GuildProfilePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { SearchPage } from './pages/SearchPage.tsx';
import { UnauthorizedPage } from './pages/UnauthorizedPage.tsx';
import { ActivityLogsPage } from './pages/admin/ActivityLogsPage.tsx';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage.tsx';
import { ManageClassRepsPage } from './pages/admin/ManageClassRepsPage.tsx';
import { ManageGuildPage } from './pages/admin/ManageGuildPage.tsx';
import { ManageLevelsPage } from './pages/admin/ManageLevelsPage.tsx';
import { ManageResponsibilitiesPage } from './pages/admin/ManageResponsibilitiesPage.tsx';
import { ManageUsersPage } from './pages/admin/ManageUsersPage.tsx';
import { SettingsPage } from './pages/admin/SettingsPage.tsx';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Login Route (No public registration route exists) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Authenticated Directory Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guild-council"
              element={
                <ProtectedRoute>
                  <GuildCouncilPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guild-council/:id"
              element={
                <ProtectedRoute>
                  <GuildProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/class-representatives"
              element={
                <ProtectedRoute>
                  <ClassRepsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/class-representatives/:id"
              element={
                <ProtectedRoute>
                  <ClassRepProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/search"
              element={
                <ProtectedRoute>
                  <SearchPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes (SUPER_ADMIN & ADMIN) */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                  <AdminOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/guild-council"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                  <ManageGuildPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/class-representatives"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                  <ManageClassRepsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                  <ManageUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/levels"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                  <ManageLevelsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/responsibilities"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                  <ManageResponsibilitiesPage />
                </ProtectedRoute>
              }
            />

            {/* Super Admin Only Routes */}
            <Route
              path="/admin/logs"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                  <ActivityLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* 404 Fallback */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
