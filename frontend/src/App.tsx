import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/auth.context';

interface AuthGateProps {
  children: ReactNode;
}

interface StateWithDestination {
  from?: unknown;
}

export function getSafeRedirectDestination(state: unknown): string {
  if (!state || typeof state !== 'object') {
    return '/';
  }

  const destination = (state as StateWithDestination).from;
  if (
    typeof destination !== 'string' ||
    !destination.startsWith('/') ||
    destination.startsWith('//') ||
    destination.includes('\\')
  ) {
    return '/';
  }

  return destination;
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

function LoginPlaceholder() {
  return (
    <main>
      <h1>Login</h1>
    </main>
  );
}

function RegistrationPlaceholder() {
  return (
    <main>
      <h1>Registration</h1>
    </main>
  );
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
            <LoginPlaceholder />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegistrationPlaceholder />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <EventDiscoveryPlaceholder />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-bookings"
        element={
          <ProtectedRoute>
            <MyBookingsPlaceholder />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/events"
        element={
          <AdminRoute>
            <EventManagementPlaceholder />
          </AdminRoute>
        }
      />
      <Route path="*" element={<NotFoundPlaceholder />} />
    </Routes>
  );
}

function App() {
  return <AppRoutes />;
}

export default App;
