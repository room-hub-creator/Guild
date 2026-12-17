import { zodResolver } from '@hookform/resolvers/zod';
import {
  Bell,
  GraduationCap,
  KeyRound,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import { directoryService } from '../../services/directoryService.ts';
import type {
  CampusAnnouncement,
  DashboardSummary,
  PasswordResetRequest,
} from '../../types/index.ts';
import { formatDateOnly, formatDateTime } from '../../utils/formatters.ts';

const announcementSchema = z.object({
  title: z.string().trim().min(4, 'Enter an announcement title.'),
  category: z.string().trim().min(2, 'Enter a category.'),
  summary: z.string().trim().min(10, 'Enter announcement details (minimum 10 characters).'),
});

type AnnouncementFormValues = z.infer<typeof announcementSchema>;

export function AdminOverviewPage() {
  const { notify } = useToast();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [announcements, setAnnouncements] = useState<CampusAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);

  const form = useForm<AnnouncementFormValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      title: '',
      category: 'Governance',
      summary: '',
    },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [dash, resets] = await Promise.all([
        directoryService.getDashboardSummary(),
        adminService.getResetRequests(),
      ]);
      setSummary(dash);
      setAnnouncements(dash.announcements);
      setResetRequests(resets.filter((r) => r.status === 'pending'));
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to load admin overview',
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreateAnnouncement = async (values: AnnouncementFormValues) => {
    try {
      const created = await adminService.createAnnouncement(values);
      setAnnouncements((prev) => [created, ...prev]);
      form.reset({ title: '', category: 'Governance', summary: '' });
      notify({ variant: 'success', title: 'Campus announcement published' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to publish announcement',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await adminService.deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      notify({ variant: 'success', title: 'Announcement removed' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to remove announcement',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <AdminLayout
      title="Administration Overview"
      subtitle="Manage URSU Rukara Campus directory records, user accounts, and notices"
    >
      <div className="space-y-6">
        {/* Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Link
            to="/admin/guild-council"
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0B3B6F]/40 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Guild Council</span>
              <Users className="w-4 h-4 text-[#0B3B6F]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : summary?.total_guild_council ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#0B3B6F] font-medium">Manage council records</p>
          </Link>

          <Link
            to="/admin/class-representatives"
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0B3B6F]/40 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Class Representatives</span>
              <GraduationCap className="w-4 h-4 text-[#0B3B6F]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : summary?.total_class_reps ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#0B3B6F] font-medium">Manage L1–L4 reps</p>
          </Link>

          <Link
            to="/admin/users"
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0B3B6F]/40 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Authorized Users</span>
              <UserCheck className="w-4 h-4 text-[#0B3B6F]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : summary?.total_registered_users ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#0B3B6F] font-medium">
              Provision & manage access
            </p>
          </Link>

          <Link
            to="/admin/users"
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0B3B6F]/40 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Pending Password Resets</span>
              <KeyRound className="w-4 h-4 text-[#C5962C]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {loading ? '—' : resetRequests.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Review reset queue</p>
          </Link>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Publish Announcement */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0B3B6F]" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Publish Campus Notice
              </h2>
            </div>

            <form
              onSubmit={form.handleSubmit(handleCreateAnnouncement)}
              className="space-y-3.5"
              noValidate
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  {...form.register('title')}
                  placeholder="e.g. Semester II Guild Assembly Schedule"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                />
                {form.formState.errors.title && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.title.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  {...form.register('category')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                >
                  <option value="Governance">Governance</option>
                  <option value="Academic Affairs">Academic Affairs</option>
                  <option value="Student Welfare">Student Welfare</option>
                  <option value="System Notice">System Notice</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Summary</label>
                <textarea
                  rows={3}
                  {...form.register('summary')}
                  placeholder="Concise official announcement for campus members..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                />
                {form.formState.errors.summary && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.summary.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Publish Notice</span>
              </button>
            </form>
          </section>

          {/* Active Notices & Reset Queue */}
          <section className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                Active Campus Notices ({announcements.length})
              </h2>
              <div className="divide-y divide-slate-100 mt-2">
                {announcements.length === 0 ? (
                  <p className="py-6 text-sm text-slate-500 text-center">
                    No active campus notices.
                  </p>
                ) : (
                  announcements.map((item) => (
                    <div
                      key={item.id}
                      className="py-3.5 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-slate-500">
                          {item.category} ·{' '}
                          <span className="tabular-nums">{formatDateOnly(item.published_at)}</span>
                        </p>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600">{item.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(item.id)}
                        className="p-2 text-slate-400 hover:text-red-700 rounded-lg shrink-0"
                        aria-label={`Remove announcement ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {resetRequests.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Pending Password Reset Requests
                  </h2>
                  <Link
                    to="/admin/users"
                    className="text-xs font-semibold text-[#0B3B6F] hover:underline"
                  >
                    Resolve in Manage Users
                  </Link>
                </div>
                <div className="divide-y divide-slate-100 mt-2">
                  {resetRequests.map((req) => (
                    <div key={req.id} className="py-3 flex items-center justify-between text-sm">
                      <span className="font-mono text-xs text-slate-800">{req.email}</span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatDateTime(req.requested_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminLayout>
  );
}
