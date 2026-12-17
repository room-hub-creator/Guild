import crypto from 'node:crypto';
import {
  DEFAULT_SYSTEM_SETTINGS,
  INITIAL_ACADEMIC_LEVELS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CLASS_REPS,
  INITIAL_GUILD_COUNCIL,
  INITIAL_RESPONSIBILITY_TEMPLATES,
  INITIAL_USERS,
} from '../src/data/sampleData.ts';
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
import { hashPassword, type ServerUserRecord } from './security.ts';

export interface ActiveSession {
  sid: string;
  userId: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  rememberMe: boolean;
}

class DevelopmentDirectoryStore {
  users: ServerUserRecord[];
  guildCouncil: GuildCouncilMember[];
  classReps: ClassRepresentative[];
  academicLevels: AcademicLevel[];
  responsibilityTemplates: ResponsibilityTemplate[];
  announcements: CampusAnnouncement[];
  activityLogs: ActivityLog[];
  passwordResetRequests: PasswordResetRequest[];
  settings: SystemSettings;
  sessions: Map<string, ActiveSession>;
  bootstrapClaimed: boolean;
  bootstrapEmail: string;

  constructor() {
    this.settings = { ...DEFAULT_SYSTEM_SETTINGS };
    this.guildCouncil = INITIAL_GUILD_COUNCIL.map((m) => ({
      ...m,
      responsibilities: [...m.responsibilities],
      specific_duties: [...m.specific_duties],
    }));
    this.classReps = INITIAL_CLASS_REPS.map((r) => ({
      ...r,
      responsibilities: [...r.responsibilities],
    }));
    this.academicLevels = INITIAL_ACADEMIC_LEVELS.map((l) => ({
      ...l,
      programmes: [...l.programmes],
    }));
    this.responsibilityTemplates = INITIAL_RESPONSIBILITY_TEMPLATES.map((t) => ({
      ...t,
      items: [...t.items],
    }));
    this.announcements = INITIAL_ANNOUNCEMENTS.map((a) => ({ ...a }));
    this.passwordResetRequests = [];
    this.sessions = new Map();

    const envEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    this.bootstrapEmail = envEmail || 'superadmin@ur.ac.rw';
    const envPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();

    this.users = INITIAL_USERS.map((u) => {
      if (u.role === 'SUPER_ADMIN') {
        const email = this.bootstrapEmail;
        return {
          ...u,
          email,
          password_hash: envPassword ? hashPassword(envPassword) : null,
          has_password_set: Boolean(envPassword),
        };
      }
      return {
        ...u,
        password_hash: null,
        has_password_set: false,
      };
    });

    this.bootstrapClaimed = Boolean(envPassword);

    this.activityLogs = [
      {
        id: 'log-init-01',
        user_id: 'usr-super-01',
        actor_name: 'System Initialization',
        actor_email: this.bootstrapEmail,
        actor_role: 'SUPER_ADMIN',
        action: 'SYSTEM_INITIALIZED',
        entity_type: 'SystemSettings',
        entity_id: 'settings-global',
        details: 'Initialized URSU Rukara Campus Digital Directory (2026–2027) development dataset.',
        timestamp: new Date().toISOString(),
      },
    ];
  }

  needsBootstrap(): boolean {
    if (process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim()) {
      return false;
    }
    const superAdmin = this.users.find((u) => u.role === 'SUPER_ADMIN');
    return !this.bootstrapClaimed && (!superAdmin || !superAdmin.password_hash);
  }

  recordLog(params: {
    actor: Pick<User, 'id' | 'full_name' | 'email' | 'role'>;
    action: string;
    entity_type: string;
    entity_id: string;
    details: string;
  }): ActivityLog {
    const entry: ActivityLog = {
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      user_id: params.actor.id,
      actor_name: params.actor.full_name,
      actor_email: params.actor.email,
      actor_role: params.actor.role,
      action: params.action,
      entity_type: params.entity_type,
      entity_id: params.entity_id,
      details: params.details,
      timestamp: new Date().toISOString(),
    };
    this.activityLogs.unshift(entry);
    if (this.activityLogs.length > 500) {
      this.activityLogs.length = 500;
    }
    return entry;
  }

  revokeUserSessions(userId: string): void {
    for (const [sid, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(sid);
      }
    }
  }
}

export const directoryStore = new DevelopmentDirectoryStore();
