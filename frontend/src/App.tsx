import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/auth.context';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegistrationPage } from '@/features/auth/RegistrationPage';
import { getSafeRedirectDestination } from '@/features/auth/redirect';
import { AppLayout } from '@/components/shell/AppLayout';

export { getSafeRedirectDestination };

interface AuthGateProps {
  children: ReactNode;
}

function LoadingAuthentication() {
  return (
    <main>
      <p role="status" aria-label="Loading authentication">
        Loading authentication...
      </p>
    </main>
  );
}

function ProtectedRoute({ children }: AuthGateProps) {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingAuthentication />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        replace
        to="/login"
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
      />
    );
  }

  return children;
}

function PublicOnlyRoute({ children }: AuthGateProps) {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingAuthentication />;
  }

  if (isAuthenticated) {
    return <Navigate replace to={getSafeRedirectDestination(location.state)} />;
  }

  return children;
}

function AdminRoute({ children }: AuthGateProps) {
  const { isAuthenticated, isAdmin, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingAuthentication />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        replace
        to="/login"
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
      />
    );
  }

  if (!isAdmin) {
    return (
      <main>
        <h1>Access Denied</h1>
        <p>You do not have permission to access this page.</p>
      </main>
    );
  }

  return children;
}

function EventDiscoveryPlaceholder() {
  return (
    <main>
      <h1>Event Discovery</h1>
    </main>
  );
}

function MyBookingsPlaceholder() {
  return (
    <main>
      <h1>My Bookings</h1>
    </main>
  );
}

function EventManagementPlaceholder() {
  return (
    <main>
      <h1>Event Management</h1>
    </main>
  );
}

function NotFoundPlaceholder() {
  return (
    <main>
      <h1>Page Not Found</h1>
      <p>The page you requested does not exist.</p>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegistrationPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<EventDiscoveryPlaceholder />} />
        <Route path="/my-bookings" element={<MyBookingsPlaceholder />} />
        <Route
          path="/admin/events"
          element={
            <AdminRoute>
              <EventManagementPlaceholder />
            </AdminRoute>
          }
        />
      </Route>
      <Route path="*" element={<NotFoundPlaceholder />} />
    </Routes>
  );
}

function App() {
  return <AppRoutes />;
}

export default App;
