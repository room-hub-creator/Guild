import type {
  AcademicLevel,
  ActivityLog,
  CampusAnnouncement,
  ClassRepresentative,
  GuildCouncilMember,
  PasswordResetRequest,
  ResponsibilityTemplate,
  SystemSettings,
  User,
} from '../types/index.ts';
import { apiRequest } from './apiClient.ts';
import type { CreateUserPayload, IAdminService, UpdateUserPayload } from './interfaces.ts';

/**
 * Administration Service.
 * All mutations are enforced server-side by role-based access control and recorded in ActivityLogs.
 */
class ServerAdminService implements IAdminService {
  createGuildMember(
    data: Omit<GuildCouncilMember, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<GuildCouncilMember> {
    return apiRequest<GuildCouncilMember>('/api/guild-council', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateGuildMember(id: string, data: Partial<GuildCouncilMember>): Promise<GuildCouncilMember> {
    return apiRequest<GuildCouncilMember>(`/api/guild-council/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteGuildMember(id: string): Promise<void> {
    await apiRequest(`/api/guild-council/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  createClassRep(
    data: Omit<ClassRepresentative, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<ClassRepresentative> {
    return apiRequest<ClassRepresentative>('/api/class-reps', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateClassRep(id: string, data: Partial<ClassRepresentative>): Promise<ClassRepresentative> {
    return apiRequest<ClassRepresentative>(`/api/class-reps/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteClassRep(id: string): Promise<void> {
    await apiRequest(`/api/class-reps/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  getUsers(): Promise<User[]> {
    return apiRequest<User[]>('/api/users');
  }

  createUser(data: CreateUserPayload): Promise<User> {
    return apiRequest<User>('/api/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateUser(id: string, data: UpdateUserPayload): Promise<User> {
    return apiRequest<User>(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async resetUserPassword(id: string, newPassword: string): Promise<User> {
    const res = await apiRequest<{ success: boolean; user: User }>(
      `/api/users/${encodeURIComponent(id)}/reset-password`,
      {
        method: 'POST',
        body: JSON.stringify({ new_password: newPassword }),
      },
    );
    return res.user;
  }

  async deleteUser(id: string): Promise<void> {
    await apiRequest(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  getResetRequests(): Promise<PasswordResetRequest[]> {
    return apiRequest<PasswordResetRequest[]>('/api/reset-requests');
  }

  createAcademicLevel(data: Omit<AcademicLevel, 'id'>): Promise<AcademicLevel> {
    return apiRequest<AcademicLevel>('/api/levels', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateAcademicLevel(id: string, data: Partial<AcademicLevel>): Promise<AcademicLevel> {
    return apiRequest<AcademicLevel>(`/api/levels/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteAcademicLevel(id: string): Promise<void> {
    await apiRequest(`/api/levels/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  getResponsibilityTemplates(): Promise<ResponsibilityTemplate[]> {
    return apiRequest<ResponsibilityTemplate[]>('/api/responsibilities');
  }

  createResponsibilityTemplate(
    data: Omit<ResponsibilityTemplate, 'id' | 'updated_at'>,
  ): Promise<ResponsibilityTemplate> {
    return apiRequest<ResponsibilityTemplate>('/api/responsibilities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  updateResponsibilityTemplate(
    id: string,
    data: Partial<ResponsibilityTemplate>,
  ): Promise<ResponsibilityTemplate> {
    return apiRequest<ResponsibilityTemplate>(`/api/responsibilities/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteResponsibilityTemplate(id: string): Promise<void> {
    await apiRequest(`/api/responsibilities/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  getActivityLogs(): Promise<ActivityLog[]> {
    return apiRequest<ActivityLog[]>('/api/activity-logs');
  }

  updateSystemSettings(data: Partial<SystemSettings>): Promise<SystemSettings> {
    return apiRequest<SystemSettings>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  createAnnouncement(data: {
    title: string;
    summary: string;
    category: string;
  }): Promise<CampusAnnouncement> {
    return apiRequest<CampusAnnouncement>('/api/announcements', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteAnnouncement(id: string): Promise<void> {
    await apiRequest(`/api/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
}

export const adminService: IAdminService = new ServerAdminService();
