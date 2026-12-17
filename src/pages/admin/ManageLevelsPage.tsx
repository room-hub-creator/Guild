import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Pencil, Plus, Trash2, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import { directoryService } from '../../services/directoryService.ts';
import type { AcademicLevel } from '../../types/index.ts';

const levelSchema = z.object({
  level_code: z.enum(['L1', 'L2', 'L3', 'L4']),
  level_name: z.string().trim().min(2, 'Level name is required.'),
  academic_year: z.string().trim().min(4, 'Academic year is required.'),
  programmes_text: z.string().trim().min(3, 'Enter at least one programme (one per line).'),
  status: z.enum(['active', 'inactive']),
});

type LevelFormValues = z.infer<typeof levelSchema>;

export function ManageLevelsPage() {
  const { notify } = useToast();
  const [levels, setLevels] = useState<AcademicLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicLevel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicLevel | null>(null);

  const form = useForm<LevelFormValues>({
    resolver: zodResolver(levelSchema),
  });

  useEffect(() => {
    directoryService
      .getAcademicLevels()
      .then(setLevels)
      .catch((err) =>
        notify({
          variant: 'error',
          title: 'Failed to load academic levels',
          message: err instanceof Error ? err.message : undefined,
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      level_code: 'L1',
      level_name: 'Level 1 (Year 1)',
      academic_year: '2026–2027',
      programmes_text: 'B.Ed. Mathematics & Physics\nB.Ed. Biology & Chemistry',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (lvl: AcademicLevel) => {
    setEditing(lvl);
    form.reset({
      level_code: lvl.level_code,
      level_name: lvl.level_name,
      academic_year: lvl.academic_year,
      programmes_text: lvl.programmes.join('\n'),
      status: lvl.status,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: LevelFormValues) => {
    const programmes = values.programmes_text
      .split('\n')
      .map((p) => p.trim())
      .filter(Boolean);

    try {
      if (editing) {
        const updated = await adminService.updateAcademicLevel(editing.id, {
          level_name: values.level_name,
          academic_year: values.academic_year,
          programmes,
          status: values.status,
        });
        setLevels((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
        notify({ variant: 'success', title: 'Academic level updated' });
      } else {
        const created = await adminService.createAcademicLevel({
          level_code: values.level_code,
          level_name: values.level_name,
          academic_year: values.academic_year,
          programmes,
          status: values.status,
        });
        setLevels((prev) => [...prev, created]);
        notify({ variant: 'success', title: 'Academic level added' });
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

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminService.deleteAcademicLevel(deleteTarget.id);
      setLevels((prev) => prev.filter((l) => l.id !== deleteTarget.id));
      setDeleteTarget(null);
      notify({ variant: 'success', title: 'Academic level removed' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Delete failed',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <AdminLayout
      title="Manage Academic Levels"
      subtitle="Configure Level 1 to Level 4 structure and programmes for 2026–2027"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Level</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {loading ? (
          <div className="col-span-2 bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading academic levels...
          </div>
        ) : (
          levels.map((lvl) => (
            <article
              key={lvl.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#0B3B6F]">
                      {lvl.level_code} · {lvl.academic_year}
                    </p>
                    <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                      {lvl.level_name}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                    {lvl.status === 'active' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        Active
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5 text-amber-700" />
                        Inactive
                      </>
                    )}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-2">
                    Registered Programmes ({lvl.programmes.length})
                  </p>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {lvl.programmes.map((prog, idx) => (
                      <li key={idx}>· {prog}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEdit(lvl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(lvl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Edit Academic Level' : 'Add Academic Level'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4" noValidate>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Level Code
                  </label>
                  <select
                    {...form.register('level_code')}
                    disabled={Boolean(editing)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                  >
                    <option value="L1">L1</option>
                    <option value="L2">L2</option>
                    <option value="L3">L3</option>
                    <option value="L4">L4</option>
                  </select>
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Level Name
                  </label>
                  <input
                    type="text"
                    {...form.register('level_name')}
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
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Programmes (one per line)
                </label>
                <textarea
                  rows={4}
                  {...form.register('programmes_text')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg"
                >
                  Save Level
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Academic Level"
        description={`Remove ${deleteTarget?.level_name} (${deleteTarget?.academic_year})?`}
        confirmLabel="Delete Level"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
