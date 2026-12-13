import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { loginUser, registerUser } from './auth.api';
import {
  AUTH_SESSION_STORAGE_KEY,
  AuthProvider,
  useAuth,
} from './auth.context';
import type { AuthContextValue } from './auth.context';
import type { RegistrationRequest, UserProfile } from './auth.types';

vi.mock('./auth.api', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
}));

const mockedLoginUser = vi.mocked(loginUser);
const mockedRegisterUser = vi.mocked(registerUser);

const user: UserProfile = {
  id: 'user-42',
  name: 'Morgan Lee',
  email: 'morgan@example.com',
  role: 'USER',
  createdAt: '2026-12-13T10:00:00.000Z',
};

function makeJwt(exp: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: user.id, role: user.role, exp })}.signature`;
}

async function initialize() {
  let latest: AuthContextValue | undefined;

  function Probe() {
    latest = useAuth();
    return null;
  }

  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );

  await waitFor(() => expect(latest?.isInitializing).toBe(false));

  return {
    get current(): AuthContextValue {
      if (latest === undefined) {
        throw new Error('Auth context was not initialized');
      }
      return latest;
    },
  };
}

describe('authentication context and session management', () => {
  beforeEach(() => {
    localStorage.clear();
    mockedLoginUser.mockReset();
    mockedRegisterUser.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts in an unauthenticated state', async () => {
    const result = await initialize();

    expect(result.current.user).toBeNull();
    expect(result.current.accessToken).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('establishes authentication state after successful login', async () => {
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'));
    mockedLoginUser.mockResolvedValue({
      accessToken: makeJwt(1_800_000_000),
      user,
    });
    const result = await initialize();

    await act(async () => {
      await result.current.login({
        email: user.email,
        password: 'a-secure-password',
      });
    });

    expect(result.current.user).toEqual(user);
    expect(result.current.accessToken).toBeTruthy();
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('persists the login session', async () => {
    mockedLoginUser.mockResolvedValue({
      accessToken: makeJwt(1_800_000_000),
      user,
    });
    const result = await initialize();

    await act(async () => {
      await result.current.login({ email: user.email, password: 'secret' });
    });

    expect(
      JSON.parse(localStorage.getItem(AUTH_SESSION_STORAGE_KEY) ?? 'null'),
    ).toEqual({
      accessToken: makeJwt(1_800_000_000),
      user,
    });
  });

  it('propagates login API errors', async () => {
    const error = new ApiError('Invalid email or password', 401);
    mockedLoginUser.mockRejectedValue(error);
    const result = await initialize();

    await expect(
      result.current.login({ email: user.email, password: 'wrong' }),
    ).rejects.toBe(error);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('returns a registered profile without authenticating', async () => {
    mockedRegisterUser.mockResolvedValue(user);
    const result = await initialize();
    const request: RegistrationRequest = {
      name: user.name,
      email: user.email,
      password: 'a-secure-password',
    };

    let profile: UserProfile | undefined;
    await act(async () => {
      profile = await result.current.register(request);
    });

    expect(profile).toEqual(user);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('restores an unexpired persisted session', async () => {
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'));
    localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({ accessToken: makeJwt(1_800_000_000), user }),
    );

    const result = await initialize();

    expect(result.current.user).toEqual(user);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('rejects an expired persisted session', async () => {
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'));
    localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({ accessToken: makeJwt(1_700_000_000), user }),
    );

    const result = await initialize();

    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('rejects malformed persisted session JSON', async () => {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, '{not-json');

    const result = await initialize();

    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('rejects an invalid JWT format', async () => {
    localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({ accessToken: 'not-a-jwt', user }),
    );

    const result = await initialize();

    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('clears authentication state and storage on logout', async () => {
    mockedLoginUser.mockResolvedValue({
      accessToken: makeJwt(1_800_000_000),
      user,
    });
    const result = await initialize();
    await act(async () => {
      await result.current.login({ email: user.email, password: 'secret' });
    });

    act(() => result.current.logout());

    expect(result.current.user).toBeNull();
    expect(result.current.accessToken).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('reports isAdmin only for ADMIN users', async () => {
    const admin = { ...user, role: 'ADMIN' as const };
    mockedLoginUser
      .mockResolvedValueOnce({ accessToken: makeJwt(1_800_000_000), user })
      .mockResolvedValueOnce({
        accessToken: makeJwt(1_800_000_000),
        user: admin,
      });
    const result = await initialize();

    await act(async () => {
      await result.current.login({ email: user.email, password: 'secret' });
    });
    expect(result.current.isAdmin).toBe(false);

    await act(async () => {
      await result.current.login({ email: admin.email, password: 'secret' });
    });
    expect(result.current.isAdmin).toBe(true);
  });

  it('logs out when the token expires while the app remains open', async () => {
    const result = await initialize();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'));
    const exp = Math.floor(Date.now() / 1000) + 1;
    mockedLoginUser.mockResolvedValue({ accessToken: makeJwt(exp), user });

    await act(async () => {
      await result.current.login({ email: user.email, password: 'secret' });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_100);
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('invalidates an active session after an authenticated HTTP 401', async () => {
    mockedLoginUser.mockResolvedValue({
      accessToken: makeJwt(1_800_000_000),
      user,
    });
    const result = await initialize();
    await act(async () => {
      await result.current.login({ email: user.email, password: 'secret' });
    });

    act(() => {
      result.current.handleAuthenticatedRequestFailure(
        new ApiError('Unauthorized', 401),
      );
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('continues gracefully when localStorage is unavailable or failing', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'SecurityError');
    });
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'));
    mockedLoginUser.mockResolvedValue({
      accessToken: makeJwt(1_800_000_000),
      user,
    });

    const result = await initialize();

    await expect(
      act(async () => {
        await result.current.login({ email: user.email, password: 'secret' });
      }),
    ).resolves.toBeUndefined();
    expect(result.current.isAuthenticated).toBe(true);
  });
});
