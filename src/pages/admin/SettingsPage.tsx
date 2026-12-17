import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '../../auth/AuthContext.tsx';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import { directoryService } from '../../services/directoryService.ts';

const settingsSchema = z.object({
  campus_name: z.string().trim().min(2, 'Campus name is required.'),
  institution_name: z.string().trim().min(2, 'Institution name is required.'),
  academic_year: z.string().trim().min(4, 'Academic year is required.'),
  inactivity_timeout_minutes: z
    .number({ message: 'Enter a valid timeout in minutes.' })
    .int()
    .min(5, 'Minimum timeout is 5 minutes.')
    .max(240, 'Maximum timeout is 240 minutes.'),
  support_email: z.string().trim().email('Valid support email is required.'),
  guild_office_location: z.string().trim().min(4, 'Guild office location is required.'),
  show_sample_data_notice: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

export function SettingsPage() {
  const { updateInactivityTimeout } = useAuth();
  const { notify } = useToast();
  const [loading, setLoading] = useState(true);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
  });

  useEffect(() => {
    directoryService
      .getSystemSettings()
      .then((settings) => {
        form.reset(settings);
      })
      .catch((err) =>
        notify({
          variant: 'error',
          title: 'Failed to load settings',
          message: err instanceof Error ? err.message : undefined,
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  const onSubmit = async (values: SettingsFormValues) => {
    try {
      const updated = await adminService.updateSystemSettings(values);
      updateInactivityTimeout(updated.inactivity_timeout_minutes);
      notify({
        variant: 'success',
        title: 'System settings saved',
        message: `Auto-logout inactivity threshold set to ${updated.inactivity_timeout_minutes} minutes.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to update settings',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <AdminLayout
      title="System Settings"
      subtitle="Configure campus directory metadata, academic year, and session security policy"
    >
      <div className="max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading settings...</div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Campus Name
                </label>
                <input
                  type="text"
                  {...form.register('campus_name')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {form.formState.errors.campus_name && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.campus_name.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Active Academic Year
                </label>
                <input
                  type="text"
                  {...form.register('academic_year')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {form.formState.errors.academic_year && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.academic_year.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Institution Name
              </label>
              <input
                type="text"
                {...form.register('institution_name')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Guild Council Office Location
              </label>
              <input
                type="text"
                {...form.register('guild_office_location')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Support Email
                </label>
                <input
                  type="email"
                  {...form.register('support_email')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inactivity Auto-Logout (Minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  {...form.register('inactivity_timeout_minutes', { valueAsNumber: true })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
                {form.formState.errors.inactivity_timeout_minutes && (
                  <p className="text-xs text-red-700 mt-1">
                    {form.formState.errors.inactivity_timeout_minutes.message}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  {...form.register('show_sample_data_notice')}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B3B6F]"
                />
                <span>Display development sample-data disclosure banner on dashboard</span>
              </label>
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg"
              >
                <Save className="w-4 h-4" />
                <span>{form.formState.isSubmitting ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}
