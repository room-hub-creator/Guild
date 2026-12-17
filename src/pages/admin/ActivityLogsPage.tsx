import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import type { ActivityLog } from '../../types/index.ts';
import { formatDateTime, formatRoleLabel } from '../../utils/formatters.ts';

export function ActivityLogsPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');

  useEffect(() => {
    adminService
      .getActivityLogs()
      .then(setLogs)
      .catch((err) =>
        notify({
          variant: 'error',
          title: 'Failed to load activity logs',
          message: err instanceof Error ? err.message : undefined,
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  const entityTypes = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.entity_type))).sort();
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== 'all' && log.entity_type !== entityFilter) return false;
      if (!q) return true;
      return [log.actor_name, log.actor_email, log.action, log.details, log.entity_id]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [logs, search, entityFilter]);

  return (
    <AdminLayout
      title="Security & Activity Logs"
      subtitle="Immutable audit trail of authentication events and administrative changes"
    >
      <div className="space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, action, or details..."
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              aria-label="Filter by entity type"
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="all">All Entities</option>
              {entityTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
              {filtered.length} events
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Loading audit trail...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No matching audit log entries.
                    </td>
                  </tr>
                ) : (
                  filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateTime(log.timestamp)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{log.actor_name}</p>
                        <p className="text-slate-500">
                          {log.actor_email} · {formatRoleLabel(log.actor_role)}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#0B3B6F] whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {log.entity_type} ({log.entity_id})
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-md">{log.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
