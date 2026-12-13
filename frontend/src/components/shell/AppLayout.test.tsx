import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '@/features/auth/auth.context';
import type { UserProfile } from '@/features/auth/auth.types';
import { AppLayout } from './AppLayout';

const authState = vi.hoisted(() => ({
  value: null as AuthContextValue | null,
}));

vi.mock('@/features/auth/auth.context', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/auth/auth.context')
  >('@/features/auth/auth.context');
  return {
    ...actual,
    useAuth: () => authState.value,
  };
});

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
    user,
    accessToken: 'fixture-token',
    isAuthenticated: true,
    isAdmin: false,
    isInitializing: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    invalidateSession: vi.fn(),
    handleAuthenticatedRequestFailure: vi.fn(),
    ...overrides,
  };
}

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname}</span>;
}

function renderLayout(initialEntry = '/', auth = makeAuth()) {
  authState.value = auth;
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationProbe />
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<h1>Event Discovery</h1>} />
          <Route path="my-bookings" element={<h1>My Bookings</h1>} />
          <Route path="admin/events" element={<h1>Event Management</h1>} />
          <Route path="login" element={<h1>Login</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('authenticated application shell', () => {
  beforeEach(() => {
    cleanup();
  });

  it('renders desktop navigation and links to the expected routes', () => {
    renderLayout('/');

    expect(screen.getByRole('link', { name: 'Eventora home' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'My Bookings' })).toHaveAttribute(
      'href',
      '/my-bookings',
    );
  });

  it('marks the active route and supports bookings navigation', async () => {
    const browser = userEvent.setup();
    renderLayout('/');

    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await browser.click(screen.getByRole('link', { name: 'My Bookings' }));

    expect(
      screen.getByRole('heading', { name: 'My Bookings' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Bookings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('shows Manage Events only for administrators', () => {
    renderLayout('/');
    expect(
      screen.queryByRole('link', { name: 'Manage Events' }),
    ).not.toBeInTheDocument();

    cleanup();
    renderLayout('/', makeAuth({ user: admin, isAdmin: true }));
    expect(screen.getByRole('link', { name: 'Manage Events' })).toHaveAttribute(
      'href',
      '/admin/events',
    );
  });

  it('shows the actual account identity and initials', async () => {
    const browser = userEvent.setup();
    renderLayout('/');

    await browser.click(
      screen.getByRole('button', { name: 'Open account menu' }),
    );

    expect(screen.getByText('Morgan Lee')).toBeInTheDocument();
    expect(screen.getByText('morgan@example.com')).toBeInTheDocument();
    expect(screen.getByText('ML')).toBeInTheDocument();
  });

  it('logs out and redirects to login', async () => {
    const browser = userEvent.setup();
    const logout = vi.fn();
    renderLayout('/', makeAuth({ logout }));

    await browser.click(
      screen.getByRole('button', { name: 'Open account menu' }),
    );
    await browser.click(screen.getByRole('button', { name: 'Log out' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('opens and closes the accessible mobile menu after navigation', async () => {
    const browser = userEvent.setup();
    renderLayout('/');

    const toggle = screen.getByRole('button', { name: 'Open navigation menu' });
    await browser.click(toggle);
    expect(
      screen.getByRole('navigation', { name: 'Mobile navigation' }),
    ).toBeInTheDocument();

    await browser.click(
      screen.getByRole('link', { name: 'My Bookings mobile' }),
    );

    expect(
      screen.queryByRole('navigation', { name: 'Mobile navigation' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'My Bookings' }),
    ).toBeInTheDocument();
  });
});
