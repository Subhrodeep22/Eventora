import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { LoginPage } from './LoginPage';
import { RegistrationPage } from './RegistrationPage';

const loginMock = vi.fn();
const registerMock = vi.fn();

vi.mock('./auth.context', () => ({
  useAuth: () => ({
    login: loginMock,
    register: registerMock,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname}</span>;
}

function renderLogin(
  initialEntry: string | { pathname: string; state: unknown } = '/login',
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationProbe />
      <LoginPage />
    </MemoryRouter>,
  );
}

function renderRegistration() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <LocationProbe />
      <RegistrationPage />
    </MemoryRouter>,
  );
}

describe('login and registration pages', () => {
  beforeEach(() => {
    loginMock.mockReset();
    registerMock.mockReset();
  });

  it('renders the login heading and supporting copy', () => {
    renderLogin();

    expect(
      screen.getByRole('heading', { name: 'Welcome back.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Sign in to discover your next unforgettable experience.',
      ),
    ).toBeInTheDocument();
  });

  it('logs in successfully and navigates to the preserved destination', async () => {
    loginMock.mockResolvedValue({
      accessToken: 'fixture-token',
      user: { id: 'user-1' },
    });
    const user = userEvent.setup();
    renderLogin({
      pathname: '/login',
      state: { from: '/my-bookings?filter=upcoming' },
    });

    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    await user.type(screen.getByLabelText('Password'), 'strong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/my-bookings'),
    );
  });

  it('presents failed login API errors', async () => {
    loginMock.mockRejectedValue(new ApiError('Invalid email or password', 401));
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email or password',
    );
  });

  it('validates invalid login fields', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('Enter a valid email address'),
    ).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('prevents duplicate login submissions while loading', async () => {
    let resolveLogin!: () => void;
    loginMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = () => resolve({ accessToken: 'fixture', user: {} });
        }),
    );
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    await user.type(screen.getByLabelText('Password'), 'strong-password');
    await user.dblClick(screen.getByRole('button', { name: 'Sign in' }));

    expect(loginMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Signing in...' }),
    ).toBeDisabled();
    resolveLogin();
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    renderLogin();
    const password = screen.getByLabelText('Password');

    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('renders registration copy and password requirements', () => {
    renderRegistration();

    expect(
      screen.getByRole('heading', { name: 'Make memories. Start here.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Create your account and discover experiences worth showing up for.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
  });

  it('shows a concise too-long password error', async () => {
    const user = userEvent.setup();
    renderRegistration();

    await user.type(screen.getByLabelText('Name'), 'Morgan Lee');
    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'a'.repeat(129) },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'a'.repeat(129) },
    });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText(
        'Your password is too long. Please choose a shorter password.',
      ),
    ).toBeInTheDocument();
  });

  it('rejects passwords over 72 bytes with a friendly message', async () => {
    const user = userEvent.setup();
    renderRegistration();

    await user.type(screen.getByLabelText('Name'), 'Morgan Lee');
    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'a'.repeat(73) },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'a'.repeat(73) },
    });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText(
        'Your password is too long. Please choose a shorter password.',
      ),
    ).toBeInTheDocument();
  });

  it('registers successfully and redirects to login', async () => {
    registerMock.mockResolvedValue({ id: 'user-1' });
    const user = userEvent.setup();
    renderRegistration();

    await user.type(screen.getByLabelText('Name'), 'Morgan Lee');
    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    await user.type(screen.getByLabelText('Password'), 'strong-password');
    await user.type(
      screen.getByLabelText('Confirm password'),
      'strong-password',
    );
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/login'),
    );
  });

  it('shows password mismatch validation', async () => {
    const user = userEvent.setup();
    renderRegistration();

    await user.type(screen.getByLabelText('Name'), 'Morgan Lee');
    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    await user.type(screen.getByLabelText('Password'), 'strong-password');
    await user.type(
      screen.getByLabelText('Confirm password'),
      'different-password',
    );
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('Passwords do not match'),
    ).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('presents registration API errors', async () => {
    registerMock.mockRejectedValue(
      new ApiError('Email already registered', 409),
    );
    const user = userEvent.setup();
    renderRegistration();

    await user.type(screen.getByLabelText('Name'), 'Morgan Lee');
    await user.type(screen.getByLabelText('Email'), 'morgan@example.com');
    await user.type(screen.getByLabelText('Password'), 'strong-password');
    await user.type(
      screen.getByLabelText('Confirm password'),
      'strong-password',
    );
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email already registered',
    );
  });
});
