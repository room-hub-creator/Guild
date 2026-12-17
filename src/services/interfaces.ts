import type {
  AcademicLevel,
  ActivityLog,
  AuthSession,
  BootstrapStatus,
  CampusAnnouncement,
  ClassRepresentative,
  DashboardSummary,
  GlobalSearchResults,
  GuildCouncilMember,
  PasswordResetRequest,
  ResponsibilityTemplate,
  SystemSettings,
  User,
  UserRole,
} from '../types/index.ts';

export interface LoginCredentials {
  email: string;
  password: string;
  remember_me: boolean;
}

export interface BootstrapClaimPayload {
  full_name: string;
  password: string;
}

export interface CreateUserPayload {
  full_name: string;
  email: string;
  password: string;
  role: UserRole;
  status: 'active' | 'inactive';
  department?: string;
}

export interface UpdateUserPayload {
  full_name?: string;
  email?: string;
  role?: UserRole;
  status?: 'active' | 'inactive';
  department?: string;
}

export interface IAuthService {
  getBootstrapStatus(): Promise<BootstrapStatus>;
  claimSuperAdmin(payload: BootstrapClaimPayload): Promise<AuthSession>;
  login(credentials: LoginCredentials): Promise<AuthSession>;
  requestPasswordReset(email: string): Promise<{ message: string }>;
  logout(): Promise<void>;
  getCurrentSessionUser(): Promise<{ user: User; inactivity_timeout_minutes: number }>;
  pingSession(): Promise<void>;
}

export interface IDirectoryService {
  getDashboardSummary(): Promise<DashboardSummary>;
  searchDirectory(query: string): Promise<GlobalSearchResults>;
  getGuildCouncil(includeInactive?: boolean): Promise<GuildCouncilMember[]>;
  getGuildCouncilMember(id: string): Promise<GuildCouncilMember>;
  getClassReps(includeInactive?: boolean): Promise<ClassRepresentative[]>;
  getClassRep(id: string): Promise<ClassRepresentative>;
  getAcademicLevels(): Promise<AcademicLevel[]>;
  getSystemSettings(): Promise<SystemSettings>;
}

export interface IAdminService {
  createGuildMember(
    data: Omit<GuildCouncilMember, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<GuildCouncilMember>;
  updateGuildMember(
    id: string,
    data: Partial<GuildCouncilMember>,
  ): Promise<GuildCouncilMember>;
  deleteGuildMember(id: string): Promise<void>;

  createClassRep(
    data: Omit<ClassRepresentative, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<ClassRepresentative>;
  updateClassRep(
    id: string,
    data: Partial<ClassRepresentative>,
  ): Promise<ClassRepresentative>;
  deleteClassRep(id: string): Promise<void>;

  getUsers(): Promise<User[]>;
  createUser(data: CreateUserPayload): Promise<User>;
  updateUser(id: string, data: UpdateUserPayload): Promise<User>;
  resetUserPassword(id: string, newPassword: string): Promise<User>;
  deleteUser(id: string): Promise<void>;
  getResetRequests(): Promise<PasswordResetRequest[]>;

  createAcademicLevel(data: Omit<AcademicLevel, 'id'>): Promise<AcademicLevel>;
  updateAcademicLevel(id: string, data: Partial<AcademicLevel>): Promise<AcademicLevel>;
  deleteAcademicLevel(id: string): Promise<void>;

  getResponsibilityTemplates(): Promise<ResponsibilityTemplate[]>;
  createResponsibilityTemplate(
    data: Omit<ResponsibilityTemplate, 'id' | 'updated_at'>,
  ): Promise<ResponsibilityTemplate>;
  updateResponsibilityTemplate(
    id: string,
    data: Partial<ResponsibilityTemplate>,
  ): Promise<ResponsibilityTemplate>;
  deleteResponsibilityTemplate(id: string): Promise<void>;

  getActivityLogs(): Promise<ActivityLog[]>;
  updateSystemSettings(data: Partial<SystemSettings>): Promise<SystemSettings>;

  createAnnouncement(data: {
    title: string;
    summary: string;
    category: string;
  }): Promise<CampusAnnouncement>;
  deleteAnnouncement(id: string): Promise<void>;
}
