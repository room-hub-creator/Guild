import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import type { ResponsibilityTemplate } from '../../types/index.ts';
import { formatDateOnly } from '../../utils/formatters.ts';

const templateSchema = z.object({
  title: z.string().trim().min(3, 'Template title is required.'),
  category: z.enum(['guild_council', 'class_representative']),
  target_role_or_level: z.string().trim().min(2, 'Target position or level is required.'),
  items_text: z.string().trim().min(5, 'Enter at least one responsibility line.'),
});

type TemplateFormValues = z.infer<typeof templateSchema>;

export function ManageResponsibilitiesPage() {
  const { notify } = useToast();
  const [templates, setTemplates] = useState<ResponsibilityTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ResponsibilityTemplate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResponsibilityTemplate | null>(null);

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(templateSchema),
  });

  useEffect(() => {
    adminService
      .getResponsibilityTemplates()
      .then(setTemplates)
      .catch((err) =>
        notify({
          variant: 'error',
          title: 'Failed to load templates',
          message: err instanceof Error ? err.message : undefined,
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      title: '',
      category: 'guild_council',
      target_role_or_level: '',
      items_text: '',
    });
    setModalOpen(true);
  };

  const openEdit = (tpl: ResponsibilityTemplate) => {
    setEditing(tpl);
    form.reset({
      title: tpl.title,
      category: tpl.category,
      target_role_or_level: tpl.target_role_or_level,
      items_text: tpl.items.join('\n'),
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: TemplateFormValues) => {
    const items = values.items_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      if (editing) {
        const updated = await adminService.updateResponsibilityTemplate(editing.id, {
          title: values.title,
          target_role_or_level: values.target_role_or_level,
          items,
        });
        setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        notify({ variant: 'success', title: 'Responsibility template updated' });
      } else {
        const created = await adminService.createResponsibilityTemplate({
          title: values.title,
          category: values.category,
          target_role_or_level: values.target_role_or_level,
          items,
        });
        setTemplates((prev) => [created, ...prev]);
        notify({ variant: 'success', title: 'Responsibility template created' });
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
      await adminService.deleteResponsibilityTemplate(deleteTarget.id);
      setTemplates((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setDeleteTarget(null);
      notify({ variant: 'success', title: 'Template deleted' });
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
      title="Manage Responsibilities"
      subtitle="Define reusable responsibility charters for Guild Council roles and Class Representatives"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Template</span>
        </button>
      }
    >
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading responsibility templates...
          </div>
        ) : (
          templates.map((tpl) => (
            <article
              key={tpl.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#0B3B6F]">
                    {tpl.category === 'guild_council'
                      ? 'Guild Council Mandate'
                      : 'Class Representative Charter'}{' '}
                    · {tpl.target_role_or_level}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                    {tpl.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    Updated {formatDateOnly(tpl.updated_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(tpl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(tpl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <ul className="space-y-1.5 text-sm text-slate-700 pt-3 border-t border-slate-100">
                {tpl.items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-[#0B3B6F] mt-0.5 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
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
                {editing ? 'Edit Responsibility Template' : 'Create Responsibility Template'}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Template Title
                </label>
                <input
                  type="text"
                  {...form.register('title')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    {...form.register('category')}
                    disabled={Boolean(editing)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                  >
                    <option value="guild_council">Guild Council</option>
                    <option value="class_representative">Class Representative</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Position / Level
                  </label>
                  <input
                    type="text"
                    {...form.register('target_role_or_level')}
                    placeholder="e.g. Guild President or L1–L4"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Responsibilities (one per line)
                </label>
                <textarea
                  rows={5}
                  {...form.register('items_text')}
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
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Responsibility Template"
        description={`Remove "${deleteTarget?.title}"? Existing profiles keep their saved duties.`}
        confirmLabel="Delete Template"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
