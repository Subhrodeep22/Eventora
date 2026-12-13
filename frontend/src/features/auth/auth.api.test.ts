import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loginUser, registerUser } from './auth.api';
import type {
  LoginRequest,
  LoginResponse,
  RegistrationRequest,
  UserProfile,
} from './auth.types';

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('authentication API wrappers', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the registration contract and returns a profile without assuming a token', async () => {
    const request: RegistrationRequest = {
      name: 'Morgan Lee',
      email: 'morgan@example.com',
      password: 'a-secure-password',
    };
    const profile: UserProfile = {
      id: 'user-42',
      name: request.name,
      email: request.email,
      role: 'USER',
      createdAt: '2026-12-13T10:00:00.000Z',
    };
    fetchMock.mockResolvedValue(jsonResponse(profile, 201));

    const result = await registerUser(request);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(request),
      }),
    );
    expect(result).toEqual(profile);
    expect(result).not.toHaveProperty('accessToken');
  });

  it('posts the login contract and returns the access token with safe user profile', async () => {
    const request: LoginRequest = {
      email: 'morgan@example.com',
      password: 'a-secure-password',
    };
    const response: LoginResponse = {
      accessToken: 'jwt-for-client-to-manage',
      user: {
        id: 'user-42',
        name: 'Morgan Lee',
        email: request.email,
        role: 'USER',
        createdAt: '2026-12-13T10:00:00.000Z',
      },
    };
    fetchMock.mockResolvedValue(jsonResponse(response, 200));

    const result = await loginUser(request);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(request),
      }),
    );
    expect(result).toEqual(response);
    expect(result.user).not.toHaveProperty('passwordHash');
  });
});
