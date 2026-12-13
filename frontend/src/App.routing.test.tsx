import { cleanup, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes, getSafeRedirectDestination } from './App';
import { AuthContext } from '@/features/auth/auth.context';
import type { AuthContextValue } from '@/features/auth/auth.context';
import type { UserProfile } from '@/features/auth/auth.types';

const user: UserProfile = {
  id: 'user-42',
  name: 'Morgan Lee',
  email: 'morgan@example.com',
  role: 'USER',
  createdAt: '2026-12-13T10:00:00.000Z',
};

const admin: UserProfile = { ...user, id: 'admin-1', role: 'ADMIN' };

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    accessToken: null,
    isAuthenticated: false,
    isAdmin: false,
    isInitializing: false,
    login: async () => {
      throw new Error('login fixture');
    },
    register: async () => user,
    logout: () => undefined,
    invalidateSession: () => undefined,
    handleAuthenticatedRequestFailure: () => undefined,
    ...overrides,
  };
}

function renderRoute(
  initialEntry: string,
  auth: AuthContextValue,
  state?: unknown,
) {
  function LocationProbe() {
    const location = useLocation();
    return (
      <span data-testid="location">
        {location.pathname}
        {location.search}
      </span>
    );
  }

  function Fixture({ children }: PropsWithChildren) {
    return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
  }

  render(
    <Fixture>
      <MemoryRouter
        initialEntries={
          state === undefined
            ? [initialEntry]
            : [{ pathname: initialEntry, state }]
        }
      >
        <LocationProbe />
        <AppRoutes />
      </MemoryRouter>
    </Fixture>,
  );
}

describe('application routing and route protection', () => {
  it('allows public login and registration route access', () => {
    renderRoute('/login', makeAuth());
    expect(
      screen.getByRole('heading', { name: 'Welcome back.' }),
    ).toBeInTheDocument();

    cleanup();
    renderRoute('/register', makeAuth());
    expect(
      screen.getByRole('heading', {
        name: 'Make memories. Start here.',
      }),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated protected-route access to login', () => {
    renderRoute('/my-bookings', makeAuth());

    expect(
      screen.getByRole('heading', { name: 'Welcome back.' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('allows authenticated users to access protected routes', () => {
    renderRoute(
      '/my-bookings',
      makeAuth({
        user,
        accessToken: 'fixture-token',
        isAuthenticated: true,
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'My Bookings' }),
    ).toBeInTheDocument();
  });

  it('allows administrators to access the admin event route', () => {
    renderRoute(
      '/admin/events',
      makeAuth({
        user: admin,
        accessToken: 'fixture-token',
        isAuthenticated: true,
        isAdmin: true,
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Event Management' }),
    ).toBeInTheDocument();
  });

  it('shows access denied to a USER visiting an admin route', () => {
    renderRoute(
      '/admin/events',
      makeAuth({
        user,
        accessToken: 'fixture-token',
        isAuthenticated: true,
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument();
  });

  it('waits for authentication initialization before redirecting', () => {
    renderRoute('/my-bookings', makeAuth({ isInitializing: true }));

    expect(
      screen.getByRole('status', { name: 'Loading authentication' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Welcome back.' }),
    ).not.toBeInTheDocument();
  });

  it('redirects authenticated users away from login and registration', () => {
    const auth = makeAuth({
      user,
      accessToken: 'fixture-token',
      isAuthenticated: true,
    });
    renderRoute('/login', auth);

    expect(
      screen.getByRole('heading', { name: 'Less scrolling. More living.' }),
    ).toBeInTheDocument();

    cleanup();
    renderRoute('/register', auth);
    expect(
      screen.getByRole('heading', { name: 'Less scrolling. More living.' }),
    ).toBeInTheDocument();
  });

  it('preserves an intended internal destination and rejects unsafe redirects', () => {
    renderRoute('/my-bookings', makeAuth(), {
      from: '/my-bookings?filter=upcoming',
    });

    expect(
      getSafeRedirectDestination({
        from: '/my-bookings?filter=upcoming',
      }),
    ).toBe('/my-bookings?filter=upcoming');
    expect(getSafeRedirectDestination({ from: 'https://evil.example' })).toBe(
      '/',
    );
    expect(getSafeRedirectDestination({ from: '//evil.example' })).toBe('/');
  });

  it('renders a helpful unknown-route page', () => {
    renderRoute('/missing/place', makeAuth());

    expect(
      screen.getByRole('heading', { name: 'Page Not Found' }),
    ).toBeInTheDocument();
  });
});
