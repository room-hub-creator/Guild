# Database & Authentication Setup Guide

This application supports **Neon / PostgreSQL** out of the box via `server/pgRepository.ts`, while also keeping a Supabase SQL schema (`supabase/schema.sql`) ready if you choose Supabase later.

---

## 1. Connecting Neon / PostgreSQL (`DATABASE_URL`)

The Express server (`server.ts`) automatically detects `process.env.DATABASE_URL` at startup:

1. Open **Settings → Secrets** in AI Studio (or create a server-side `.env` file locally—never commit `.env` or hardcode credentials in source files).
2. Add the server-side secret:
   - `DATABASE_URL` = your Neon PostgreSQL connection string (with `?sslmode=require`).
3. Restart the server. On startup, `PostgresDirectoryRepository.init()` automatically creates all required tables (`dir_users`, `dir_sessions`, `dir_guild_council`, `dir_class_reps`, `dir_academic_levels`, `dir_responsibility_templates`, `dir_announcements`, `dir_activity_logs`, `dir_system_settings`, `dir_password_reset_requests`) and seeds the initial 2026–2027 sample dataset if empty.

> Note: When `DATABASE_URL` is unset, the server falls back to the in-memory development store so preview never breaks.

---

## 2. Custom Auth & API Base URL Configuration

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Server only | Neon / PostgreSQL connection string. |
| `ADMIN_BOOTSTRAP_EMAIL` | Server only | Initial Super Admin email (default: `superadmin@ur.ac.rw`). |
| `ADMIN_BOOTSTRAP_PASSWORD` | Server only | Optional initial Super Admin password. Leave empty in dev to use the one-time first-run claim form. |
| `CORS_ALLOWED_ORIGINS` | Server only | Comma-separated origins (e.g. `http://localhost:5173`) if running Vite and Express on separate ports. |
| `VITE_AUTH_PROVIDER` | Client | Set to `custom` for the Express + PostgreSQL `scrypt` / Bearer auth backend. |
| `VITE_API_BASE_URL` | Client | Leave empty when served on the same origin (AI Studio port `3000`). Set to `http://localhost:5000/api` when running a decoupled local API server on port `5000` (with `PORT=5000`). |

`src/services/apiClient.ts` automatically handles `/api` suffix normalization so `VITE_API_BASE_URL=http://localhost:5000/api` resolves `/api/auth/login` cleanly to `http://localhost:5000/api/auth/login`.

---

## 3. Optional Supabase Migration Path

If you prefer Supabase Auth + Row Level Security instead of the custom Express PostgreSQL repository:

1. Run `/supabase/schema.sql` in the Supabase SQL Editor.
2. Disable public self-signups under **Authentication → Settings → User Signups**.
3. Replace the adapters in `src/services/authService.ts` and `src/services/directoryService.ts` while keeping `src/services/interfaces.ts` unchanged.
