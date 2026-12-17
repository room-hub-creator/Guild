export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'AUTHENTICATED_USER';

export type AccountStatus = 'active' | 'inactive';

export type AcademicLevelCode = 'L1' | 'L2' | 'L3' | 'L4';

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  department?: string;
  has_password_set?: boolean;
  last_login_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface GuildCouncilMember {
  id: string;
  full_name: string;
  position: string;
  photo_url: string;
  gender?: string;
  phone: string;
  email: string;
  office_number: string;
  office_location: string;
  department?: string;
  biography: string;
  responsibilities: string[];
  specific_duties: string[];
  working_hours?: string;
  academic_year: string;
  date_appointed: string;
  status: AccountStatus;
  is_sample_data?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClassRepresentative {
  id: string;
  full_name: string;
  level: AcademicLevelCode;
  programme: string;
  class_group: string;
  photo_url: string;
  phone: string;
  email: string;
  office_number?: string;
  biography: string;
  responsibilities: string[];
  academic_year: string;
  status: AccountStatus;
  is_sample_data?: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicLevel {
  id: string;
  level_code: AcademicLevelCode;
  level_name: string;
  academic_year: string;
  programmes: string[];
  status: AccountStatus;
}

export interface ResponsibilityTemplate {
  id: string;
  title: string;
  category: 'guild_council' | 'class_representative';
  target_role_or_level: string;
  items: string[];
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  actor_name: string;
  actor_email: string;
  actor_role: UserRole;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  timestamp: string;
}

export interface CampusAnnouncement {
  id: string;
  title: string;
  summary: string;
  category: string;
  published_at: string;
  author_name: string;
  status: AccountStatus;
}

export interface SystemSettings {
  campus_name: string;
  institution_name: string;
  academic_year: string;
  inactivity_timeout_minutes: number;
  show_sample_data_notice: boolean;
  support_email: string;
  guild_office_location: string;
}

export interface PasswordResetRequest {
  id: string;
  email: string;
  requested_at: string;
  status: 'pending' | 'resolved';
}

export interface AuthSession {
  token: string;
  user: User;
  expires_at: string;
  remember_me: boolean;
  inactivity_timeout_minutes: number;
}

export interface BootstrapStatus {
  needs_bootstrap: boolean;
  bootstrap_email: string;
  auth_mode: 'development_server' | 'supabase';
}

export interface DashboardSummary {
  campus_name: string;
  academic_year: string;
  total_guild_council: number;
  active_guild_council: number;
  total_class_reps: number;
  active_class_reps: number;
  total_registered_users: number;
  active_users: number;
  active_levels_count: number;
  recently_updated_guild: GuildCouncilMember[];
  recently_updated_reps: ClassRepresentative[];
  announcements: CampusAnnouncement[];
  show_sample_data_notice: boolean;
}

export interface GlobalSearchResults {
  query: string;
  guild_council: GuildCouncilMember[];
  class_representatives: ClassRepresentative[];
  total: number;
}
