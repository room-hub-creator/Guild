import {
  ArrowRight,
  Bell,
  Building2,
  GraduationCap,
  Info,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { CAMPUS_BANNER_IMAGE } from '../data/sampleData.ts';
import { PortalLayout } from '../layouts/PortalLayout.tsx';
import { directoryService } from '../services/directoryService.ts';
import type { DashboardSummary } from '../types/index.ts';
import { formatDateOnly } from '../utils/formatters.ts';

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let active = true;
    directoryService
      .getDashboardSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  return (
    <PortalLayout title="Campus Directory Overview" breadcrumb="Dashboard">
      <div className="space-y-6">
        {/* Hero Campus Welcome Banner */}
        <section className="relative rounded-2xl overflow-hidden bg-[#0B3B6F] text-white border border-slate-200">
          <img
            src={CAMPUS_BANNER_IMAGE}
            alt="UR Rukara Campus"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#07264A]/95 via-[#0B3B6F]/85 to-[#0B3B6F]/60"
            aria-hidden="true"
          />
          <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-[#F3D58D] tracking-wide">
                {summary?.campus_name || 'UR Rukara Campus'} · Academic Year{' '}
                {summary?.academic_year || '2026–2027'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance">
                Welcome back, {user?.full_name}
              </h2>
              <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
                Browse verified student leadership contacts, office locations, and official
                responsibilities across the Guild Council and Class Representatives from Level 1 to
                Level 4.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/guild-council"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white text-[#0B3B6F] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Guild Council</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/class-representatives"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white border border-white/40 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Class Representatives</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Sample Data Notice */}
        {summary?.show_sample_data_notice && (
          <div className="bg-[#FBF6EA] border border-[#E7D3A1] rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-slate-800">
            <Info className="w-4 h-4 text-[#9A6F12] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-semibold">Development Sample Directory:</span> Profiles shown
              below are clearly labeled placeholder records for 2026–2027 validation prior to
              connecting the official campus database.
            </p>
          </div>
        )}

        {/* Global Quick Search Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by student leader name, position, programme, academic level (L1–L4), or office number..."
                aria-label="Search campus directory"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Search Directory
            </button>
          </form>
        </section>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {/* Statistics Cards */}
        <section
          aria-label="Directory statistics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
              >
                <div className="h-4 bg-slate-100 rounded w-1/2" />
                <div className="h-8 bg-slate-100 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
              </div>
            ))
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Guild Council Members</span>
                  <Users className="w-4 h-4 text-[#0B3B6F]" />
                </div>
                <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {summary?.total_guild_council ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {summary?.active_guild_council ?? 0} active mandates
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Class Representatives</span>
                  <GraduationCap className="w-4 h-4 text-[#0B3B6F]" />
                </div>
                <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {summary?.total_class_reps ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Across Level 1 to Level 4
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Registered Users</span>
                  <UserCheck className="w-4 h-4 text-[#0B3B6F]" />
                </div>
                <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {summary?.total_registered_users ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {summary?.active_users ?? 0} active authorized accounts
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Academic Levels</span>
                  <Building2 className="w-4 h-4 text-[#0B3B6F]" />
                </div>
                <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {summary?.active_levels_count ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  UR Rukara Campus · {summary?.academic_year || '2026–2027'}
                </p>
              </div>
            </>
          )}
        </section>

        {/* Recently Updated Profiles & Campus Announcements */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recently Updated Profiles */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recently Updated Profiles
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest Guild Council and Class Representative updates
                </p>
              </div>
              <Link
                to="/guild-council"
                className="text-xs font-semibold text-[#0B3B6F] hover:underline whitespace-nowrap"
              >
                View directory
              </Link>
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="py-3.5 flex items-center gap-3 animate-pulse">
                    <div className="w-11 h-11 rounded-xl bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-slate-100 rounded w-1/3" />
                      <div className="h-3 bg-slate-100 rounded w-1/2" />
                    </div>
                  </div>
                ))
              ) : (
                <>
                  {summary?.recently_updated_guild.map((member) => (
                    <div
                      key={member.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Avatar src={member.photo_url} name={member.full_name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {member.full_name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {member.position} · {member.office_number}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="hidden sm:inline text-xs text-slate-400 tabular-nums">
                          {formatDateOnly(member.updated_at)}
                        </span>
                        <Link
                          to={`/guild-council/${member.id}`}
                          className="px-3 py-1.5 text-xs font-medium text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg transition-colors whitespace-nowrap"
                        >
                          Profile
                        </Link>
                      </div>
                    </div>
                  ))}
                  {summary?.recently_updated_reps.map((rep) => (
                    <div
                      key={rep.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Avatar src={rep.photo_url} name={rep.full_name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {rep.full_name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {rep.level} · {rep.programme}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="hidden sm:inline text-xs text-slate-400 tabular-nums">
                          {formatDateOnly(rep.updated_at)}
                        </span>
                        <Link
                          to={`/class-representatives/${rep.id}`}
                          className="px-3 py-1.5 text-xs font-medium text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg transition-colors whitespace-nowrap"
                        >
                          Profile
                        </Link>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </section>

          {/* Campus Announcements */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Campus Information & Notices
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Official URSU Rukara bulletins
                </p>
              </div>
              <Bell className="w-4 h-4 text-[#C5962C]" />
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="py-4 space-y-2 animate-pulse">
                    <div className="h-4 bg-slate-100 rounded w-2/3" />
                    <div className="h-3 bg-slate-100 rounded w-full" />
                  </div>
                ))
              ) : summary?.announcements.length === 0 ? (
                <p className="py-8 text-sm text-slate-500 text-center">
                  No active campus announcements at this time.
                </p>
              ) : (
                summary?.announcements.map((item) => (
                  <article key={item.id} className="py-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-[#0B3B6F]">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateOnly(item.published_at)}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                    <p className="text-xs text-slate-400">Issued by {item.author_name}</p>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </PortalLayout>
  );
}
