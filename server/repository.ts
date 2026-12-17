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
} from '../src/types/index.ts';
import type { ServerUserRecord } from './security.ts';

export interface ActiveSession {
  sid: string;
  userId: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  rememberMe: boolean;
}

export interface IDirectoryRepository {
  init(): Promise<void>;
  getMode(): 'postgres' | 'memory';

  getBootstrapEmail(): string;
  needsBootstrap(): Promise<boolean>;
  claimBootstrapSuperAdmin(fullName: string, passwordHash: string): Promise<ServerUserRecord>;

  // Sessions
  createSession(session: ActiveSession): Promise<void>;
  getSession(sid: string): Promise<ActiveSession | null>;
  touchSession(sid: string, lastActivityAt: number): Promise<void>;
  deleteSession(sid: string): Promise<void>;
  revokeUserSessions(userId: string): Promise<void>;

  // Users
  getUsers(): Promise<ServerUserRecord[]>;
  getUserById(id: string): Promise<ServerUserRecord | null>;
  getUserByEmail(email: string): Promise<ServerUserRecord | null>;
  createUser(user: ServerUserRecord): Promise<ServerUserRecord>;
  updateUser(id: string, user: ServerUserRecord): Promise<ServerUserRecord>;
  deleteUser(id: string): Promise<void>;
  updateUserLastLogin(id: string, isoTime: string): Promise<void>;

  // Password reset requests
  getPasswordResetRequests(): Promise<PasswordResetRequest[]>;
  createPasswordResetRequest(req: PasswordResetRequest): Promise<void>;
  resolvePasswordResetRequestsByEmail(email: string): Promise<void>;

  // Guild Council
  getGuildCouncil(includeInactive: boolean): Promise<GuildCouncilMember[]>;
  getGuildCouncilById(id: string): Promise<GuildCouncilMember | null>;
  createGuildMember(member: GuildCouncilMember): Promise<GuildCouncilMember>;
  updateGuildMember(id: string, member: GuildCouncilMember): Promise<GuildCouncilMember>;
  deleteGuildMember(id: string): Promise<GuildCouncilMember | null>;

  // Class Representatives
  getClassReps(includeInactive: boolean): Promise<ClassRepresentative[]>;
  getClassRepById(id: string): Promise<ClassRepresentative | null>;
  createClassRep(rep: ClassRepresentative): Promise<ClassRepresentative>;
  updateClassRep(id: string, rep: ClassRepresentative): Promise<ClassRepresentative>;
  deleteClassRep(id: string): Promise<ClassRepresentative | null>;

  // Academic Levels
  getAcademicLevels(): Promise<AcademicLevel[]>;
  getAcademicLevelById(id: string): Promise<AcademicLevel | null>;
  createAcademicLevel(level: AcademicLevel): Promise<AcademicLevel>;
  updateAcademicLevel(id: string, level: AcademicLevel): Promise<AcademicLevel>;
  deleteAcademicLevel(id: string): Promise<AcademicLevel | null>;

  // Responsibility Templates
  getResponsibilityTemplates(): Promise<ResponsibilityTemplate[]>;
  getResponsibilityTemplateById(id: string): Promise<ResponsibilityTemplate | null>;
  createResponsibilityTemplate(tpl: ResponsibilityTemplate): Promise<ResponsibilityTemplate>;
  updateResponsibilityTemplate(
    id: string,
    tpl: ResponsibilityTemplate,
  ): Promise<ResponsibilityTemplate>;
  deleteResponsibilityTemplate(id: string): Promise<ResponsibilityTemplate | null>;

  // Announcements
  getAnnouncements(includeInactive?: boolean): Promise<CampusAnnouncement[]>;
  createAnnouncement(ann: CampusAnnouncement): Promise<CampusAnnouncement>;
  deleteAnnouncement(id: string): Promise<CampusAnnouncement | null>;

  // Settings & Audit Logs
  getSettings(): Promise<SystemSettings>;
  updateSettings(settings: SystemSettings): Promise<SystemSettings>;
  getActivityLogs(): Promise<ActivityLog[]>;
  recordLog(params: {
    actor: Pick<User, 'id' | 'full_name' | 'email' | 'role'>;
    action: string;
    entity_type: string;
    entity_id: string;
    details: string;
  }): Promise<ActivityLog>;
}
