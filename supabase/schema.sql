-- ============================================================================
-- URSU RUKARA CAMPUS DIGITAL DIRECTORY — PRODUCTION POSTGRESQL / SUPABASE SCHEMA
-- ============================================================================
-- Apply this schema in Supabase SQL Editor or via migration tooling.
-- Enforces strict Row Level Security (RLS), role hierarchy, and zero public access.

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUMERATIONS & CORE TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (role in ('SUPER_ADMIN', 'ADMIN', 'AUTHENTICATED_USER')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  department text,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_levels (
  id uuid primary key default gen_random_uuid(),
  level_code text not null check (level_code in ('L1', 'L2', 'L3', 'L4')),
  level_name text not null,
  academic_year text not null,
  programmes text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (level_code, academic_year)
);

create table if not exists public.guild_council_members (
  id uuid primary key default gen_random_uuid(),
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
  responsibilities text[] not null default '{}',
  specific_duties text[] not null default '{}',
  working_hours text,
  academic_year text not null,
  date_appointed date not null default current_date,
  status text not null default 'active' check (status in ('active', 'inactive')),
  is_sample_data boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.class_representatives (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  level text not null check (level in ('L1', 'L2', 'L3', 'L4')),
  programme text not null,
  class_group text not null,
  photo_url text not null default '',
  phone text not null,
  email text not null,
  office_number text,
  biography text not null default '',
  responsibilities text[] not null default '{}',
  academic_year text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  is_sample_data boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.responsibility_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('guild_council', 'class_representative')),
  target_role_or_level text not null,
  items text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.campus_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  category text not null,
  published_at date not null default current_date,
  author_name text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  actor_name text not null,
  actor_email text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details text not null,
  timestamp timestamptz not null default now()
);

create table if not exists public.system_settings (
  id text primary key default 'global',
  campus_name text not null default 'UR Rukara Campus',
  institution_name text not null default 'University of Rwanda Students'' Union (URSU)',
  academic_year text not null default '2026–2027',
  inactivity_timeout_minutes integer not null default 30 check (inactivity_timeout_minutes between 5 and 240),
  show_sample_data_notice boolean not null default true,
  support_email text not null default 'ursu.rukara.support@ur.ac.rw',
  guild_office_location text not null default 'URSU Student Center, Block A, Rukara Campus',
  updated_at timestamptz not null default now()
);

create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'resolved'))
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES & UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------

create index if not exists idx_guild_council_status on public.guild_council_members(status);
create index if not exists idx_class_reps_level_status on public.class_representatives(level, status);
create index if not exists idx_users_email on public.users(lower(email));
create index if not exists idx_activity_logs_timestamp on public.activity_logs(timestamp desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_guild_updated_at on public.guild_council_members;
create trigger trg_guild_updated_at before update on public.guild_council_members
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reps_updated_at on public.class_representatives;
create trigger trg_reps_updated_at before update on public.class_representatives
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. SECURITY HELPER FUNCTIONS FOR ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.users
  where auth_user_id = auth.uid()
    and status = 'active'
  limit 1;
$$;

create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users
    where auth_user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() in ('SUPER_ADMIN', 'ADMIN');
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() = 'SUPER_ADMIN';
$$;

-- ----------------------------------------------------------------------------
-- 4. ENABLE ROW LEVEL SECURITY & POLICIES
-- ----------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.academic_levels enable row level security;
alter table public.guild_council_members enable row level security;
alter table public.class_representatives enable row level security;
alter table public.responsibility_templates enable row level security;
alter table public.campus_announcements enable row level security;
alter table public.activity_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.password_reset_requests enable row level security;

-- USERS:
-- Active users can read their own profile; Admins can read all user rows.
create policy "users_select_self_or_admin" on public.users
  for select using (
    auth_user_id = auth.uid() or public.is_admin()
  );

-- Only Admins can insert users (Admins can only insert AUTHENTICATED_USER; Super Admin can insert any role).
create policy "users_insert_admin_hierarchy" on public.users
  for insert with check (
    public.is_super_admin()
    or (public.is_admin() and role = 'AUTHENTICATED_USER')
  );

-- Prevent self role/status escalation; Admins cannot modify Admin/Super Admin rows.
create policy "users_update_admin_hierarchy" on public.users
  for update using (
    public.is_super_admin()
    or (public.is_admin() and role = 'AUTHENTICATED_USER' and auth_user_id <> auth.uid())
  )
  with check (
    (public.is_super_admin() and (auth_user_id <> auth.uid() or (role = 'SUPER_ADMIN' and status = 'active')))
    or (public.is_admin() and role = 'AUTHENTICATED_USER' and auth_user_id <> auth.uid())
  );

create policy "users_delete_admin_hierarchy" on public.users
  for delete using (
    auth_user_id <> auth.uid()
    and (
      public.is_super_admin()
      or (public.is_admin() and role = 'AUTHENTICATED_USER')
    )
  );

-- GUILD COUNCIL:
create policy "guild_select_active_or_admin" on public.guild_council_members
  for select using (
    (public.is_active_member() and status = 'active') or public.is_admin()
  );

create policy "guild_write_admin" on public.guild_council_members
  for all using (public.is_admin()) with check (public.is_admin());

-- CLASS REPRESENTATIVES:
create policy "reps_select_active_or_admin" on public.class_representatives
  for select using (
    (public.is_active_member() and status = 'active') or public.is_admin()
  );

create policy "reps_write_admin" on public.class_representatives
  for all using (public.is_admin()) with check (public.is_admin());

-- ACADEMIC LEVELS:
create policy "levels_select_authenticated" on public.academic_levels
  for select using (public.is_active_member());

create policy "levels_write_admin" on public.academic_levels
  for all using (public.is_admin()) with check (public.is_admin());

-- RESPONSIBILITY TEMPLATES:
create policy "templates_admin_only" on public.responsibility_templates
  for all using (public.is_admin()) with check (public.is_admin());

-- ANNOUNCEMENTS:
create policy "announcements_select_authenticated" on public.campus_announcements
  for select using (
    (public.is_active_member() and status = 'active') or public.is_admin()
  );

create policy "announcements_write_admin" on public.campus_announcements
  for all using (public.is_admin()) with check (public.is_admin());

-- ACTIVITY LOGS (Super Admin read; Server / Admin append only; immutable):
create policy "logs_select_super_admin" on public.activity_logs
  for select using (public.is_super_admin());

create policy "logs_insert_admin" on public.activity_logs
  for insert with check (public.is_admin());

-- SYSTEM SETTINGS (Authenticated read; Super Admin write):
create policy "settings_select_authenticated" on public.system_settings
  for select using (public.is_active_member());

create policy "settings_write_super_admin" on public.system_settings
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- PASSWORD RESET REQUESTS (Admin read/resolve; anonymous insert allowed via RPC/Edge function):
create policy "reset_requests_admin" on public.password_reset_requests
  for all using (public.is_admin()) with check (public.is_admin());
