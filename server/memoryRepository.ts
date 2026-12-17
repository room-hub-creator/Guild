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
import type { ActiveSession, IDirectoryRepository } from './repository.ts';
import type { ServerUserRecord } from './security.ts';
import { directoryStore } from './store.ts';

export class MemoryDirectoryRepository implements IDirectoryRepository {
  async init(): Promise<void> {}

  getMode(): 'postgres' | 'memory' {
    return 'memory';
  }

  getBootstrapEmail(): string {
    return directoryStore.bootstrapEmail;
  }

  async needsBootstrap(): Promise<boolean> {
    return directoryStore.needsBootstrap();
  }

  async claimBootstrapSuperAdmin(
    fullName: string,
    passwordHash: string,
  ): Promise<ServerUserRecord> {
    const superAdmin = directoryStore.users.find((u) => u.role === 'SUPER_ADMIN');
    if (!superAdmin) {
      throw new Error('Super Admin record missing.');
    }
    if (fullName.length >= 2) {
      superAdmin.full_name = fullName;
    }
    superAdmin.password_hash = passwordHash;
    superAdmin.has_password_set = true;
    superAdmin.last_login_at = new Date().toISOString();
    superAdmin.updated_at = new Date().toISOString();
    directoryStore.bootstrapClaimed = true;
    return superAdmin;
  }

  async createSession(session: ActiveSession): Promise<void> {
    directoryStore.sessions.set(session.sid, session);
  }

  async getSession(sid: string): Promise<ActiveSession | null> {
    return directoryStore.sessions.get(sid) || null;
  }

  async touchSession(sid: string, lastActivityAt: number): Promise<void> {
    const session = directoryStore.sessions.get(sid);
    if (session) {
      session.lastActivityAt = lastActivityAt;
    }
  }

  async deleteSession(sid: string): Promise<void> {
    directoryStore.sessions.delete(sid);
  }

  async revokeUserSessions(userId: string): Promise<void> {
    directoryStore.revokeUserSessions(userId);
  }

  async getUsers(): Promise<ServerUserRecord[]> {
    return directoryStore.users;
  }

  async getUserById(id: string): Promise<ServerUserRecord | null> {
    return directoryStore.users.find((u) => u.id === id) || null;
  }

  async getUserByEmail(email: string): Promise<ServerUserRecord | null> {
    const lower = email.toLowerCase();
    return directoryStore.users.find((u) => u.email.toLowerCase() === lower) || null;
  }

  async createUser(user: ServerUserRecord): Promise<ServerUserRecord> {
    directoryStore.users.unshift(user);
    return user;
  }

  async updateUser(id: string, user: ServerUserRecord): Promise<ServerUserRecord> {
    const idx = directoryStore.users.findIndex((u) => u.id === id);
    if (idx !== -1) {
      directoryStore.users[idx] = user;
    }
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    const idx = directoryStore.users.findIndex((u) => u.id === id);
    if (idx !== -1) {
      directoryStore.users.splice(idx, 1);
    }
  }

  async updateUserLastLogin(id: string, isoTime: string): Promise<void> {
    const user = directoryStore.users.find((u) => u.id === id);
    if (user) {
      user.last_login_at = isoTime;
    }
  }

  async getPasswordResetRequests(): Promise<PasswordResetRequest[]> {
    return directoryStore.passwordResetRequests;
  }

  async createPasswordResetRequest(req: PasswordResetRequest): Promise<void> {
    const exists = directoryStore.passwordResetRequests.some(
      (r) => r.email === req.email && r.status === 'pending',
    );
    if (!exists) {
      directoryStore.passwordResetRequests.unshift(req);
    }
  }

  async resolvePasswordResetRequestsByEmail(email: string): Promise<void> {
    const lower = email.toLowerCase();
    for (const item of directoryStore.passwordResetRequests) {
      if (item.email.toLowerCase() === lower) {
        item.status = 'resolved';
      }
    }
  }

  async getGuildCouncil(includeInactive: boolean): Promise<GuildCouncilMember[]> {
    return includeInactive
      ? directoryStore.guildCouncil
      : directoryStore.guildCouncil.filter((m) => m.status === 'active');
  }

  async getGuildCouncilById(id: string): Promise<GuildCouncilMember | null> {
    return directoryStore.guildCouncil.find((m) => m.id === id) || null;
  }

  async createGuildMember(member: GuildCouncilMember): Promise<GuildCouncilMember> {
    directoryStore.guildCouncil.unshift(member);
    return member;
  }

  async updateGuildMember(id: string, member: GuildCouncilMember): Promise<GuildCouncilMember> {
    const idx = directoryStore.guildCouncil.findIndex((m) => m.id === id);
    if (idx !== -1) {
      directoryStore.guildCouncil[idx] = member;
    }
    return member;
  }

  async deleteGuildMember(id: string): Promise<GuildCouncilMember | null> {
    const idx = directoryStore.guildCouncil.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    const [removed] = directoryStore.guildCouncil.splice(idx, 1);
    return removed;
  }

  async getClassReps(includeInactive: boolean): Promise<ClassRepresentative[]> {
    return includeInactive
      ? directoryStore.classReps
      : directoryStore.classReps.filter((r) => r.status === 'active');
  }

  async getClassRepById(id: string): Promise<ClassRepresentative | null> {
    return directoryStore.classReps.find((r) => r.id === id) || null;
  }

  async createClassRep(rep: ClassRepresentative): Promise<ClassRepresentative> {
    directoryStore.classReps.unshift(rep);
    return rep;
  }

  async updateClassRep(id: string, rep: ClassRepresentative): Promise<ClassRepresentative> {
    const idx = directoryStore.classReps.findIndex((r) => r.id === id);
    if (idx !== -1) {
      directoryStore.classReps[idx] = rep;
    }
    return rep;
  }

  async deleteClassRep(id: string): Promise<ClassRepresentative | null> {
    const idx = directoryStore.classReps.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const [removed] = directoryStore.classReps.splice(idx, 1);
    return removed;
  }

  async getAcademicLevels(): Promise<AcademicLevel[]> {
    return directoryStore.academicLevels;
  }

  async getAcademicLevelById(id: string): Promise<AcademicLevel | null> {
    return directoryStore.academicLevels.find((l) => l.id === id) || null;
  }

  async createAcademicLevel(level: AcademicLevel): Promise<AcademicLevel> {
    directoryStore.academicLevels.push(level);
    return level;
  }

  async updateAcademicLevel(id: string, level: AcademicLevel): Promise<AcademicLevel> {
    const idx = directoryStore.academicLevels.findIndex((l) => l.id === id);
    if (idx !== -1) {
      directoryStore.academicLevels[idx] = level;
    }
    return level;
  }

  async deleteAcademicLevel(id: string): Promise<AcademicLevel | null> {
    const idx = directoryStore.academicLevels.findIndex((l) => l.id === id);
    if (idx === -1) return null;
    const [removed] = directoryStore.academicLevels.splice(idx, 1);
    return removed;
  }

  async getResponsibilityTemplates(): Promise<ResponsibilityTemplate[]> {
    return directoryStore.responsibilityTemplates;
  }

  async getResponsibilityTemplateById(id: string): Promise<ResponsibilityTemplate | null> {
    return directoryStore.responsibilityTemplates.find((t) => t.id === id) || null;
  }

  async createResponsibilityTemplate(
    tpl: ResponsibilityTemplate,
  ): Promise<ResponsibilityTemplate> {
    directoryStore.responsibilityTemplates.unshift(tpl);
    return tpl;
  }

  async updateResponsibilityTemplate(
    id: string,
    tpl: ResponsibilityTemplate,
  ): Promise<ResponsibilityTemplate> {
    const idx = directoryStore.responsibilityTemplates.findIndex((t) => t.id === id);
    if (idx !== -1) {
      directoryStore.responsibilityTemplates[idx] = tpl;
    }
    return tpl;
  }

  async deleteResponsibilityTemplate(id: string): Promise<ResponsibilityTemplate | null> {
    const idx = directoryStore.responsibilityTemplates.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const [removed] = directoryStore.responsibilityTemplates.splice(idx, 1);
    return removed;
  }

  async getAnnouncements(includeInactive = false): Promise<CampusAnnouncement[]> {
    return includeInactive
      ? directoryStore.announcements
      : directoryStore.announcements.filter((a) => a.status === 'active');
  }

  async createAnnouncement(ann: CampusAnnouncement): Promise<CampusAnnouncement> {
    directoryStore.announcements.unshift(ann);
    return ann;
  }

  async deleteAnnouncement(id: string): Promise<CampusAnnouncement | null> {
    const idx = directoryStore.announcements.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const [removed] = directoryStore.announcements.splice(idx, 1);
    return removed;
  }

  async getSettings(): Promise<SystemSettings> {
    return directoryStore.settings;
  }

  async updateSettings(settings: SystemSettings): Promise<SystemSettings> {
    directoryStore.settings = settings;
    return settings;
  }

  async getActivityLogs(): Promise<ActivityLog[]> {
    return directoryStore.activityLogs;
  }

  async recordLog(params: {
    actor: Pick<User, 'id' | 'full_name' | 'email' | 'role'>;
    action: string;
    entity_type: string;
    entity_id: string;
    details: string;
  }): Promise<ActivityLog> {
    return directoryStore.recordLog(params);
  }
}
