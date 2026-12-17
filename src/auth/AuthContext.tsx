import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useInactivityLogout } from '../hooks/useInactivityLogout.ts';
import { setAuthToken, setUnauthorizedHandler } from '../services/apiClient.ts';
import { authService } from '../services/authService.ts';
import type { BootstrapClaimPayload, LoginCredentials } from '../services/interfaces.ts';
import type { User, UserRole } from '../types/index.ts';

const REMEMBERED_EMAIL_KEY = 'ursu_rukara_remembered_email';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  inactivityTimeoutMinutes: number;
  sessionNotice: string | null;
  rememberedEmail: string;
  login: (credentials: LoginCredentials) => Promise<void>;
  claimSuperAdmin: (payload: BootstrapClaimPayload) => Promise<void>;
  logout: (reason?: string) => Promise<void>;
  clearSessionNotice: () => void;
  updateInactivityTimeout: (minutes: number) => void;
  hasRole: (roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [inactivityTimeoutMinutes, setInactivityTimeoutMinutes] = useState<number>(30);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [rememberedEmail, setRememberedEmail] = useState<string>(() => {
    try {
      return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });

  const clearClientSession = useCallback((notice?: string) => {
    setAuthToken(null);
    setUser(null);
    if (notice) {
      setSessionNotice(notice);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearClientSession('Your session expired or was revoked. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearClientSession]);

  const logout = useCallback(
    async (reason?: string) => {
      try {
        if (user) {
          await authService.logout();
        }
      } catch {
        // Ignore network errors when clearing session
      } finally {
        clearClientSession(reason);
      }
    },
    [user, clearClientSession],
  );

  useInactivityLogout({
    enabled: Boolean(user),
    timeoutMinutes: inactivityTimeoutMinutes,
    onTimeout: () => {
      void logout(
        `Signed out automatically after ${inactivityTimeoutMinutes} minutes of inactivity.`,
      );
    },
  });

  const login = useCallback(async (credentials: LoginCredentials) => {
    const session = await authService.login(credentials);
    setAuthToken(session.token);
    setUser(session.user);
    setInactivityTimeoutMinutes(session.inactivity_timeout_minutes);
    setSessionNotice(null);

    try {
      if (credentials.remember_me) {
        window.localStorage.setItem(REMEMBERED_EMAIL_KEY, credentials.email.trim());
        setRememberedEmail(credentials.email.trim());
      } else {
        window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        setRememberedEmail('');
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const claimSuperAdmin = useCallback(async (payload: BootstrapClaimPayload) => {
    const session = await authService.claimSuperAdmin(payload);
    setAuthToken(session.token);
    setUser(session.user);
    setInactivityTimeoutMinutes(session.inactivity_timeout_minutes);
    setSessionNotice(null);
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  const hasRole = useCallback(
    (roles: UserRole[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN',
      isSuperAdmin: user?.role === 'SUPER_ADMIN',
      inactivityTimeoutMinutes,
      sessionNotice,
      rememberedEmail,
      login,
      claimSuperAdmin,
      logout,
      clearSessionNotice,
      updateInactivityTimeout: setInactivityTimeoutMinutes,
      hasRole,
    }),
    [
      user,
      inactivityTimeoutMinutes,
      sessionNotice,
      rememberedEmail,
      login,
      claimSuperAdmin,
      logout,
      clearSessionNotice,
      hasRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
