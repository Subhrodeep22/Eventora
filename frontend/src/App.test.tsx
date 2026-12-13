import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from './App';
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

const auth: AuthContextValue = {
  user,
  accessToken: 'fixture-token',
  isAuthenticated: true,
  isAdmin: false,
  isInitializing: false,
  login: async () => {
    throw new Error('fixture');
  },
  register: async () => user,
  logout: () => undefined,
  invalidateSession: () => undefined,
  handleAuthenticatedRequestFailure: () => undefined,
};

describe('App', () => {
  it('renders the event discovery route', () => {
    render(
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Less scrolling. More living.' }),
    ).toBeInTheDocument();
  });
});
