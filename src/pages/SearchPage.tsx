import { Building2, Mail, Phone, Search, SearchX } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar } from '../components/Avatar.tsx';
import { PortalLayout } from '../layouts/PortalLayout.tsx';
import { directoryService } from '../services/directoryService.ts';
import type { GlobalSearchResults } from '../types/index.ts';
import { formatLevelLabel, safeMailtoHref, safeTelHref } from '../utils/formatters.ts';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'guild' | 'reps'>('all');
  const [results, setResults] = useState<GlobalSearchResults | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setQueryInput(q);
    let active = true;
    setLoading(true);
    directoryService
      .searchDirectory(q)
      .then((data) => {
        if (active) setResults(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = queryInput.trim();
    setSearchParams(trimmed ? { q: trimmed } : {});
  };

  const guildList = results?.guild_council || [];
  const repList = results?.class_representatives || [];
  const showGuild = categoryFilter === 'all' || categoryFilter === 'guild';
  const showReps = categoryFilter === 'all' || categoryFilter === 'reps';
  const visibleTotal = (showGuild ? guildList.length : 0) + (showReps ? repList.length : 0);

  return (
    <PortalLayout title="Global Directory Search" breadcrumb="Search">
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search names, Guild positions, L1–L4 levels, B.Ed. programmes, office numbers..."
                aria-label="Global directory search"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { key: 'all', label: `All (${guildList.length + repList.length})` },
                { key: 'guild', label: `Guild Council (${guildList.length})` },
                { key: 'reps', label: `Class Reps (${repList.length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategoryFilter(tab.key as 'all' | 'guild' | 'reps')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    categoryFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {searchParams.get('q') && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="text-xs font-medium text-[#0B3B6F] hover:underline"
              >
                Clear search query
              </button>
            )}
          </div>
        </section>

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-xl bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-100 rounded w-1/3" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleTotal === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <SearchX className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              No matching campus records found
            </h2>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Try searching with a different leader name, office code (e.g. A-101), level (L1–L4),
              or programme name.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {showGuild && guildList.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-sm font-semibold text-slate-700">
                  Guild Council ({guildList.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {guildList.map((m) => (
                    <div
                      key={m.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Avatar src={m.photo_url} name={m.full_name} size="md" />
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-medium text-[#0B3B6F] truncate">
                            {m.position}
                          </p>
                          <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                            {m.full_name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Building2 className="w-3 h-3" />
                              {m.office_number}
                            </span>
                            <a
                              href={safeTelHref(m.phone)}
                              className="inline-flex items-center gap-1 hover:text-[#0B3B6F] tabular-nums"
                            >
                              <Phone className="w-3 h-3" />
                              {m.phone}
                            </a>
                          </div>
                        </div>
                      </div>
                      <Link
                        to={`/guild-council/${m.id}`}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg whitespace-nowrap shrink-0"
                      >
                        View
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {showReps && repList.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-sm font-semibold text-slate-700">
                  Class Representatives ({repList.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {repList.map((r) => (
                    <div
                      key={r.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Avatar src={r.photo_url} name={r.full_name} size="md" />
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-medium text-[#0B3B6F] truncate">
                            {formatLevelLabel(r.level)} · {r.class_group}
                          </p>
                          <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                            {r.full_name}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">{r.programme}</p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <a
                              href={safeMailtoHref(r.email)}
                              className="inline-flex items-center gap-1 hover:text-[#0B3B6F] truncate"
                            >
                              <Mail className="w-3 h-3" />
                              {r.email}
                            </a>
                          </div>
                        </div>
                      </div>
                      <Link
                        to={`/class-representatives/${r.id}`}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg whitespace-nowrap shrink-0"
                      >
                        View
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
