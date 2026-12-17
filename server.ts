import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { MemoryDirectoryRepository } from './server/memoryRepository.ts';
import { PostgresDirectoryRepository } from './server/pgRepository.ts';
import type { IDirectoryRepository } from './server/repository.ts';
import {
  hashPassword,
  sanitizePhotoUrl,
  sanitizeStringArray,
  sanitizeText,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
  type ServerUserRecord,
} from './server/security.ts';
import type { AcademicLevelCode, AccountStatus, User, UserRole } from './src/types/index.ts';

interface AuthenticatedRequest extends Request {
  currentUser?: User;
  currentSessionId?: string;
}

const VALID_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'AUTHENTICATED_USER'];
const VALID_STATUSES: AccountStatus[] = ['active', 'inactive'];
const VALID_LEVELS: AcademicLevelCode[] = ['L1', 'L2', 'L3', 'L4'];

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxAttempts = 20, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const record = loginAttempts.get(key);
  if (!record || now > record.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (record.count >= maxAttempts) {
    return false;
  }
  record.count += 1;
  return true;
}

function isEmailFormatValid(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

function createRepository(): IDirectoryRepository {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl) {
    return new PostgresDirectoryRepository(dbUrl);
  }
  return new MemoryDirectoryRepository();
}

async function startServer() {
  const repo = createRepository();
  await repo.init();
  console.log(`Directory persistence initialized in ${repo.getMode()} mode.`);

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '3mb' }));

  const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const requireAuth = asyncHandler(
    async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required. Please sign in.' });
        return;
      }

      const token = header.slice('Bearer '.length).trim();
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Your session is invalid or has expired.' });
        return;
      }

      const session = await repo.getSession(payload.sid);
      if (!session || session.userId !== payload.sub) {
        res.status(401).json({ error: 'Session is no longer active. Please sign in again.' });
        return;
      }

      const now = Date.now();
      const settings = await repo.getSettings();
      const inactivityLimitMs = settings.inactivity_timeout_minutes * 60 * 1000;
      if (now > session.expiresAt || now - session.lastActivityAt > inactivityLimitMs) {
        await repo.deleteSession(payload.sid);
        res
          .status(401)
          .json({ error: 'Session timed out due to inactivity. Please sign in again.' });
        return;
      }

      const userRecord = await repo.getUserById(payload.sub);
      if (!userRecord) {
        await repo.deleteSession(payload.sid);
        res.status(401).json({ error: 'Authorized user account not found.' });
        return;
      }

      if (userRecord.status !== 'active') {
        await repo.deleteSession(payload.sid);
        res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
        return;
      }

      await repo.touchSession(payload.sid, now);
      req.currentUser = toPublicUser(userRecord);
      req.currentSessionId = payload.sid;
      next();
    },
  );

  function requireRoles(...roles: UserRole[]) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.currentUser) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!roles.includes(req.currentUser.role)) {
        res.status(403).json({ error: 'Access denied. Insufficient role permissions.' });
        return;
      }
      next();
    };
  }

  async function issueSessionForUser(user: ServerUserRecord, rememberMe: boolean) {
    const sid = crypto.randomUUID();
    const now = Date.now();
    const durationMs = rememberMe ? 8 * 60 * 60 * 1000 : 2 * 60 * 60 * 1000;
    const expiresAt = now + durationMs;
    const settings = await repo.getSettings();

    await repo.createSession({
      sid,
      userId: user.id,
      createdAt: now,
      lastActivityAt: now,
      expiresAt,
      rememberMe,
    });

    const token = signSessionToken({
      sid,
      sub: user.id,
      iat: now,
      exp: expiresAt,
    });

    return {
      token,
      user: toPublicUser(user),
      expires_at: new Date(expiresAt).toISOString(),
      remember_me: rememberMe,
      inactivity_timeout_minutes: settings.inactivity_timeout_minutes,
    };
  }

  // ---------------------------------------------------------------------------
  // AUTHENTICATION ROUTES (No public registration!)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/auth/bootstrap-status',
    asyncHandler(async (_req, res) => {
      res.json({
        needs_bootstrap: await repo.needsBootstrap(),
        bootstrap_email: repo.getBootstrapEmail(),
        auth_mode: repo.getMode() === 'postgres' ? 'custom' : 'development_server',
      });
    }),
  );

  app.post(
    '/api/auth/bootstrap',
    asyncHandler(async (req, res) => {
      if (!(await repo.needsBootstrap())) {
        res.status(403).json({
          error: 'Initial Super Admin setup is already completed and locked.',
        });
        return;
      }

      const fullName = sanitizeText(req.body?.full_name, 120);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const superAdmin = await repo.claimBootstrapSuperAdmin(fullName, hashPassword(password));
      const sessionPayload = await issueSessionForUser(superAdmin, false);

      await repo.recordLog({
        actor: toPublicUser(superAdmin),
        action: 'SUPER_ADMIN_BOOTSTRAP_CLAIMED',
        entity_type: 'User',
        entity_id: superAdmin.id,
        details: `First-run Super Admin password claimed for ${superAdmin.email}. Bootstrap endpoint is now locked.`,
      });

      res.status(201).json(sessionPayload);
    }),
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`login:${clientIp}`)) {
        res.status(429).json({
          error: 'Too many login attempts. Please wait a few minutes and try again.',
        });
        return;
      }

      const email = sanitizeText(req.body?.email, 180).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const rememberMe = Boolean(req.body?.remember_me);

      if (!email || !isEmailFormatValid(email) || !password) {
        res.status(400).json({ error: 'Please provide a valid university email and password.' });
        return;
      }

      const userRecord = await repo.getUserByEmail(email);
      if (!userRecord) {
        res.status(401).json({
          error:
            'Invalid email or password, or your account has not been provisioned by an administrator.',
        });
        return;
      }

      if (userRecord.status !== 'active') {
        res.status(403).json({
          error: 'This account is currently deactivated. Contact your campus administrator.',
        });
        return;
      }

      if (!userRecord.password_hash || !verifyPassword(password, userRecord.password_hash)) {
        res.status(401).json({
          error:
            'Invalid email or password, or your account password has not yet been activated by an administrator.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      await repo.updateUserLastLogin(userRecord.id, nowIso);
      userRecord.last_login_at = nowIso;
      const sessionPayload = await issueSessionForUser(userRecord, rememberMe);

      await repo.recordLog({
        actor: toPublicUser(userRecord),
        action: 'USER_LOGIN',
        entity_type: 'Session',
        entity_id: userRecord.id,
        details: `Authenticated session started (${userRecord.role}).`,
      });

      res.json(sessionPayload);
    }),
  );

  app.post(
    '/api/auth/forgot-password',
    asyncHandler(async (req, res) => {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`reset:${clientIp}`, 10)) {
        res.status(429).json({ error: 'Too many requests. Please try again later.' });
        return;
      }

      const email = sanitizeText(req.body?.email, 180).toLowerCase();
      if (!email || !isEmailFormatValid(email)) {
        res.status(400).json({ error: 'Please enter a valid university email address.' });
        return;
      }

      await repo.createPasswordResetRequest({
        id: `rst-${crypto.randomUUID().slice(0, 8)}`,
        email,
        requested_at: new Date().toISOString(),
        status: 'pending',
      });

      res.json({
        message:
          'If an authorized campus account exists for that email, a password reset request has been queued for administrator verification.',
      });
    }),
  );

  app.post(
    '/api/auth/logout',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      if (req.currentSessionId) {
        await repo.deleteSession(req.currentSessionId);
      }
      if (req.currentUser) {
        await repo.recordLog({
          actor: req.currentUser,
          action: 'USER_LOGOUT',
          entity_type: 'Session',
          entity_id: req.currentUser.id,
          details: 'User signed out and server session was revoked.',
        });
      }
      res.json({ success: true });
    }),
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const settings = await repo.getSettings();
      res.json({
        user: req.currentUser,
        inactivity_timeout_minutes: settings.inactivity_timeout_minutes,
      });
    }),
  );

  app.post(
    '/api/auth/ping',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const settings = await repo.getSettings();
      res.json({
        ok: true,
        inactivity_timeout_minutes: settings.inactivity_timeout_minutes,
      });
    }),
  );

  // ---------------------------------------------------------------------------
  // DIRECTORY & DASHBOARD READ ROUTES
  // ---------------------------------------------------------------------------

  app.get(
    '/api/dashboard',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const [allGuild, allReps, allUsers, allLevels, announcements, settings] = await Promise.all([
        repo.getGuildCouncil(true),
        repo.getClassReps(true),
        repo.getUsers(),
        repo.getAcademicLevels(),
        repo.getAnnouncements(false),
        repo.getSettings(),
      ]);

      const activeGuild = allGuild.filter((m) => m.status === 'active');
      const activeReps = allReps.filter((r) => r.status === 'active');

      const recentlyUpdatedGuild = [...activeGuild]
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 3);
      const recentlyUpdatedReps = [...activeReps]
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 3);

      res.json({
        campus_name: settings.campus_name,
        academic_year: settings.academic_year,
        total_guild_council: allGuild.length,
        active_guild_council: activeGuild.length,
        total_class_reps: allReps.length,
        active_class_reps: activeReps.length,
        total_registered_users: allUsers.length,
        active_users: allUsers.filter((u) => u.status === 'active').length,
        active_levels_count: allLevels.filter((l) => l.status === 'active').length,
        recently_updated_guild: recentlyUpdatedGuild,
        recently_updated_reps: recentlyUpdatedReps,
        announcements,
        show_sample_data_notice: settings.show_sample_data_notice,
      });
    }),
  );

  app.get(
    '/api/search',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const query = sanitizeText(req.query.q, 120).toLowerCase();
      const isAdmin = req.currentUser?.role === 'SUPER_ADMIN' || req.currentUser?.role === 'ADMIN';
      const [poolGuild, poolReps] = await Promise.all([
        repo.getGuildCouncil(isAdmin),
        repo.getClassReps(isAdmin),
      ]);

      if (!query) {
        res.json({
          query: '',
          guild_council: poolGuild,
          class_representatives: poolReps,
          total: poolGuild.length + poolReps.length,
        });
        return;
      }

      const guildMatches = poolGuild.filter((m) =>
        [
          m.full_name,
          m.position,
          m.office_number,
          m.office_location,
          m.department || '',
          m.email,
          ...m.responsibilities,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query),
      );

      const repMatches = poolReps.filter((r) =>
        [
          r.full_name,
          r.level,
          r.programme,
          r.class_group,
          r.office_number || '',
          r.email,
          ...r.responsibilities,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query),
      );

      res.json({
        query,
        guild_council: guildMatches,
        class_representatives: repMatches,
        total: guildMatches.length + repMatches.length,
      });
    }),
  );

  // ---------------------------------------------------------------------------
  // GUILD COUNCIL CRUD
  // ---------------------------------------------------------------------------

  app.get(
    '/api/guild-council',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const isAdmin = req.currentUser?.role === 'SUPER_ADMIN' || req.currentUser?.role === 'ADMIN';
      const includeInactive = isAdmin && req.query.includeInactive === 'true';
      res.json(await repo.getGuildCouncil(includeInactive));
    }),
  );

  app.get(
    '/api/guild-council/:id',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const member = await repo.getGuildCouncilById(req.params.id);
      const isAdmin = req.currentUser?.role === 'SUPER_ADMIN' || req.currentUser?.role === 'ADMIN';
      if (!member || (member.status !== 'active' && !isAdmin)) {
        res.status(404).json({ error: 'Guild Council member not found.' });
        return;
      }
      res.json(member);
    }),
  );

  app.post(
    '/api/guild-council',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const settings = await repo.getSettings();
      const full_name = sanitizeText(req.body?.full_name, 120);
      const position = sanitizeText(req.body?.position, 120);
      const phone = sanitizeText(req.body?.phone, 40);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const office_number = sanitizeText(req.body?.office_number, 60);
      const office_location = sanitizeText(req.body?.office_location, 180);
      const biography = sanitizeText(req.body?.biography, 1200);
      const responsibilities = sanitizeStringArray(req.body?.responsibilities, 20, 260);
      const specific_duties = sanitizeStringArray(req.body?.specific_duties, 20, 260);
      const academic_year = sanitizeText(req.body?.academic_year, 30) || settings.academic_year;
      const date_appointed = sanitizeText(req.body?.date_appointed, 30) || '2026-09-15';
      const status: AccountStatus = VALID_STATUSES.includes(req.body?.status)
        ? req.body.status
        : 'active';

      if (!full_name || !position || !phone || !isEmailFormatValid(email) || !office_number) {
        res.status(400).json({
          error: 'Full name, position, phone number, valid email, and office number are required.',
        });
        return;
      }
      if (responsibilities.length === 0) {
        res.status(400).json({ error: 'At least one responsibility must be specified.' });
        return;
      }

      const now = new Date().toISOString();
      const created = await repo.createGuildMember({
        id: `gc-${crypto.randomUUID().slice(0, 8)}`,
        full_name,
        position,
        photo_url: sanitizePhotoUrl(req.body?.photo_url),
        gender: sanitizeText(req.body?.gender, 40) || undefined,
        phone,
        email,
        office_number,
        office_location: office_location || settings.guild_office_location,
        department: sanitizeText(req.body?.department, 160) || undefined,
        biography: biography || `Official Guild Council profile for ${position}.`,
        responsibilities,
        specific_duties,
        working_hours: sanitizeText(req.body?.working_hours, 120) || undefined,
        academic_year,
        date_appointed,
        status,
        is_sample_data: Boolean(req.body?.is_sample_data),
        created_at: now,
        updated_at: now,
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'CREATE_GUILD_MEMBER',
        entity_type: 'GuildCouncilMember',
        entity_id: created.id,
        details: `Added ${created.full_name} (${created.position}).`,
      });

      res.status(201).json(created);
    }),
  );

  app.patch(
    '/api/guild-council/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const existing = await repo.getGuildCouncilById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Guild Council member not found.' });
        return;
      }
      const nextEmail =
        req.body?.email !== undefined
          ? sanitizeText(req.body.email, 160).toLowerCase()
          : existing.email;
      if (!isEmailFormatValid(nextEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }

      const updated = await repo.updateGuildMember(existing.id, {
        ...existing,
        full_name:
          req.body?.full_name !== undefined
            ? sanitizeText(req.body.full_name, 120) || existing.full_name
            : existing.full_name,
        position:
          req.body?.position !== undefined
            ? sanitizeText(req.body.position, 120) || existing.position
            : existing.position,
        photo_url:
          req.body?.photo_url !== undefined
            ? sanitizePhotoUrl(req.body.photo_url)
            : existing.photo_url,
        gender:
          req.body?.gender !== undefined
            ? sanitizeText(req.body.gender, 40) || undefined
            : existing.gender,
        phone:
          req.body?.phone !== undefined
            ? sanitizeText(req.body.phone, 40) || existing.phone
            : existing.phone,
        email: nextEmail,
        office_number:
          req.body?.office_number !== undefined
            ? sanitizeText(req.body.office_number, 60) || existing.office_number
            : existing.office_number,
        office_location:
          req.body?.office_location !== undefined
            ? sanitizeText(req.body.office_location, 180) || existing.office_location
            : existing.office_location,
        department:
          req.body?.department !== undefined
            ? sanitizeText(req.body.department, 160) || undefined
            : existing.department,
        biography:
          req.body?.biography !== undefined
            ? sanitizeText(req.body.biography, 1200)
            : existing.biography,
        responsibilities:
          req.body?.responsibilities !== undefined
            ? sanitizeStringArray(req.body.responsibilities, 20, 260)
            : existing.responsibilities,
        specific_duties:
          req.body?.specific_duties !== undefined
            ? sanitizeStringArray(req.body.specific_duties, 20, 260)
            : existing.specific_duties,
        working_hours:
          req.body?.working_hours !== undefined
            ? sanitizeText(req.body.working_hours, 120) || undefined
            : existing.working_hours,
        academic_year:
          req.body?.academic_year !== undefined
            ? sanitizeText(req.body.academic_year, 30) || existing.academic_year
            : existing.academic_year,
        date_appointed:
          req.body?.date_appointed !== undefined
            ? sanitizeText(req.body.date_appointed, 30) || existing.date_appointed
            : existing.date_appointed,
        status: VALID_STATUSES.includes(req.body?.status) ? req.body.status : existing.status,
        updated_at: new Date().toISOString(),
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'UPDATE_GUILD_MEMBER',
        entity_type: 'GuildCouncilMember',
        entity_id: updated.id,
        details: `Updated ${updated.full_name} (${updated.position}, status: ${updated.status}).`,
      });

      res.json(updated);
    }),
  );

  app.delete(
    '/api/guild-council/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await repo.deleteGuildMember(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Guild Council member not found.' });
        return;
      }
      await repo.recordLog({
        actor: req.currentUser!,
        action: 'DELETE_GUILD_MEMBER',
        entity_type: 'GuildCouncilMember',
        entity_id: removed.id,
        details: `Removed ${removed.full_name} (${removed.position}).`,
      });
      res.json({ success: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // CLASS REPRESENTATIVES CRUD
  // ---------------------------------------------------------------------------

  app.get(
    '/api/class-reps',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const isAdmin = req.currentUser?.role === 'SUPER_ADMIN' || req.currentUser?.role === 'ADMIN';
      const includeInactive = isAdmin && req.query.includeInactive === 'true';
      res.json(await repo.getClassReps(includeInactive));
    }),
  );

  app.get(
    '/api/class-reps/:id',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const rep = await repo.getClassRepById(req.params.id);
      const isAdmin = req.currentUser?.role === 'SUPER_ADMIN' || req.currentUser?.role === 'ADMIN';
      if (!rep || (rep.status !== 'active' && !isAdmin)) {
        res.status(404).json({ error: 'Class Representative not found.' });
        return;
      }
      res.json(rep);
    }),
  );

  app.post(
    '/api/class-reps',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const settings = await repo.getSettings();
      const full_name = sanitizeText(req.body?.full_name, 120);
      const level = req.body?.level as AcademicLevelCode;
      const programme = sanitizeText(req.body?.programme, 160);
      const class_group = sanitizeText(req.body?.class_group, 120);
      const phone = sanitizeText(req.body?.phone, 40);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const responsibilities = sanitizeStringArray(req.body?.responsibilities, 20, 260);
      const status: AccountStatus = VALID_STATUSES.includes(req.body?.status)
        ? req.body.status
        : 'active';

      if (
        !full_name ||
        !VALID_LEVELS.includes(level) ||
        !programme ||
        !class_group ||
        !phone ||
        !isEmailFormatValid(email)
      ) {
        res.status(400).json({
          error:
            'Full name, level (L1–L4), programme, class/group, phone, and valid email are required.',
        });
        return;
      }

      const now = new Date().toISOString();
      const created = await repo.createClassRep({
        id: `cr-${crypto.randomUUID().slice(0, 8)}`,
        full_name,
        level,
        programme,
        class_group,
        photo_url: sanitizePhotoUrl(req.body?.photo_url),
        phone,
        email,
        office_number: sanitizeText(req.body?.office_number, 60) || undefined,
        biography:
          sanitizeText(req.body?.biography, 1200) ||
          `${level} Class Representative for ${programme} (${class_group}).`,
        responsibilities:
          responsibilities.length > 0
            ? responsibilities
            : [
                'Communicate information between lecturers and students',
                'Share announcements and academic updates',
                'Coordinate assignment and CAT submission communication',
              ],
        academic_year: sanitizeText(req.body?.academic_year, 30) || settings.academic_year,
        status,
        is_sample_data: Boolean(req.body?.is_sample_data),
        created_at: now,
        updated_at: now,
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'CREATE_CLASS_REP',
        entity_type: 'ClassRepresentative',
        entity_id: created.id,
        details: `Added ${created.full_name} (${created.level} · ${created.programme}).`,
      });

      res.status(201).json(created);
    }),
  );

  app.patch(
    '/api/class-reps/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const existing = await repo.getClassRepById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Class Representative not found.' });
        return;
      }
      const nextEmail =
        req.body?.email !== undefined
          ? sanitizeText(req.body.email, 160).toLowerCase()
          : existing.email;
      if (!isEmailFormatValid(nextEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }

      const updated = await repo.updateClassRep(existing.id, {
        ...existing,
        full_name:
          req.body?.full_name !== undefined
            ? sanitizeText(req.body.full_name, 120) || existing.full_name
            : existing.full_name,
        level: VALID_LEVELS.includes(req.body?.level) ? req.body.level : existing.level,
        programme:
          req.body?.programme !== undefined
            ? sanitizeText(req.body.programme, 160) || existing.programme
            : existing.programme,
        class_group:
          req.body?.class_group !== undefined
            ? sanitizeText(req.body.class_group, 120) || existing.class_group
            : existing.class_group,
        photo_url:
          req.body?.photo_url !== undefined
            ? sanitizePhotoUrl(req.body.photo_url)
            : existing.photo_url,
        phone:
          req.body?.phone !== undefined
            ? sanitizeText(req.body.phone, 40) || existing.phone
            : existing.phone,
        email: nextEmail,
        office_number:
          req.body?.office_number !== undefined
            ? sanitizeText(req.body.office_number, 60) || undefined
            : existing.office_number,
        biography:
          req.body?.biography !== undefined
            ? sanitizeText(req.body.biography, 1200)
            : existing.biography,
        responsibilities:
          req.body?.responsibilities !== undefined
            ? sanitizeStringArray(req.body.responsibilities, 20, 260)
            : existing.responsibilities,
        academic_year:
          req.body?.academic_year !== undefined
            ? sanitizeText(req.body.academic_year, 30) || existing.academic_year
            : existing.academic_year,
        status: VALID_STATUSES.includes(req.body?.status) ? req.body.status : existing.status,
        updated_at: new Date().toISOString(),
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'UPDATE_CLASS_REP',
        entity_type: 'ClassRepresentative',
        entity_id: updated.id,
        details: `Updated ${updated.full_name} (${updated.level} · ${updated.programme}, status: ${updated.status}).`,
      });

      res.json(updated);
    }),
  );

  app.delete(
    '/api/class-reps/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await repo.deleteClassRep(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Class Representative not found.' });
        return;
      }
      await repo.recordLog({
        actor: req.currentUser!,
        action: 'DELETE_CLASS_REP',
        entity_type: 'ClassRepresentative',
        entity_id: removed.id,
        details: `Removed ${removed.full_name} (${removed.level} · ${removed.programme}).`,
      });
      res.json({ success: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // ACADEMIC LEVELS CRUD
  // ---------------------------------------------------------------------------

  app.get(
    '/api/levels',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await repo.getAcademicLevels());
    }),
  );

  app.post(
    '/api/levels',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const settings = await repo.getSettings();
      const level_code = req.body?.level_code as AcademicLevelCode;
      const level_name = sanitizeText(req.body?.level_name, 80);
      const academic_year = sanitizeText(req.body?.academic_year, 30) || settings.academic_year;
      const programmes = sanitizeStringArray(req.body?.programmes, 30, 160);
      const status: AccountStatus = VALID_STATUSES.includes(req.body?.status)
        ? req.body.status
        : 'active';

      if (!VALID_LEVELS.includes(level_code) || !level_name) {
        res.status(400).json({ error: 'Valid level code (L1–L4) and level name are required.' });
        return;
      }

      const created = await repo.createAcademicLevel({
        id: `lvl-${crypto.randomUUID().slice(0, 8)}`,
        level_code,
        level_name,
        academic_year,
        programmes,
        status,
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'CREATE_ACADEMIC_LEVEL',
        entity_type: 'AcademicLevel',
        entity_id: created.id,
        details: `Added ${created.level_name} (${created.academic_year}).`,
      });
      res.status(201).json(created);
    }),
  );

  app.patch(
    '/api/levels/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const existing = await repo.getAcademicLevelById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Academic level not found.' });
        return;
      }
      const updated = await repo.updateAcademicLevel(existing.id, {
        ...existing,
        level_name:
          req.body?.level_name !== undefined
            ? sanitizeText(req.body.level_name, 80) || existing.level_name
            : existing.level_name,
        academic_year:
          req.body?.academic_year !== undefined
            ? sanitizeText(req.body.academic_year, 30) || existing.academic_year
            : existing.academic_year,
        programmes:
          req.body?.programmes !== undefined
            ? sanitizeStringArray(req.body.programmes, 30, 160)
            : existing.programmes,
        status: VALID_STATUSES.includes(req.body?.status) ? req.body.status : existing.status,
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'UPDATE_ACADEMIC_LEVEL',
        entity_type: 'AcademicLevel',
        entity_id: updated.id,
        details: `Updated ${updated.level_name} (status: ${updated.status}).`,
      });
      res.json(updated);
    }),
  );

  app.delete(
    '/api/levels/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await repo.deleteAcademicLevel(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Academic level not found.' });
        return;
      }
      await repo.recordLog({
        actor: req.currentUser!,
        action: 'DELETE_ACADEMIC_LEVEL',
        entity_type: 'AcademicLevel',
        entity_id: removed.id,
        details: `Removed academic level ${removed.level_name}.`,
      });
      res.json({ success: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // RESPONSIBILITY TEMPLATES CRUD
  // ---------------------------------------------------------------------------

  app.get(
    '/api/responsibilities',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (_req, res) => {
      res.json(await repo.getResponsibilityTemplates());
    }),
  );

  app.post(
    '/api/responsibilities',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const title = sanitizeText(req.body?.title, 120);
      const category: 'guild_council' | 'class_representative' =
        req.body?.category === 'class_representative' ? 'class_representative' : 'guild_council';
      const target_role_or_level = sanitizeText(req.body?.target_role_or_level, 120);
      const items = sanitizeStringArray(req.body?.items, 20, 260);

      if (!title || !target_role_or_level || items.length === 0) {
        res.status(400).json({ error: 'Title, target role/level, and items are required.' });
        return;
      }

      const created = await repo.createResponsibilityTemplate({
        id: `tpl-${crypto.randomUUID().slice(0, 8)}`,
        title,
        category,
        target_role_or_level,
        items,
        updated_at: new Date().toISOString(),
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'CREATE_RESPONSIBILITY_TEMPLATE',
        entity_type: 'ResponsibilityTemplate',
        entity_id: created.id,
        details: `Created template "${created.title}".`,
      });
      res.status(201).json(created);
    }),
  );

  app.patch(
    '/api/responsibilities/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const existing = await repo.getResponsibilityTemplateById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Responsibility template not found.' });
        return;
      }
      const updated = await repo.updateResponsibilityTemplate(existing.id, {
        ...existing,
        title:
          req.body?.title !== undefined
            ? sanitizeText(req.body.title, 120) || existing.title
            : existing.title,
        target_role_or_level:
          req.body?.target_role_or_level !== undefined
            ? sanitizeText(req.body.target_role_or_level, 120) || existing.target_role_or_level
            : existing.target_role_or_level,
        items:
          req.body?.items !== undefined
            ? sanitizeStringArray(req.body.items, 20, 260)
            : existing.items,
        updated_at: new Date().toISOString(),
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'UPDATE_RESPONSIBILITY_TEMPLATE',
        entity_type: 'ResponsibilityTemplate',
        entity_id: updated.id,
        details: `Updated responsibility template "${updated.title}".`,
      });
      res.json(updated);
    }),
  );

  app.delete(
    '/api/responsibilities/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await repo.deleteResponsibilityTemplate(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Responsibility template not found.' });
        return;
      }
      await repo.recordLog({
        actor: req.currentUser!,
        action: 'DELETE_RESPONSIBILITY_TEMPLATE',
        entity_type: 'ResponsibilityTemplate',
        entity_id: removed.id,
        details: `Deleted template "${removed.title}".`,
      });
      res.json({ success: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // AUTHORIZED USERS MANAGEMENT (Strict RBAC hierarchy)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/users',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (_req, res) => {
      const users = await repo.getUsers();
      res.json(users.map(toPublicUser));
    }),
  );

  app.get(
    '/api/reset-requests',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (_req, res) => {
      res.json(await repo.getPasswordResetRequests());
    }),
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const full_name = sanitizeText(req.body?.full_name, 120);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const role = req.body?.role as UserRole;
      const status: AccountStatus = VALID_STATUSES.includes(req.body?.status)
        ? req.body.status
        : 'active';
      const department = sanitizeText(req.body?.department, 160);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!full_name || !isEmailFormatValid(email) || !VALID_ROLES.includes(role)) {
        res.status(400).json({ error: 'Valid full name, university email, and role are required.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({
          error: 'Initial account password must be at least 8 characters long.',
        });
        return;
      }

      if (actor.role !== 'SUPER_ADMIN' && role !== 'AUTHENTICATED_USER') {
        res.status(403).json({
          error: 'Only a Super Admin can create Administrator or Super Admin accounts.',
        });
        return;
      }

      const existingEmail = await repo.getUserByEmail(email);
      if (existingEmail) {
        res.status(409).json({ error: 'An account with this university email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const created = await repo.createUser({
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        full_name,
        email,
        role,
        status,
        department: department || undefined,
        password_hash: hashPassword(password),
        has_password_set: true,
        last_login_at: null,
        created_at: now,
        updated_at: now,
      });

      await repo.recordLog({
        actor,
        action: 'CREATE_USER_ACCOUNT',
        entity_type: 'User',
        entity_id: created.id,
        details: `Created authorized user ${created.email} with role ${created.role}.`,
      });

      res.status(201).json(toPublicUser(created));
    }),
  );

  app.patch(
    '/api/users/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const target = await repo.getUserById(req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      if (target.id === actor.id) {
        if (req.body?.role !== undefined && req.body.role !== target.role) {
          res.status(403).json({ error: 'You cannot change your own role.' });
          return;
        }
        if (req.body?.status !== undefined && req.body.status !== 'active') {
          res.status(403).json({ error: 'You cannot deactivate your own account.' });
          return;
        }
      }

      if (actor.role !== 'SUPER_ADMIN') {
        if (target.role !== 'AUTHENTICATED_USER') {
          res.status(403).json({
            error: 'Only a Super Admin can modify administrator accounts.',
          });
          return;
        }
        if (req.body?.role !== undefined && req.body.role !== 'AUTHENTICATED_USER') {
          res.status(403).json({
            error: 'Only a Super Admin can promote users to administrator roles.',
          });
          return;
        }
      }

      const nextEmail =
        req.body?.email !== undefined
          ? sanitizeText(req.body.email, 160).toLowerCase()
          : target.email;
      if (!isEmailFormatValid(nextEmail)) {
        res.status(400).json({ error: 'Please provide a valid university email address.' });
        return;
      }
      if (nextEmail !== target.email.toLowerCase()) {
        const collision = await repo.getUserByEmail(nextEmail);
        if (collision && collision.id !== target.id) {
          res.status(409).json({ error: 'Another account already uses that university email.' });
          return;
        }
      }

      const nextRole: UserRole = VALID_ROLES.includes(req.body?.role) ? req.body.role : target.role;
      const nextStatus: AccountStatus = VALID_STATUSES.includes(req.body?.status)
        ? req.body.status
        : target.status;

      const updated = await repo.updateUser(target.id, {
        ...target,
        full_name:
          req.body?.full_name !== undefined
            ? sanitizeText(req.body.full_name, 120) || target.full_name
            : target.full_name,
        email: nextEmail,
        role: nextRole,
        status: nextStatus,
        department:
          req.body?.department !== undefined
            ? sanitizeText(req.body.department, 160) || undefined
            : target.department,
        updated_at: new Date().toISOString(),
      });

      if (nextStatus !== 'active' || nextRole !== target.role) {
        await repo.revokeUserSessions(updated.id);
      }

      await repo.recordLog({
        actor,
        action: 'UPDATE_USER_ACCOUNT',
        entity_type: 'User',
        entity_id: updated.id,
        details: `Updated user ${updated.email} (role: ${updated.role}, status: ${updated.status}).`,
      });

      res.json(toPublicUser(updated));
    }),
  );

  app.post(
    '/api/users/:id/reset-password',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const target = await repo.getUserById(req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      if (actor.role !== 'SUPER_ADMIN' && target.role !== 'AUTHENTICATED_USER') {
        res.status(403).json({
          error: 'Only a Super Admin can reset administrator passwords.',
        });
        return;
      }

      const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }

      const updated = await repo.updateUser(target.id, {
        ...target,
        password_hash: hashPassword(newPassword),
        has_password_set: true,
        updated_at: new Date().toISOString(),
      });

      if (target.id !== actor.id) {
        await repo.revokeUserSessions(target.id);
      }
      await repo.resolvePasswordResetRequestsByEmail(target.email);

      await repo.recordLog({
        actor,
        action: 'RESET_USER_PASSWORD',
        entity_type: 'User',
        entity_id: target.id,
        details: `Administrator set/reset password for ${target.email}.`,
      });

      res.json({ success: true, user: toPublicUser(updated) });
    }),
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const actor = req.currentUser!;
      const target = await repo.getUserById(req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      if (target.id === actor.id) {
        res.status(403).json({ error: 'You cannot revoke or delete your own active account.' });
        return;
      }
      if (actor.role !== 'SUPER_ADMIN' && target.role !== 'AUTHENTICATED_USER') {
        res.status(403).json({
          error: 'Only a Super Admin can remove administrator accounts.',
        });
        return;
      }

      await repo.revokeUserSessions(target.id);
      await repo.deleteUser(target.id);
      await repo.recordLog({
        actor,
        action: 'REVOKE_USER_ACCESS',
        entity_type: 'User',
        entity_id: target.id,
        details: `Revoked and removed access for ${target.email} (${target.role}).`,
      });

      res.json({ success: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // ACTIVITY LOGS & SYSTEM SETTINGS (SUPER_ADMIN ONLY)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/activity-logs',
    requireAuth,
    requireRoles('SUPER_ADMIN'),
    asyncHandler(async (_req, res) => {
      res.json(await repo.getActivityLogs());
    }),
  );

  app.get(
    '/api/settings',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await repo.getSettings());
    }),
  );

  app.patch(
    '/api/settings',
    requireAuth,
    requireRoles('SUPER_ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const current = await repo.getSettings();
      const timeout = Number(req.body?.inactivity_timeout_minutes);
      const safeTimeout =
        Number.isFinite(timeout) && timeout >= 5 && timeout <= 240
          ? Math.round(timeout)
          : current.inactivity_timeout_minutes;

      const updated = await repo.updateSettings({
        campus_name: sanitizeText(req.body?.campus_name, 120) || current.campus_name,
        institution_name:
          sanitizeText(req.body?.institution_name, 160) || current.institution_name,
        academic_year: sanitizeText(req.body?.academic_year, 30) || current.academic_year,
        inactivity_timeout_minutes: safeTimeout,
        show_sample_data_notice:
          typeof req.body?.show_sample_data_notice === 'boolean'
            ? req.body.show_sample_data_notice
            : current.show_sample_data_notice,
        support_email: sanitizeText(req.body?.support_email, 160) || current.support_email,
        guild_office_location:
          sanitizeText(req.body?.guild_office_location, 180) || current.guild_office_location,
      });

      await repo.recordLog({
        actor: req.currentUser!,
        action: 'UPDATE_SYSTEM_SETTINGS',
        entity_type: 'SystemSettings',
        entity_id: 'settings-global',
        details: `Updated system settings (Academic Year: ${updated.academic_year}, Timeout: ${updated.inactivity_timeout_minutes}m).`,
      });

      res.json(updated);
    }),
  );

  app.get(
    '/api/announcements',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await repo.getAnnouncements(true));
    }),
  );

  app.post(
    '/api/announcements',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const title = sanitizeText(req.body?.title, 160);
      const summary = sanitizeText(req.body?.summary, 500);
      const category = sanitizeText(req.body?.category, 60) || 'Campus Notice';
      if (!title || !summary) {
        res.status(400).json({ error: 'Announcement title and summary are required.' });
        return;
      }
      const created = await repo.createAnnouncement({
        id: `ann-${crypto.randomUUID().slice(0, 8)}`,
        title,
        summary,
        category,
        published_at: new Date().toISOString().slice(0, 10),
        author_name: req.currentUser!.full_name,
        status: 'active',
      });
      await repo.recordLog({
        actor: req.currentUser!,
        action: 'CREATE_ANNOUNCEMENT',
        entity_type: 'CampusAnnouncement',
        entity_id: created.id,
        details: `Published announcement "${created.title}".`,
      });
      res.status(201).json(created);
    }),
  );

  app.delete(
    '/api/announcements/:id',
    requireAuth,
    requireRoles('SUPER_ADMIN', 'ADMIN'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await repo.deleteAnnouncement(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }
      await repo.recordLog({
        actor: req.currentUser!,
        action: 'DELETE_ANNOUNCEMENT',
        entity_type: 'CampusAnnouncement',
        entity_id: removed.id,
        details: `Removed announcement "${removed.title}".`,
      });
      res.json({ success: true });
    }),
  );

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API request error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Internal server error.' });
  });

  // ---------------------------------------------------------------------------
  // VITE / STATIC SERVING
  // ---------------------------------------------------------------------------

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`URSU Rukara Campus Digital Directory running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
