import { ArrowUpDown, Building2, Mail, Phone, Search, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { PortalLayout } from '../layouts/PortalLayout.tsx';
import { directoryService } from '../services/directoryService.ts';
import type { GuildCouncilMember } from '../types/index.ts';
import { safeMailtoHref, safeTelHref } from '../utils/formatters.ts';

export function GuildCouncilPage() {
  const { isAdmin } = useAuth();
  const [members, setMembers] = useState<GuildCouncilMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    let active = true;
    directoryService
      .getGuildCouncil(isAdmin)
      .then((data) => {
        if (active) setMembers(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load Guild Council.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const positions = useMemo(() => {
    return Array.from(new Set(members.map((m) => m.position))).sort();
  }, [members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members
      .filter((member) => {
        if (statusFilter !== 'all' && member.status !== statusFilter) return false;
        if (positionFilter !== 'all' && member.position !== positionFilter) return false;
        if (!q) return true;
        return [
          member.full_name,
          member.position,
          member.office_number,
          member.email,
          ...member.responsibilities,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const cmp = a.full_name.localeCompare(b.full_name);
        return sortOrder === 'asc' ? cmp : -cmp;
      });
  }, [members, search, positionFilter, statusFilter, sortOrder]);

  return (
    <PortalLayout title="Guild Council Directory" breadcrumb="Guild Council">
      <div className="space-y-6">
        {/* Filter Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, office, or responsibility..."
                aria-label="Search Guild Council members"
                className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={positionFilter}
                onChange={(e) => setPositionFilter(e.target.value)}
                aria-label="Filter by Guild Council position"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              >
                <option value="all">All Positions</option>
                {positions.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                aria-label="Filter by status"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              >
                <option value="active">Active Only</option>
                {isAdmin && <option value="inactive">Inactive Only</option>}
                {isAdmin && <option value="all">All Statuses</option>}
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <ArrowUpDown className="w-4 h-4 text-slate-500" />
                <span>{sortOrder === 'asc' ? 'Name A–Z' : 'Name Z–A'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span className="tabular-nums">
              Showing {filtered.length} of {members.length} Guild Council records
            </span>
            <span>Academic Year 2026–2027</span>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {/* Directory Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-slate-100" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-100 rounded w-2/3" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-3 bg-slate-100 rounded w-4/5" />
                <div className="h-9 bg-slate-100 rounded w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              No Guild Council members match your criteria
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Try clearing your search filter or selecting another position.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPositionFilter('all');
                setStatusFilter('active');
              }}
              className="mt-4 px-4 py-2 text-sm font-medium text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((member) => (
              <article
                key={member.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <Avatar src={member.photo_url} name={member.full_name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#0B3B6F] truncate">
                        {member.position}
                      </p>
                      <h2 className="font-display text-base font-bold text-slate-900 truncate mt-0.5">
                        {member.full_name}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {member.status === 'active' ? 'Active Mandate' : 'Inactive'}
                        {member.is_sample_data ? ' · Sample Data' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-slate-700 truncate">
                        {member.office_number}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a
                        href={safeTelHref(member.phone)}
                        className="hover:text-[#0B3B6F] hover:underline tabular-nums truncate"
                      >
                        {member.phone}
                      </a>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a
                        href={safeMailtoHref(member.email)}
                        className="hover:text-[#0B3B6F] hover:underline truncate"
                      >
                        {member.email}
                      </a>
                    </div>
                  </div>
                </div>

                <Link
                  to={`/guild-council/${member.id}`}
                  className="w-full inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
                >
                  View Profile
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
