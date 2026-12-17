# URSU Rukara Campus Digital Directory

Official digital directory for the **University of Rwanda Students' Union (URSU), Rukara Campus** (Academic Year 2026–2027).

The platform allows authenticated university community members to browse Guild Council members, search Level 1–4 Class Representatives, view office locations and responsibilities, and provides an administration console with role-based access control and audit logging.

---

## Key Features

- **Strict Provisioned Access (No Public Registration)**: Self-registration is disabled at both UI and API layers. Only active, administrator-created accounts with server-hashed credentials (`scrypt`) can authenticate.
- **Role-Based Access Control (RBAC)**:
  - **Super Admin**: Complete access, admin account provisioning, audit logs, and system settings.
  - **Admin**: Provision `AUTHENTICATED_USER` accounts, manage Guild Council, Class Representatives (L1–L4), Academic Levels, Responsibilities, and Notices.
  - **Authenticated User (Campus Member)**: View active directories, search, and inspect profile details, office locations, and responsibilities.
- **Session Security**: Memory-held Bearer tokens signed with HMAC-SHA256, server-side session revocation, and configurable automatic logout on inactivity.
- **Database-Ready Service Architecture**: Modular frontend repository interfaces (`src/services/interfaces.ts`) decoupled from UI components, backed by a full-stack Express development server (`server.ts`) and paired with a complete PostgreSQL/Supabase schema (`supabase/schema.sql`).

---

## Installation & Running Locally

### Prerequisites

- Node.js 20+ (22+ recommended)
- npm 10+

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` if running outside AI Studio:

```bash
cp .env.example .env
```

Optional environment variables:
- `ADMIN_BOOTSTRAP_EMAIL` — Email for the initial Super Admin (default: `superadmin@ur.ac.rw`).
- `ADMIN_BOOTSTRAP_PASSWORD` — Initial Super Admin password. If left blank in development, the Login page presents a **one-time First-Run Super Admin Activation** form that locks permanently once claimed.
- `SESSION_SECRET` — Secret key for signing session tokens (falls back to a per-boot random key in development).

### 3. Start the Application

```bash
npm run dev
```

The Express + Vite server runs on `http://localhost:3000`.

### 4. Production Build

```bash
npm run build
npm run start
```

---

## Project Structure

```
├── server.ts                  # Express backend API, RBAC enforcement & Vite middleware
├── server/
│   ├── security.ts            # scrypt password hashing, HMAC tokens, input sanitization
│   └── store.ts               # Development-only in-memory repository & audit log store
├── supabase/
│   └── schema.sql             # Production PostgreSQL / Supabase schema & RLS policies
├── src/
│   ├── auth/                  # AuthContext & ProtectedRoute
│   ├── components/            # Reusable UI (Avatar, UrsuCrest, ConfirmDialog, Toasts)
│   ├── data/                  # Development-only sample data (clearly labeled)
│   ├── hooks/                 # useInactivityLogout hook
│   ├── layouts/               # PortalLayout & AdminLayout
│   ├── pages/                 # Directory, Profile, Search, Login, Error & Admin pages
│   ├── services/              # Abstract interfaces & API adapters
│   ├── types/                 # Shared TypeScript interfaces
│   └── utils/                 # Safe tel:/mailto: links, formatters, photo upload helper
├── DATABASE_SETUP.md          # Guide for connecting Supabase or PostgreSQL later
└── README.md
```

---

## Sample Data Notice

All initial student leadership names, phone numbers, emails, and office assignments in `src/data/sampleData.ts` are clearly marked **development-only sample placeholders**. Replace them via the Admin Panel or your production database before publishing to campus users.
