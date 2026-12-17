import type {
  AcademicLevel,
  ClassRepresentative,
  DashboardSummary,
  GlobalSearchResults,
  GuildCouncilMember,
  SystemSettings,
} from '../types/index.ts';
import { apiRequest } from './apiClient.ts';
import type { IDirectoryService } from './interfaces.ts';

/**
 * Directory Read Service.
 * Replace with Supabase table queries (protected by Row Level Security) when connecting production DB.
 */
class ServerDirectoryService implements IDirectoryService {
  getDashboardSummary(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/api/dashboard');
  }

  searchDirectory(query: string): Promise<GlobalSearchResults> {
    const encoded = encodeURIComponent(query);
    return apiRequest<GlobalSearchResults>(`/api/search?q=${encoded}`);
  }

  getGuildCouncil(includeInactive = false): Promise<GuildCouncilMember[]> {
    const suffix = includeInactive ? '?includeInactive=true' : '';
    return apiRequest<GuildCouncilMember[]>(`/api/guild-council${suffix}`);
  }

  getGuildCouncilMember(id: string): Promise<GuildCouncilMember> {
    return apiRequest<GuildCouncilMember>(`/api/guild-council/${encodeURIComponent(id)}`);
  }

  getClassReps(includeInactive = false): Promise<ClassRepresentative[]> {
    const suffix = includeInactive ? '?includeInactive=true' : '';
    return apiRequest<ClassRepresentative[]>(`/api/class-reps${suffix}`);
  }

  getClassRep(id: string): Promise<ClassRepresentative> {
    return apiRequest<ClassRepresentative>(`/api/class-reps/${encodeURIComponent(id)}`);
  }

  getAcademicLevels(): Promise<AcademicLevel[]> {
    return apiRequest<AcademicLevel[]>('/api/levels');
  }

  getSystemSettings(): Promise<SystemSettings> {
    return apiRequest<SystemSettings>('/api/settings');
  }
}

export const directoryService: IDirectoryService = new ServerDirectoryService();
