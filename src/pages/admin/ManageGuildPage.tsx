import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Avatar } from '../../components/Avatar.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import { directoryService } from '../../services/directoryService.ts';
import type { GuildCouncilMember, ResponsibilityTemplate } from '../../types/index.ts';
import { readImageFileAsDataUrl } from '../../utils/formatters.ts';

const guildSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.'),
  position: z.string().trim().min(2, 'Position is required.'),
  gender: z.string().trim().optional(),
  phone: z.string().trim().min(6, 'Phone number is required.'),
  email: z.string().trim().email('Valid email is required.'),
  office_number: z.string().trim().min(1, 'Office number is required.'),
  office_location: z.string().trim().min(2, 'Office location is required.'),
  department: z.string().trim().optional(),
  working_hours: z.string().trim().optional(),
  academic_year: z.string().trim().min(4, 'Academic year is required.'),
  date_appointed: z.string().trim().min(4, 'Date appointed is required.'),
  status: z.enum(['active', 'inactive']),
  biography: z.string().trim().min(10, 'Short biography is required.'),
  responsibilities_text: z
    .string()
    .trim()
    .min(5, 'Enter at least one responsibility (one per line).'),
  specific_duties_text: z.string().optional(),
  photo_url: z.string().optional(),
});

type GuildFormValues = z.infer<typeof guildSchema>;

export function ManageGuildPage() {
  const { notify } = useToast();
  const [members, setMembers] = useState<GuildCouncilMember[]>([]);
  const [templates, setTemplates] = useState<ResponsibilityTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<GuildCouncilMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GuildCouncilMember | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const form = useForm<GuildFormValues>({
    resolver: zodResolver(guildSchema),
  });

  const loadMembers = async () => {
    setLoading(true);
    try {
      const [list, tpls] = await Promise.all([
        directoryService.getGuildCouncil(true),
        adminService.getResponsibilityTemplates(),
      ]);
      setMembers(list);
      setTemplates(tpls.filter((t) => t.category === 'guild_council'));
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to load Guild Council',
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMembers();
  }, []);

  const openCreateModal = () => {
    setEditingMember(null);
    form.reset({
      full_name: '',
      position: '',
      gender: '',
      phone: '+250 788 ',
      email: '',
      office_number: 'Office A-',
      office_location: 'URSU Student Center, Block A, Rukara Campus',
      department: 'College of Education',
      working_hours: 'Mon–Fri · 09:00–17:00',
      academic_year: '2026–2027',
      date_appointed: '2026-09-15',
      status: 'active',
      biography: '',
      responsibilities_text: '',
      specific_duties_text: '',
      photo_url: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (member: GuildCouncilMember) => {
    setEditingMember(member);
    form.reset({
      full_name: member.full_name,
      position: member.position,
      gender: member.gender || '',
      phone: member.phone,
      email: member.email,
      office_number: member.office_number,
      office_location: member.office_location,
      department: member.department || '',
      working_hours: member.working_hours || '',
      academic_year: member.academic_year,
      date_appointed: member.date_appointed,
      status: member.status,
      biography: member.biography,
      responsibilities_text: member.responsibilities.join('\n'),
      specific_duties_text: (member.specific_duties || []).join('\n'),
      photo_url: member.photo_url || '',
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      form.setValue('photo_url', dataUrl, { shouldDirty: true });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Photo upload rejected',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const applyTemplate = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    form.setValue('responsibilities_text', tpl.items.join('\n'), { shouldValidate: true });
  };

  const onSubmit = async (values: GuildFormValues) => {
    const responsibilities = values.responsibilities_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const specific_duties = (values.specific_duties_text || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      full_name: values.full_name,
      position: values.position,
      gender: values.gender || undefined,
      phone: values.phone,
      email: values.email,
      office_number: values.office_number,
      office_location: values.office_location,
      department: values.department || undefined,
      working_hours: values.working_hours || undefined,
      academic_year: values.academic_year,
      date_appointed: values.date_appointed,
      status: values.status,
      biography: values.biography,
      responsibilities,
      specific_duties,
      photo_url: values.photo_url || '',
    };

    try {
      if (editingMember) {
        const updated = await adminService.updateGuildMember(editingMember.id, payload);
        setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        notify({ variant: 'success', title: 'Guild Council member updated' });
      } else {
        const created = await adminService.createGuildMember(payload);
        setMembers((prev) => [created, ...prev]);
        notify({ variant: 'success', title: 'Guild Council member added' });
      }
      setModalOpen(false);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Save failed',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const toggleStatus = async (member: GuildCouncilMember) => {
    const nextStatus = member.status === 'active' ? 'inactive' : 'active';
    try {
      const updated = await adminService.updateGuildMember(member.id, { status: nextStatus });
      setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      notify({
        variant: 'success',
        title: `Member marked ${nextStatus}`,
        message: member.full_name,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Status update failed',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminService.deleteGuildMember(deleteTarget.id);
      setMembers((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      notify({ variant: 'success', title: 'Guild Council member deleted' });
      setDeleteTarget(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Delete failed',
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
      [m.full_name, m.position, m.office_number, m.email].join(' ').toLowerCase().includes(q),
    );
  }, [members, search]);

  const currentPhoto = form.watch('photo_url');
  const currentName = form.watch('full_name') || 'Leader';

  return (
    <AdminLayout
      title="Manage Guild Council"
      subtitle="Add, edit, activate, or remove Guild Council leadership profiles"
      action={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Guild Member</span>
        </button>
      }
    >
      <div className="space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter Guild Council members..."
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
            />
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} total records
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Position</th>
                  <th className="py-3 px-4">Office</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Loading Guild Council records...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No Guild Council members found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={member.photo_url} name={member.full_name} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {member.full_name}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {member.academic_year}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{member.position}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">
                        {member.office_number}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <p className="tabular-nums">{member.phone}</p>
                        <p className="text-slate-500">{member.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleStatus(member)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:underline whitespace-nowrap"
                        >
                          {member.status === 'active' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5 text-amber-700" />
                              <span>Inactive</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/guild-council/${member.id}`}
                            className="p-2 text-slate-500 hover:text-[#0B3B6F] rounded-lg"
                            title="View Public Profile"
                            aria-label={`View ${member.full_name}`}
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            className="p-2 text-slate-500 hover:text-[#0B3B6F] rounded-lg"
                            title="Edit Member"
                            aria-label={`Edit ${member.full_name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(member)}
                            className="p-2 text-slate-500 hover:text-red-700 rounded-lg"
                            title="Delete Member"
                            aria-label={`Delete ${member.full_name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {editingMember ? 'Edit Guild Council Member' : 'Add Guild Council Member'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="p-6 overflow-y-auto space-y-5"
              noValidate
            >
              {/* Photo Upload */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
                <Avatar src={currentPhoto} name={currentName} size="lg" />
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-900">Profile Photograph</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                    {currentPhoto && (
                      <button
                        type="button"
                        onClick={() => form.setValue('photo_url', '')}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 rounded-lg"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">PNG, JPEG, or WebP under 1.2 MB.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    {...form.register('full_name')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.full_name && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.full_name.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Position / Title
                  </label>
                  <input
                    type="text"
                    {...form.register('position')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.position && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.position.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    {...form.register('email')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.email && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    {...form.register('phone')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.phone && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.phone.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Office Number
                  </label>
                  <input
                    type="text"
                    {...form.register('office_number')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.office_number && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.office_number.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Office Location
                  </label>
                  <input
                    type="text"
                    {...form.register('office_location')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department / Faculty
                  </label>
                  <input
                    type="text"
                    {...form.register('department')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Working Hours
                  </label>
                  <input
                    type="text"
                    {...form.register('working_hours')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    {...form.register('academic_year')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date Appointed
                  </label>
                  <input
                    type="date"
                    {...form.register('date_appointed')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Gender (Optional)
                  </label>
                  <input
                    type="text"
                    {...form.register('gender')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    {...form.register('status')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Short Biography
                </label>
                <textarea
                  rows={3}
                  {...form.register('biography')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {form.formState.errors.biography && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.biography.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Main Responsibilities (one per line)
                  </label>
                  {templates.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) applyTemplate(e.target.value);
                      }}
                      className="text-xs border border-slate-200 rounded px-2 py-1 text-slate-600"
                    >
                      <option value="">Import from template...</option>
                      {templates.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <textarea
                  rows={4}
                  {...form.register('responsibilities_text')}
                  placeholder="Enter one responsibility per line..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {form.formState.errors.responsibilities_text && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.responsibilities_text.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Specific Operational Duties (optional, one per line)
                </label>
                <textarea
                  rows={3}
                  {...form.register('specific_duties_text')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={form.formState.isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg disabled:opacity-60"
                >
                  {form.formState.isSubmitting
                    ? 'Saving...'
                    : editingMember
                      ? 'Save Changes'
                      : 'Create Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Guild Council Member"
        description={`Are you sure you want to remove ${deleteTarget?.full_name} (${deleteTarget?.position}) from the directory? This action is logged.`}
        confirmLabel="Delete Member"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
