import { Building2, GraduationCap, Mail, Phone, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { PortalLayout } from '../layouts/PortalLayout.tsx';
import { directoryService } from '../services/directoryService.ts';
import type { AcademicLevelCode, ClassRepresentative } from '../types/index.ts';
import { formatLevelLabel, safeMailtoHref, safeTelHref } from '../utils/formatters.ts';

const LEVEL_TABS: { key: 'ALL' | AcademicLevelCode; label: string }[] = [
  { key: 'ALL', label: 'All Levels' },
  { key: 'L1', label: 'Level 1 (L1)' },
  { key: 'L2', label: 'Level 2 (L2)' },
  { key: 'L3', label: 'Level 3 (L3)' },
  { key: 'L4', label: 'Level 4 (L4)' },
];

export function ClassRepsPage() {
  const { isAdmin } = useAuth();
  const [reps, setReps] = useState<ClassRepresentative[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedLevel, setSelectedLevel] = useState<'ALL' | AcademicLevelCode>('L1');
  const [programmeFilter, setProgrammeFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    directoryService
      .getClassReps(isAdmin)
      .then((data) => {
        if (active) setReps(data);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : 'Unable to load Class Representatives.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const programmes = useMemo(() => {
    const relevant =
      selectedLevel === 'ALL' ? reps : reps.filter((r) => r.level === selectedLevel);
    return Array.from(new Set(relevant.map((r) => r.programme))).sort();
  }, [reps, selectedLevel]);

  const countsByLevel = useMemo(() => {
    return {
      ALL: reps.length,
      L1: reps.filter((r) => r.level === 'L1').length,
      L2: reps.filter((r) => r.level === 'L2').length,
      L3: reps.filter((r) => r.level === 'L3').length,
      L4: reps.filter((r) => r.level === 'L4').length,
    };
  }, [reps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reps
      .filter((rep) => {
        if (selectedLevel !== 'ALL' && rep.level !== selectedLevel) return false;
        if (programmeFilter !== 'all' && rep.programme !== programmeFilter) return false;
        if (!q) return true;
        return [
          rep.full_name,
          rep.programme,
          rep.class_group,
          rep.level,
          rep.email,
          rep.office_number || '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [reps, selectedLevel, programmeFilter, search]);

  return (
    <PortalLayout title="Class Representatives Directory" breadcrumb="Class Representatives">
      <div className="space-y-6">
        {/* Level Tabs + Filters */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div
            role="tablist"
            aria-label="Academic level filter"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit"
          >
            {LEVEL_TABS.map((tab) => {
              const active = selectedLevel === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedLevel(tab.key);
                    setProgrammeFilter('all');
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#0B3B6F] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {tab.label} ({countsByLevel[tab.key]})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by representative name, programme, or class group..."
                aria-label="Search class representatives"
                className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              />
            </div>
            <div className="md:col-span-5">
              <select
                value={programmeFilter}
                onChange={(e) => setProgrammeFilter(e.target.value)}
                aria-label="Filter by academic programme"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              >
                <option value="all">All Academic Programmes</option>
                {programmes.map((prog) => (
                  <option key={prog} value={prog}>
                    {prog}
                  </option>
                ))}
              </select>
            </div>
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

        {/* Representatives Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-100 rounded w-2/3" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
                <div className="h-9 bg-slate-100 rounded w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <GraduationCap className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              No Class Representatives found
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              No representatives match the selected academic level and search query.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedLevel('ALL');
                setProgrammeFilter('all');
                setSearch('');
              }}
              className="mt-4 px-4 py-2 text-sm font-medium text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg transition-colors"
            >
              Show All Levels
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((rep) => (
              <article
                key={rep.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <Avatar src={rep.photo_url} name={rep.full_name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#0B3B6F]">
                        {formatLevelLabel(rep.level)} · {rep.class_group}
                      </p>
                      <h2 className="font-display text-base font-bold text-slate-900 truncate mt-0.5">
                        {rep.full_name}
                      </h2>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{rep.programme}</p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    {rep.office_number && (
                      <div className="flex items-center gap-2.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono text-slate-700 truncate">
                          {rep.office_number}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a
                        href={safeTelHref(rep.phone)}
                        className="hover:text-[#0B3B6F] hover:underline tabular-nums truncate"
                      >
                        {rep.phone}
                      </a>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a
                        href={safeMailtoHref(rep.email)}
                        className="hover:text-[#0B3B6F] hover:underline truncate"
                      >
                        {rep.email}
                      </a>
                    </div>
                  </div>
                </div>

                <Link
                  to={`/class-representatives/${rep.id}`}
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
