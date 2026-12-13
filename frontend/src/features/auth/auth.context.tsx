import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { PropsWithChildren } from 'react';
import { ApiError } from '@/lib/api-client';
import { loginUser, registerUser } from './auth.api';
import type {
  LoginRequest,
  LoginResponse,
  RegistrationRequest,
  UserProfile,
} from './auth.types';

export const AUTH_SESSION_STORAGE_KEY = 'eventora.auth.session';

interface PersistedSession {
  accessToken: string;
  user: UserProfile;
}

export interface AuthContextValue {
  user: UserProfile | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isInitializing: boolean;
  login: (request: LoginRequest) => Promise<LoginResponse>;
  register: (request: RegistrationRequest) => Promise<UserProfile>;
  logout: () => void;
  invalidateSession: () => void;
  handleAuthenticatedRequestFailure: (error: unknown) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

function decodeJwtExpiration(accessToken: string): number | null {
  const segments = accessToken.split('.');
  if (
    segments.length !== 3 ||
    segments.some((segment) => segment.length === 0)
  ) {
    return null;
  }

  try {
    const normalized = segments[1].replaceAll('-', '+').replaceAll('_', '/');
    const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
    const payload = JSON.parse(atob(normalized + padding)) as unknown;

    if (!payload || typeof payload !== 'object' || !('exp' in payload)) {
      return null;
    }

    const exp = payload.exp;
    return typeof exp === 'number' && Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

function isUserProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const profile = value as Record<string, unknown>;
  return (
    typeof profile.id === 'string' &&
    typeof profile.name === 'string' &&
    typeof profile.email === 'string' &&
    (profile.role === 'USER' || profile.role === 'ADMIN') &&
    typeof profile.createdAt === 'string'
  );
}

function parsePersistedSession(value: string): PersistedSession | null {
  try {
    const session: unknown = JSON.parse(value);
    if (!session || typeof session !== 'object') {
      return null;
    }

    const candidate = session as Record<string, unknown>;
    if (
      typeof candidate.accessToken !== 'string' ||
      !isUserProfile(candidate.user)
    ) {
      return null;
    }

    const exp = decodeJwtExpiration(candidate.accessToken);
    if (exp === null || exp * 1000 <= Date.now()) {
      return null;
    }

    return {
      accessToken: candidate.accessToken,
      user: candidate.user,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const expirationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearExpirationTimer = useCallback(() => {
    if (expirationTimerRef.current !== null) {
      clearTimeout(expirationTimerRef.current);
      expirationTimerRef.current = null;
    }
  }, []);

  const removePersistedSession = useCallback(() => {
    try {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // Authentication state remains usable if storage is unavailable.
    }
  }, []);

  const logout = useCallback(() => {
    clearExpirationTimer();
    setUser(null);
    setAccessToken(null);
    removePersistedSession();
  }, [clearExpirationTimer, removePersistedSession]);

  const scheduleExpiration = useCallback(
    (token: string) => {
      clearExpirationTimer();
      const exp = decodeJwtExpiration(token);
      if (exp === null) {
        return;
      }

      const scheduleNextCheck = () => {
        const remainingMilliseconds = exp * 1000 - Date.now();
        if (remainingMilliseconds <= 0) {
          logout();
          return;
        }

        expirationTimerRef.current = setTimeout(
          scheduleNextCheck,
          Math.min(remainingMilliseconds, 2_147_483_647),
        );
      };

      scheduleNextCheck();
    },
    [clearExpirationTimer, logout],
  );

  useEffect(() => {
    let persistedSession: PersistedSession | null = null;

    try {
      const stored = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (stored !== null) {
        persistedSession = parsePersistedSession(stored);
        if (persistedSession === null) {
          localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
        }
      }
    } catch {
      // Storage can throw for privacy or unavailable-browser contexts.
    }

    if (persistedSession !== null) {
      setUser(persistedSession.user);
      setAccessToken(persistedSession.accessToken);
      scheduleExpiration(persistedSession.accessToken);
    }

    setIsInitializing(false);

    return clearExpirationTimer;
  }, [clearExpirationTimer, scheduleExpiration]);

  const persistSession = useCallback(
    (session: PersistedSession) => {
      try {
        localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // In-memory authentication can still work when persistence is unavailable.
      }

      setUser(session.user);
      setAccessToken(session.accessToken);
      scheduleExpiration(session.accessToken);
    },
    [scheduleExpiration],
  );

  const login = useCallback(
    async (request: LoginRequest): Promise<LoginResponse> => {
      const response = await loginUser(request);
      const exp = decodeJwtExpiration(response.accessToken);

      if (exp === null || exp * 1000 <= Date.now()) {
        throw new ApiError(
          'The server returned an invalid or expired access token.',
          0,
        );
      }

      persistSession({
        accessToken: response.accessToken,
        user: response.user,
      });
      return response;
    },
    [persistSession],
  );

  const register = useCallback(
    async (request: RegistrationRequest): Promise<UserProfile> => {
      return registerUser(request);
    },
    [],
  );

  const invalidateSession = useCallback(() => {
    logout();
  }, [logout]);

  const handleAuthenticatedRequestFailure = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        invalidateSession();
      }
    },
    [invalidateSession],
  );

  const value: AuthContextValue = {
    user,
    accessToken,
    isAuthenticated: user !== null && accessToken !== null,
    isAdmin: user?.role === 'ADMIN',
    isInitializing,
    login,
    register,
    logout,
    invalidateSession,
    handleAuthenticatedRequestFailure,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
