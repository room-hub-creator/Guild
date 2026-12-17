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
import type {
  AcademicLevelCode,
  ClassRepresentative,
  ResponsibilityTemplate,
} from '../../types/index.ts';
import { formatLevelLabel, readImageFileAsDataUrl } from '../../utils/formatters.ts';

const repSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.'),
  level: z.enum(['L1', 'L2', 'L3', 'L4']),
  programme: z.string().trim().min(2, 'Programme is required.'),
  class_group: z.string().trim().min(2, 'Class or group is required.'),
  phone: z.string().trim().min(6, 'Phone number is required.'),
  email: z.string().trim().email('Valid email is required.'),
  office_number: z.string().trim().optional(),
  academic_year: z.string().trim().min(4, 'Academic year is required.'),
  status: z.enum(['active', 'inactive']),
  biography: z.string().trim().min(10, 'Short biography is required.'),
  responsibilities_text: z
    .string()
    .trim()
    .min(5, 'Enter at least one responsibility (one per line).'),
  photo_url: z.string().optional(),
});

type RepFormValues = z.infer<typeof repSchema>;

export function ManageClassRepsPage() {
  const { notify } = useToast();
  const [reps, setReps] = useState<ClassRepresentative[]>([]);
  const [templates, setTemplates] = useState<ResponsibilityTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState<'ALL' | AcademicLevelCode>('ALL');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRep, setEditingRep] = useState<ClassRepresentative | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassRepresentative | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const form = useForm<RepFormValues>({
    resolver: zodResolver(repSchema),
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      directoryService.getClassReps(true),
      adminService.getResponsibilityTemplates(),
    ])
      .then(([list, tpls]) => {
        if (!active) return;
        setReps(list);
        setTemplates(tpls.filter((t) => t.category === 'class_representative'));
      })
      .catch((err) => {
        if (active) {
          notify({
            variant: 'error',
            title: 'Failed to load Class Representatives',
            message: err instanceof Error ? err.message : undefined,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingRep(null);
    const defaultTpl = templates[0]?.items.join('\n') || '';
    form.reset({
      full_name: '',
      level: 'L1',
      programme: 'B.Ed. Mathematics & Physics',
      class_group: 'Group A',
      phone: '+250 788 ',
      email: '',
      office_number: '',
      academic_year: '2026–2027',
      status: 'active',
      biography: '',
      responsibilities_text: defaultTpl,
      photo_url: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (rep: ClassRepresentative) => {
    setEditingRep(rep);
    form.reset({
      full_name: rep.full_name,
      level: rep.level,
      programme: rep.programme,
      class_group: rep.class_group,
      phone: rep.phone,
      email: rep.email,
      office_number: rep.office_number || '',
      academic_year: rep.academic_year,
      status: rep.status,
      biography: rep.biography,
      responsibilities_text: rep.responsibilities.join('\n'),
      photo_url: rep.photo_url || '',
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

  const onSubmit = async (values: RepFormValues) => {
    const responsibilities = values.responsibilities_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      full_name: values.full_name,
      level: values.level,
      programme: values.programme,
      class_group: values.class_group,
      phone: values.phone,
      email: values.email,
      office_number: values.office_number || undefined,
      academic_year: values.academic_year,
      status: values.status,
      biography: values.biography,
      responsibilities,
      photo_url: values.photo_url || '',
    };

    try {
      if (editingRep) {
        const updated = await adminService.updateClassRep(editingRep.id, payload);
        setReps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        notify({ variant: 'success', title: 'Class Representative updated' });
      } else {
        const created = await adminService.createClassRep(payload);
        setReps((prev) => [created, ...prev]);
        notify({ variant: 'success', title: 'Class Representative added' });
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

  const toggleStatus = async (rep: ClassRepresentative) => {
    const nextStatus = rep.status === 'active' ? 'inactive' : 'active';
    try {
      const updated = await adminService.updateClassRep(rep.id, { status: nextStatus });
      setReps((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      notify({ variant: 'success', title: `Representative marked ${nextStatus}` });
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
      await adminService.deleteClassRep(deleteTarget.id);
      setReps((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      notify({ variant: 'success', title: 'Class Representative removed' });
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
    return reps.filter((r) => {
      if (levelFilter !== 'ALL' && r.level !== levelFilter) return false;
      if (!q) return true;
      return [r.full_name, r.programme, r.class_group, r.email, r.level]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [reps, levelFilter, search]);

  const currentPhoto = form.watch('photo_url');
  const currentName = form.watch('full_name') || 'Rep';

  return (
    <AdminLayout
      title="Manage Class Representatives"
      subtitle="Assign Level 1–4 representatives, programmes, class groups, and responsibilities"
      action={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Representative</span>
        </button>
      }
    >
      <div className="space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(['ALL', 'L1', 'L2', 'L3', 'L4'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  levelFilter === lvl
                    ? 'bg-[#0B3B6F] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'ALL' ? 'All Levels' : lvl}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, programme, or group..."
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Representative</th>
                  <th className="py-3 px-4">Level</th>
                  <th className="py-3 px-4">Programme & Group</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Loading Class Representatives...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No Class Representatives match your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((rep) => (
                    <tr key={rep.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={rep.photo_url} name={rep.full_name} size="sm" />
                          <p className="font-semibold text-slate-900">{rep.full_name}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0B3B6F]">
                        {formatLevelLabel(rep.level)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-800 text-sm">{rep.programme}</p>
                        <p className="text-xs text-slate-500">{rep.class_group}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <p className="tabular-nums">{rep.phone}</p>
                        <p className="text-slate-500">{rep.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleStatus(rep)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:underline whitespace-nowrap"
                        >
                          {rep.status === 'active' ? (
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
                            to={`/class-representatives/${rep.id}`}
                            className="p-2 text-slate-500 hover:text-[#0B3B6F] rounded-lg"
                            aria-label={`View ${rep.full_name}`}
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(rep)}
                            className="p-2 text-slate-500 hover:text-[#0B3B6F] rounded-lg"
                            aria-label={`Edit ${rep.full_name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(rep)}
                            className="p-2 text-slate-500 hover:text-red-700 rounded-lg"
                            aria-label={`Delete ${rep.full_name}`}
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
                {editingRep ? 'Edit Class Representative' : 'Add Class Representative'}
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
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
                <Avatar src={currentPhoto} name={currentName} size="lg" />
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-900">Profile Photograph</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg cursor-pointer">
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
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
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
                    Academic Level
                  </label>
                  <select
                    {...form.register('level')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="L1">Level 1 (L1)</option>
                    <option value="L2">Level 2 (L2)</option>
                    <option value="L3">Level 3 (L3)</option>
                    <option value="L4">Level 4 (L4)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Programme
                  </label>
                  <input
                    type="text"
                    {...form.register('programme')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.programme && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.programme.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Class / Group
                  </label>
                  <input
                    type="text"
                    {...form.register('class_group')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {form.formState.errors.class_group && (
                    <p className="text-xs text-red-700 mt-1">
                      {form.formState.errors.class_group.message}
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
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address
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
                    Office / Desk Number (Optional)
                  </label>
                  <input
                    type="text"
                    {...form.register('office_number')}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Responsibilities (one per line)
                </label>
                <textarea
                  rows={4}
                  {...form.register('responsibilities_text')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {form.formState.errors.responsibilities_text && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.responsibilities_text.message}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={form.formState.isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg"
                >
                  {form.formState.isSubmitting
                    ? 'Saving...'
                    : editingRep
                      ? 'Save Changes'
                      : 'Create Representative'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Class Representative"
        description={`Remove ${deleteTarget?.full_name} (${deleteTarget?.level} · ${deleteTarget?.programme}) from the directory?`}
        confirmLabel="Delete Representative"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
