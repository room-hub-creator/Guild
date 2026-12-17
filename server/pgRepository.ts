import crypto from 'node:crypto';
import pg from 'pg';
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
import type { ActiveSession, IDirectoryRepository } from './repository.ts';
import { hashPassword, type ServerUserRecord } from './security.ts';

const { Pool } = pg;

export class PostgresDirectoryRepository implements IDirectoryRepository {
  private pool: pg.Pool;
  private bootstrapEmail: string;

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes('sslmode=require') ? { rejectUnauthorized: true } : undefined,
      max: 10,
      idleTimeoutMillis: 30000,
    });
    const envEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    this.bootstrapEmail = envEmail || 'superadmin@ur.ac.rw';
  }

  getMode(): 'postgres' | 'memory' {
    return 'postgres';
  }

  getBootstrapEmail(): string {
    return this.bootstrapEmail;
  }

  async init(): Promise<void> {
    await this.pool.query(`
      create table if not exists dir_users (
        id text primary key,
        full_name text not null,
        email text not null unique,
        password_hash text,
        role text not null check (role in ('SUPER_ADMIN', 'ADMIN', 'AUTHENTICATED_USER')),
        status text not null default 'active' check (status in ('active', 'inactive')),
        department text,
        last_login_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );

      create table if not exists dir_sessions (
        sid text primary key,
        user_id text not null references dir_users(id) on delete cascade,
        created_at bigint not null,
        last_activity_at bigint not null,
        expires_at bigint not null,
        remember_me boolean not null default false
      );

      create table if not exists dir_academic_levels (
        id text primary key,
        level_code text not null check (level_code in ('L1', 'L2', 'L3', 'L4')),
        level_name text not null,
        academic_year text not null,
        programmes jsonb not null default '[]'::jsonb,
        status text not null default 'active' check (status in ('active', 'inactive'))
      );

      create table if not exists dir_guild_council (
        id text primary key,
        full_name text not null,
        position text not null,
        photo_url text not null default '',
        gender text,
        phone text not null,
        email text not null,
        office_number text not null,
        office_location text not null,
        department text,
        biography text not null default '',
        responsibilities jsonb not null default '[]'::jsonb,
        specific_duties jsonb not null default '[]'::jsonb,
        working_hours text,
        academic_year text not null,
        date_appointed text not null,
        status text not null default 'active' check (status in ('active', 'inactive')),
        is_sample_data boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );

      create table if not exists dir_class_reps (
        id text primary key,
        full_name text not null,
        level text not null check (level in ('L1', 'L2', 'L3', 'L4')),
        programme text not null,
        class_group text not null,
        photo_url text not null default '',
        phone text not null,
        email text not null,
        office_number text,
        biography text not null default '',
        responsibilities jsonb not null default '[]'::jsonb,
        academic_year text not null,
        status text not null default 'active' check (status in ('active', 'inactive')),
        is_sample_data boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );

      create table if not exists dir_responsibility_templates (
        id text primary key,
        title text not null,
        category text not null check (category in ('guild_council', 'class_representative')),
        target_role_or_level text not null,
        items jsonb not null default '[]'::jsonb,
        updated_at timestamptz not null default now()
      );

      create table if not exists dir_announcements (
        id text primary key,
        title text not null,
        summary text not null,
        category text not null,
        published_at text not null,
        author_name text not null,
        status text not null default 'active' check (status in ('active', 'inactive'))
      );

      create table if not exists dir_activity_logs (
        id text primary key,
        user_id text,
        actor_name text not null,
        actor_email text not null,
        actor_role text not null,
        action text not null,
        entity_type text not null,
        entity_id text not null,
        details text not null,
        timestamp timestamptz not null default now()
      );

      create table if not exists dir_system_settings (
        id text primary key,
        campus_name text not null,
        institution_name text not null,
        academic_year text not null,
        inactivity_timeout_minutes integer not null,
        show_sample_data_notice boolean not null default true,
        support_email text not null,
        guild_office_location text not null
      );

      create table if not exists dir_password_reset_requests (
        id text primary key,
        email text not null,
        requested_at timestamptz not null default now(),
        status text not null default 'pending' check (status in ('pending', 'resolved'))
      );
    `);

    await this.seedIfEmpty();

    const envPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
    if (envPassword) {
      await this.pool.query(
        `update dir_users set password_hash = $1, email = $2, updated_at = now() where role = 'SUPER_ADMIN' and id = 'usr-super-01'`,
        [hashPassword(envPassword), this.bootstrapEmail],
      );
    }
  }

  private async seedIfEmpty(): Promise<void> {
    const userCount = await this.pool.query<{ count: string }>('select count(*) from dir_users');
    if (Number(userCount.rows[0]?.count || '0') === 0) {
      const envPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
      for (const u of INITIAL_USERS) {
        const isSuper = u.role === 'SUPER_ADMIN';
        await this.pool.query(
          `insert into dir_users (id, full_name, email, password_hash, role, status, department, created_at, updated_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $8)
           on conflict (id) do nothing`,
          [
            u.id,
            u.full_name,
            isSuper ? this.bootstrapEmail : u.email,
            isSuper && envPassword ? hashPassword(envPassword) : null,
            u.role,
            u.status,
            u.department || null,
            u.created_at,
          ],
        );
      }
    }

    const settingsCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_system_settings',
    );
    if (Number(settingsCount.rows[0]?.count || '0') === 0) {
      const s = DEFAULT_SYSTEM_SETTINGS;
      await this.pool.query(
        `insert into dir_system_settings (id, campus_name, institution_name, academic_year, inactivity_timeout_minutes, show_sample_data_notice, support_email, guild_office_location)
         values ('global', $1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing`,
        [
          s.campus_name,
          s.institution_name,
          s.academic_year,
          s.inactivity_timeout_minutes,
          s.show_sample_data_notice,
          s.support_email,
          s.guild_office_location,
        ],
      );
    }

    const levelCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_academic_levels',
    );
    if (Number(levelCount.rows[0]?.count || '0') === 0) {
      for (const l of INITIAL_ACADEMIC_LEVELS) {
        await this.pool.query(
          `insert into dir_academic_levels (id, level_code, level_name, academic_year, programmes, status)
           values ($1, $2, $3, $4, $5::jsonb, $6) on conflict (id) do nothing`,
          [l.id, l.level_code, l.level_name, l.academic_year, JSON.stringify(l.programmes), l.status],
        );
      }
    }

    const guildCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_guild_council',
    );
    if (Number(guildCount.rows[0]?.count || '0') === 0) {
      for (const m of INITIAL_GUILD_COUNCIL) {
        await this.pool.query(
          `insert into dir_guild_council (id, full_name, position, photo_url, gender, phone, email, office_number, office_location, department, biography, responsibilities, specific_duties, working_hours, academic_year, date_appointed, status, is_sample_data, created_at, updated_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14, $15, $16, $17, $18, $19, $20)
           on conflict (id) do nothing`,
          [
            m.id,
            m.full_name,
            m.position,
            m.photo_url,
            m.gender || null,
            m.phone,
            m.email,
            m.office_number,
            m.office_location,
            m.department || null,
            m.biography,
            JSON.stringify(m.responsibilities),
            JSON.stringify(m.specific_duties),
            m.working_hours || null,
            m.academic_year,
            m.date_appointed,
            m.status,
            Boolean(m.is_sample_data),
            m.created_at,
            m.updated_at,
          ],
        );
      }
    }

    const repCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_class_reps',
    );
    if (Number(repCount.rows[0]?.count || '0') === 0) {
      for (const r of INITIAL_CLASS_REPS) {
        await this.pool.query(
          `insert into dir_class_reps (id, full_name, level, programme, class_group, photo_url, phone, email, office_number, biography, responsibilities, academic_year, status, is_sample_data, created_at, updated_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, $15, $16)
           on conflict (id) do nothing`,
          [
            r.id,
            r.full_name,
            r.level,
            r.programme,
            r.class_group,
            r.photo_url,
            r.phone,
            r.email,
            r.office_number || null,
            r.biography,
            JSON.stringify(r.responsibilities),
            r.academic_year,
            r.status,
            Boolean(r.is_sample_data),
            r.created_at,
            r.updated_at,
          ],
        );
      }
    }

    const tplCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_responsibility_templates',
    );
    if (Number(tplCount.rows[0]?.count || '0') === 0) {
      for (const t of INITIAL_RESPONSIBILITY_TEMPLATES) {
        await this.pool.query(
          `insert into dir_responsibility_templates (id, title, category, target_role_or_level, items, updated_at)
           values ($1, $2, $3, $4, $5::jsonb, $6) on conflict (id) do nothing`,
          [t.id, t.title, t.category, t.target_role_or_level, JSON.stringify(t.items), t.updated_at],
        );
      }
    }

    const annCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_announcements',
    );
    if (Number(annCount.rows[0]?.count || '0') === 0) {
      for (const a of INITIAL_ANNOUNCEMENTS) {
        await this.pool.query(
          `insert into dir_announcements (id, title, summary, category, published_at, author_name, status)
           values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing`,
          [a.id, a.title, a.summary, a.category, a.published_at, a.author_name, a.status],
        );
      }
    }

    const logCount = await this.pool.query<{ count: string }>(
      'select count(*) from dir_activity_logs',
    );
    if (Number(logCount.rows[0]?.count || '0') === 0) {
      await this.pool.query(
        `insert into dir_activity_logs (id, user_id, actor_name, actor_email, actor_role, action, entity_type, entity_id, details, timestamp)
         values ('log-init-01', 'usr-super-01', 'System Initialization', $1, 'SUPER_ADMIN', 'SYSTEM_INITIALIZED', 'SystemSettings', 'settings-global', 'Initialized PostgreSQL schema and URSU Rukara Campus 2026–2027 dataset.', now())
         on conflict (id) do nothing`,
        [this.bootstrapEmail],
      );
    }
  }

  private mapUser(row: Record<string, unknown>): ServerUserRecord {
    return {
      id: String(row.id),
      full_name: String(row.full_name),
      email: String(row.email),
      password_hash: row.password_hash ? String(row.password_hash) : null,
      role: row.role as ServerUserRecord['role'],
      status: row.status as ServerUserRecord['status'],
      department: row.department ? String(row.department) : undefined,
      has_password_set: Boolean(row.password_hash),
      last_login_at: row.last_login_at ? new Date(String(row.last_login_at)).toISOString() : null,
      created_at: new Date(String(row.created_at)).toISOString(),
      updated_at: row.updated_at ? new Date(String(row.updated_at)).toISOString() : undefined,
    };
  }

  private mapGuild(row: Record<string, unknown>): GuildCouncilMember {
    return {
      id: String(row.id),
      full_name: String(row.full_name),
      position: String(row.position),
      photo_url: String(row.photo_url || ''),
      gender: row.gender ? String(row.gender) : undefined,
      phone: String(row.phone),
      email: String(row.email),
      office_number: String(row.office_number),
      office_location: String(row.office_location),
      department: row.department ? String(row.department) : undefined,
      biography: String(row.biography || ''),
      responsibilities: Array.isArray(row.responsibilities) ? (row.responsibilities as string[]) : [],
      specific_duties: Array.isArray(row.specific_duties) ? (row.specific_duties as string[]) : [],
      working_hours: row.working_hours ? String(row.working_hours) : undefined,
      academic_year: String(row.academic_year),
      date_appointed: String(row.date_appointed),
      status: row.status as GuildCouncilMember['status'],
      is_sample_data: Boolean(row.is_sample_data),
      created_at: new Date(String(row.created_at)).toISOString(),
      updated_at: new Date(String(row.updated_at)).toISOString(),
    };
  }

  private mapRep(row: Record<string, unknown>): ClassRepresentative {
    return {
      id: String(row.id),
      full_name: String(row.full_name),
      level: row.level as ClassRepresentative['level'],
      programme: String(row.programme),
      class_group: String(row.class_group),
      photo_url: String(row.photo_url || ''),
      phone: String(row.phone),
      email: String(row.email),
      office_number: row.office_number ? String(row.office_number) : undefined,
      biography: String(row.biography || ''),
      responsibilities: Array.isArray(row.responsibilities) ? (row.responsibilities as string[]) : [],
      academic_year: String(row.academic_year),
      status: row.status as ClassRepresentative['status'],
      is_sample_data: Boolean(row.is_sample_data),
      created_at: new Date(String(row.created_at)).toISOString(),
      updated_at: new Date(String(row.updated_at)).toISOString(),
    };
  }

  async needsBootstrap(): Promise<boolean> {
    if (process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim()) {
      return false;
    }
    const res = await this.pool.query<{ count: string }>(
      `select count(*) from dir_users where role = 'SUPER_ADMIN' and password_hash is not null`,
    );
    return Number(res.rows[0]?.count || '0') === 0;
  }

  async claimBootstrapSuperAdmin(
    fullName: string,
    passwordHash: string,
  ): Promise<ServerUserRecord> {
    const now = new Date().toISOString();
    const res = await this.pool.query(
      `update dir_users
       set full_name = coalesce(nullif($1, ''), full_name),
           password_hash = $2,
           last_login_at = $3,
           updated_at = $3
       where id = (
         select id from dir_users where role = 'SUPER_ADMIN' and password_hash is null limit 1
       )
       returning *`,
      [fullName.length >= 2 ? fullName : '', passwordHash, now],
    );
    if (res.rowCount === 0) {
      throw new Error('Initial Super Admin setup is already completed.');
    }
    return this.mapUser(res.rows[0]);
  }

  async createSession(session: ActiveSession): Promise<void> {
    await this.pool.query(
      `insert into dir_sessions (sid, user_id, created_at, last_activity_at, expires_at, remember_me)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        session.sid,
        session.userId,
        session.createdAt,
        session.lastActivityAt,
        session.expiresAt,
        session.rememberMe,
      ],
    );
  }

  async getSession(sid: string): Promise<ActiveSession | null> {
    const res = await this.pool.query('select * from dir_sessions where sid = $1', [sid]);
    if (res.rowCount === 0) return null;
    const row = res.rows[0];
    return {
      sid: String(row.sid),
      userId: String(row.user_id),
      createdAt: Number(row.created_at),
      lastActivityAt: Number(row.last_activity_at),
      expiresAt: Number(row.expires_at),
      rememberMe: Boolean(row.remember_me),
    };
  }

  async touchSession(sid: string, lastActivityAt: number): Promise<void> {
    await this.pool.query('update dir_sessions set last_activity_at = $1 where sid = $2', [
      lastActivityAt,
      sid,
    ]);
  }

  async deleteSession(sid: string): Promise<void> {
    await this.pool.query('delete from dir_sessions where sid = $1', [sid]);
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.pool.query('delete from dir_sessions where user_id = $1', [userId]);
  }

  async getUsers(): Promise<ServerUserRecord[]> {
    const res = await this.pool.query('select * from dir_users order by created_at desc');
    return res.rows.map((r) => this.mapUser(r));
  }

  async getUserById(id: string): Promise<ServerUserRecord | null> {
    const res = await this.pool.query('select * from dir_users where id = $1', [id]);
    return res.rowCount ? this.mapUser(res.rows[0]) : null;
  }

  async getUserByEmail(email: string): Promise<ServerUserRecord | null> {
    const res = await this.pool.query('select * from dir_users where lower(email) = lower($1)', [
      email,
    ]);
    return res.rowCount ? this.mapUser(res.rows[0]) : null;
  }

  async createUser(user: ServerUserRecord): Promise<ServerUserRecord> {
    const res = await this.pool.query(
      `insert into dir_users (id, full_name, email, password_hash, role, status, department, last_login_at, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning *`,
      [
        user.id,
        user.full_name,
        user.email,
        user.password_hash,
        user.role,
        user.status,
        user.department || null,
        user.last_login_at || null,
        user.created_at,
        user.updated_at || user.created_at,
      ],
    );
    return this.mapUser(res.rows[0]);
  }

  async updateUser(id: string, user: ServerUserRecord): Promise<ServerUserRecord> {
    const res = await this.pool.query(
      `update dir_users
       set full_name = $1, email = $2, password_hash = $3, role = $4, status = $5, department = $6, updated_at = $7
       where id = $8 returning *`,
      [
        user.full_name,
        user.email,
        user.password_hash,
        user.role,
        user.status,
        user.department || null,
        user.updated_at || new Date().toISOString(),
        id,
      ],
    );
    return this.mapUser(res.rows[0]);
  }

  async deleteUser(id: string): Promise<void> {
    await this.pool.query('delete from dir_users where id = $1', [id]);
  }

  async updateUserLastLogin(id: string, isoTime: string): Promise<void> {
    await this.pool.query('update dir_users set last_login_at = $1 where id = $2', [isoTime, id]);
  }

  async getPasswordResetRequests(): Promise<PasswordResetRequest[]> {
    const res = await this.pool.query(
      'select * from dir_password_reset_requests order by requested_at desc',
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      email: String(r.email),
      requested_at: new Date(String(r.requested_at)).toISOString(),
      status: r.status as PasswordResetRequest['status'],
    }));
  }

  async createPasswordResetRequest(req: PasswordResetRequest): Promise<void> {
    const existing = await this.pool.query(
      `select id from dir_password_reset_requests where lower(email) = lower($1) and status = 'pending' limit 1`,
      [req.email],
    );
    if (existing.rowCount === 0) {
      await this.pool.query(
        `insert into dir_password_reset_requests (id, email, requested_at, status) values ($1, $2, $3, $4)`,
        [req.id, req.email, req.requested_at, req.status],
      );
    }
  }

  async resolvePasswordResetRequestsByEmail(email: string): Promise<void> {
    await this.pool.query(
      `update dir_password_reset_requests set status = 'resolved' where lower(email) = lower($1)`,
      [email],
    );
  }

  async getGuildCouncil(includeInactive: boolean): Promise<GuildCouncilMember[]> {
    const res = includeInactive
      ? await this.pool.query('select * from dir_guild_council order by updated_at desc')
      : await this.pool.query(
          `select * from dir_guild_council where status = 'active' order by updated_at desc`,
        );
    return res.rows.map((r) => this.mapGuild(r));
  }

  async getGuildCouncilById(id: string): Promise<GuildCouncilMember | null> {
    const res = await this.pool.query('select * from dir_guild_council where id = $1', [id]);
    return res.rowCount ? this.mapGuild(res.rows[0]) : null;
  }

  async createGuildMember(m: GuildCouncilMember): Promise<GuildCouncilMember> {
    const res = await this.pool.query(
      `insert into dir_guild_council (id, full_name, position, photo_url, gender, phone, email, office_number, office_location, department, biography, responsibilities, specific_duties, working_hours, academic_year, date_appointed, status, is_sample_data, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14, $15, $16, $17, $18, $19, $20)
       returning *`,
      [
        m.id,
        m.full_name,
        m.position,
        m.photo_url,
        m.gender || null,
        m.phone,
        m.email,
        m.office_number,
        m.office_location,
        m.department || null,
        m.biography,
        JSON.stringify(m.responsibilities),
        JSON.stringify(m.specific_duties),
        m.working_hours || null,
        m.academic_year,
        m.date_appointed,
        m.status,
        Boolean(m.is_sample_data),
        m.created_at,
        m.updated_at,
      ],
    );
    return this.mapGuild(res.rows[0]);
  }

  async updateGuildMember(id: string, m: GuildCouncilMember): Promise<GuildCouncilMember> {
    const res = await this.pool.query(
      `update dir_guild_council
       set full_name = $1, position = $2, photo_url = $3, gender = $4, phone = $5, email = $6,
           office_number = $7, office_location = $8, department = $9, biography = $10,
           responsibilities = $11::jsonb, specific_duties = $12::jsonb, working_hours = $13,
           academic_year = $14, date_appointed = $15, status = $16, updated_at = $17
       where id = $18 returning *`,
      [
        m.full_name,
        m.position,
        m.photo_url,
        m.gender || null,
        m.phone,
        m.email,
        m.office_number,
        m.office_location,
        m.department || null,
        m.biography,
        JSON.stringify(m.responsibilities),
        JSON.stringify(m.specific_duties),
        m.working_hours || null,
        m.academic_year,
        m.date_appointed,
        m.status,
        m.updated_at,
        id,
      ],
    );
    return this.mapGuild(res.rows[0]);
  }

  async deleteGuildMember(id: string): Promise<GuildCouncilMember | null> {
    const res = await this.pool.query(
      'delete from dir_guild_council where id = $1 returning *',
      [id],
    );
    return res.rowCount ? this.mapGuild(res.rows[0]) : null;
  }

  async getClassReps(includeInactive: boolean): Promise<ClassRepresentative[]> {
    const res = includeInactive
      ? await this.pool.query('select * from dir_class_reps order by updated_at desc')
      : await this.pool.query(
          `select * from dir_class_reps where status = 'active' order by updated_at desc`,
        );
    return res.rows.map((r) => this.mapRep(r));
  }

  async getClassRepById(id: string): Promise<ClassRepresentative | null> {
    const res = await this.pool.query('select * from dir_class_reps where id = $1', [id]);
    return res.rowCount ? this.mapRep(res.rows[0]) : null;
  }

  async createClassRep(r: ClassRepresentative): Promise<ClassRepresentative> {
    const res = await this.pool.query(
      `insert into dir_class_reps (id, full_name, level, programme, class_group, photo_url, phone, email, office_number, biography, responsibilities, academic_year, status, is_sample_data, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, $15, $16)
       returning *`,
      [
        r.id,
        r.full_name,
        r.level,
        r.programme,
        r.class_group,
        r.photo_url,
        r.phone,
        r.email,
        r.office_number || null,
        r.biography,
        JSON.stringify(r.responsibilities),
        r.academic_year,
        r.status,
        Boolean(r.is_sample_data),
        r.created_at,
        r.updated_at,
      ],
    );
    return this.mapRep(res.rows[0]);
  }

  async updateClassRep(id: string, r: ClassRepresentative): Promise<ClassRepresentative> {
    const res = await this.pool.query(
      `update dir_class_reps
       set full_name = $1, level = $2, programme = $3, class_group = $4, photo_url = $5,
           phone = $6, email = $7, office_number = $8, biography = $9,
           responsibilities = $10::jsonb, academic_year = $11, status = $12, updated_at = $13
       where id = $14 returning *`,
      [
        r.full_name,
        r.level,
        r.programme,
        r.class_group,
        r.photo_url,
        r.phone,
        r.email,
        r.office_number || null,
        r.biography,
        JSON.stringify(r.responsibilities),
        r.academic_year,
        r.status,
        r.updated_at,
        id,
      ],
    );
    return this.mapRep(res.rows[0]);
  }

  async deleteClassRep(id: string): Promise<ClassRepresentative | null> {
    const res = await this.pool.query('delete from dir_class_reps where id = $1 returning *', [
      id,
    ]);
    return res.rowCount ? this.mapRep(res.rows[0]) : null;
  }

  async getAcademicLevels(): Promise<AcademicLevel[]> {
    const res = await this.pool.query(
      'select * from dir_academic_levels order by level_code asc',
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      level_code: row.level_code as AcademicLevel['level_code'],
      level_name: String(row.level_name),
      academic_year: String(row.academic_year),
      programmes: Array.isArray(row.programmes) ? (row.programmes as string[]) : [],
      status: row.status as AcademicLevel['status'],
    }));
  }

  async getAcademicLevelById(id: string): Promise<AcademicLevel | null> {
    const res = await this.pool.query('select * from dir_academic_levels where id = $1', [id]);
    if (!res.rowCount) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      level_code: row.level_code as AcademicLevel['level_code'],
      level_name: String(row.level_name),
      academic_year: String(row.academic_year),
      programmes: Array.isArray(row.programmes) ? (row.programmes as string[]) : [],
      status: row.status as AcademicLevel['status'],
    };
  }

  async createAcademicLevel(level: AcademicLevel): Promise<AcademicLevel> {
    await this.pool.query(
      `insert into dir_academic_levels (id, level_code, level_name, academic_year, programmes, status)
       values ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        level.id,
        level.level_code,
        level.level_name,
        level.academic_year,
        JSON.stringify(level.programmes),
        level.status,
      ],
    );
    return level;
  }

  async updateAcademicLevel(id: string, level: AcademicLevel): Promise<AcademicLevel> {
    await this.pool.query(
      `update dir_academic_levels
       set level_name = $1, academic_year = $2, programmes = $3::jsonb, status = $4
       where id = $5`,
      [level.level_name, level.academic_year, JSON.stringify(level.programmes), level.status, id],
    );
    return level;
  }

  async deleteAcademicLevel(id: string): Promise<AcademicLevel | null> {
    const existing = await this.getAcademicLevelById(id);
    if (!existing) return null;
    await this.pool.query('delete from dir_academic_levels where id = $1', [id]);
    return existing;
  }

  async getResponsibilityTemplates(): Promise<ResponsibilityTemplate[]> {
    const res = await this.pool.query(
      'select * from dir_responsibility_templates order by updated_at desc',
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      category: row.category as ResponsibilityTemplate['category'],
      target_role_or_level: String(row.target_role_or_level),
      items: Array.isArray(row.items) ? (row.items as string[]) : [],
      updated_at: new Date(String(row.updated_at)).toISOString(),
    }));
  }

  async getResponsibilityTemplateById(id: string): Promise<ResponsibilityTemplate | null> {
    const res = await this.pool.query('select * from dir_responsibility_templates where id = $1', [
      id,
    ]);
    if (!res.rowCount) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      title: String(row.title),
      category: row.category as ResponsibilityTemplate['category'],
      target_role_or_level: String(row.target_role_or_level),
      items: Array.isArray(row.items) ? (row.items as string[]) : [],
      updated_at: new Date(String(row.updated_at)).toISOString(),
    };
  }

  async createResponsibilityTemplate(
    tpl: ResponsibilityTemplate,
  ): Promise<ResponsibilityTemplate> {
    await this.pool.query(
      `insert into dir_responsibility_templates (id, title, category, target_role_or_level, items, updated_at)
       values ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        tpl.id,
        tpl.title,
        tpl.category,
        tpl.target_role_or_level,
        JSON.stringify(tpl.items),
        tpl.updated_at,
      ],
    );
    return tpl;
  }

  async updateResponsibilityTemplate(
    id: string,
    tpl: ResponsibilityTemplate,
  ): Promise<ResponsibilityTemplate> {
    await this.pool.query(
      `update dir_responsibility_templates
       set title = $1, target_role_or_level = $2, items = $3::jsonb, updated_at = $4
       where id = $5`,
      [tpl.title, tpl.target_role_or_level, JSON.stringify(tpl.items), tpl.updated_at, id],
    );
    return tpl;
  }

  async deleteResponsibilityTemplate(id: string): Promise<ResponsibilityTemplate | null> {
    const existing = await this.getResponsibilityTemplateById(id);
    if (!existing) return null;
    await this.pool.query('delete from dir_responsibility_templates where id = $1', [id]);
    return existing;
  }

  async getAnnouncements(includeInactive = false): Promise<CampusAnnouncement[]> {
    const res = includeInactive
      ? await this.pool.query('select * from dir_announcements order by published_at desc')
      : await this.pool.query(
          `select * from dir_announcements where status = 'active' order by published_at desc`,
        );
    return res.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      summary: String(row.summary),
      category: String(row.category),
      published_at: String(row.published_at),
      author_name: String(row.author_name),
      status: row.status as CampusAnnouncement['status'],
    }));
  }

  async createAnnouncement(ann: CampusAnnouncement): Promise<CampusAnnouncement> {
    await this.pool.query(
      `insert into dir_announcements (id, title, summary, category, published_at, author_name, status)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        ann.id,
        ann.title,
        ann.summary,
        ann.category,
        ann.published_at,
        ann.author_name,
        ann.status,
      ],
    );
    return ann;
  }

  async deleteAnnouncement(id: string): Promise<CampusAnnouncement | null> {
    const res = await this.pool.query('delete from dir_announcements where id = $1 returning *', [
      id,
    ]);
    if (!res.rowCount) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      title: String(row.title),
      summary: String(row.summary),
      category: String(row.category),
      published_at: String(row.published_at),
      author_name: String(row.author_name),
      status: row.status as CampusAnnouncement['status'],
    };
  }

  async getSettings(): Promise<SystemSettings> {
    const res = await this.pool.query(`select * from dir_system_settings where id = 'global'`);
    if (!res.rowCount) return { ...DEFAULT_SYSTEM_SETTINGS };
    const row = res.rows[0];
    return {
      campus_name: String(row.campus_name),
      institution_name: String(row.institution_name),
      academic_year: String(row.academic_year),
      inactivity_timeout_minutes: Number(row.inactivity_timeout_minutes),
      show_sample_data_notice: Boolean(row.show_sample_data_notice),
      support_email: String(row.support_email),
      guild_office_location: String(row.guild_office_location),
    };
  }

  async updateSettings(s: SystemSettings): Promise<SystemSettings> {
    await this.pool.query(
      `update dir_system_settings
       set campus_name = $1, institution_name = $2, academic_year = $3,
           inactivity_timeout_minutes = $4, show_sample_data_notice = $5,
           support_email = $6, guild_office_location = $7
       where id = 'global'`,
      [
        s.campus_name,
        s.institution_name,
        s.academic_year,
        s.inactivity_timeout_minutes,
        s.show_sample_data_notice,
        s.support_email,
        s.guild_office_location,
      ],
    );
    return s;
  }

  async getActivityLogs(): Promise<ActivityLog[]> {
    const res = await this.pool.query(
      'select * from dir_activity_logs order by timestamp desc limit 500',
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id || ''),
      actor_name: String(row.actor_name),
      actor_email: String(row.actor_email),
      actor_role: row.actor_role as ActivityLog['actor_role'],
      action: String(row.action),
      entity_type: String(row.entity_type),
      entity_id: String(row.entity_id),
      details: String(row.details),
      timestamp: new Date(String(row.timestamp)).toISOString(),
    }));
  }

  async recordLog(params: {
    actor: Pick<User, 'id' | 'full_name' | 'email' | 'role'>;
    action: string;
    entity_type: string;
    entity_id: string;
    details: string;
  }): Promise<ActivityLog> {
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
    await this.pool.query(
      `insert into dir_activity_logs (id, user_id, actor_name, actor_email, actor_role, action, entity_type, entity_id, details, timestamp)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        entry.id,
        entry.user_id,
        entry.actor_name,
        entry.actor_email,
        entry.actor_role,
        entry.action,
        entry.entity_type,
        entry.entity_id,
        entry.details,
        entry.timestamp,
      ],
    );
    return entry;
  }
}
