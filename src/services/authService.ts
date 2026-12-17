import type { AuthSession, BootstrapStatus, User } from '../types/index.ts';
import { apiRequest } from './apiClient.ts';
import type { BootstrapClaimPayload, IAuthService, LoginCredentials } from './interfaces.ts';

/**
 * Authentication Service (Development Server Adapter).
 * When migrating to Supabase Auth, replace these calls with supabase.auth.signInWithPassword,
 * supabase.auth.signOut, and a backend user-role profile lookup.
 */
class ServerAuthService implements IAuthService {
  getBootstrapStatus(): Promise<BootstrapStatus> {
    return apiRequest<BootstrapStatus>('/api/auth/bootstrap-status', {}, true);
  }

  claimSuperAdmin(payload: BootstrapClaimPayload): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/api/auth/bootstrap',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true,
    );
  }

  login(credentials: LoginCredentials): Promise<AuthSession> {
    return apiRequest<AuthSession>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(credentials),
      },
      true,
    );
  }

  requestPasswordReset(email: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
      true,
    );
  }

  logout(): Promise<void> {
    return apiRequest<void>('/api/auth/logout', { method: 'POST' }, true);
  }

  getCurrentSessionUser(): Promise<{ user: User; inactivity_timeout_minutes: number }> {
    return apiRequest<{ user: User; inactivity_timeout_minutes: number }>('/api/auth/me');
  }

  async pingSession(): Promise<void> {
    await apiRequest<{ ok: boolean }>('/api/auth/ping', { method: 'POST' });
  }
}

export const authService: IAuthService = new ServerAuthService();
