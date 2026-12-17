import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '../../auth/AuthContext.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { useToast } from '../../components/ToastContext.tsx';
import { AdminLayout } from '../../layouts/AdminLayout.tsx';
import { adminService } from '../../services/adminService.ts';
import type { PasswordResetRequest, User, UserRole } from '../../types/index.ts';
import { formatDateTime, formatRoleLabel } from '../../utils/formatters.ts';

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.'),
  email: z.string().trim().email('Valid university email is required.'),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'AUTHENTICATED_USER']),
  status: z.enum(['active', 'inactive']),
  department: z.string().trim().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

type CreateUserFormValues = z.infer<typeof createUserSchema>;

const editUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.'),
  email: z.string().trim().email('Valid university email is required.'),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'AUTHENTICATED_USER']),
  status: z.enum(['active', 'inactive']),
  department: z.string().trim().optional(),
});

type EditUserFormValues = z.infer<typeof editUserSchema>;

const resetPasswordSchema = z
  .object({
    new_password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirm_password: z.string().min(8, 'Confirm the new password.'),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export function ManageUsersPage() {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const { notify } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [showCreatePwd, setShowCreatePwd] = useState(false);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const createForm = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      full_name: '',
      email: '',
      role: 'AUTHENTICATED_USER',
      status: 'active',
      department: '',
      password: '',
    },
  });

  const editForm = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
  });

  const resetForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const loadUsers = async () => {
    setLoading(true);
    try {
      const [userList, reqs] = await Promise.all([
        adminService.getUsers(),
        adminService.getResetRequests(),
      ]);
      setUsers(userList);
      setResetRequests(reqs);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to load user accounts',
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const canManageTarget = (target: User): boolean => {
    if (isSuperAdmin) return true;
    return target.role === 'AUTHENTICATED_USER';
  };

  const handleCreateUser = async (values: CreateUserFormValues) => {
    try {
      const created = await adminService.createUser(values);
      setUsers((prev) => [created, ...prev]);
      setCreateOpen(false);
      createForm.reset({
        full_name: '',
        email: '',
        role: 'AUTHENTICATED_USER',
        status: 'active',
        department: '',
        password: '',
      });
      notify({
        variant: 'success',
        title: 'Authorized user account created',
        message: `${created.email} can now sign in with the assigned credentials.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to create user',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const openEditModal = (target: User) => {
    setEditingUser(target);
    editForm.reset({
      full_name: target.full_name,
      email: target.email,
      role: target.role,
      status: target.status,
      department: target.department || '',
    });
  };

  const handleEditUser = async (values: EditUserFormValues) => {
    if (!editingUser) return;
    try {
      const updated = await adminService.updateUser(editingUser.id, values);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setEditingUser(null);
      notify({ variant: 'success', title: 'User account updated' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Update failed',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleResetPassword = async (values: ResetPasswordValues) => {
    if (!resetTarget) return;
    try {
      const updated = await adminService.resetUserPassword(resetTarget.id, values.new_password);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setResetRequests((prev) =>
        prev.map((r) =>
          r.email.toLowerCase() === updated.email.toLowerCase()
            ? { ...r, status: 'resolved' }
            : r,
        ),
      );
      setResetTarget(null);
      resetForm.reset();
      notify({
        variant: 'success',
        title: 'Password updated securely',
        message: `Active sessions for ${updated.email} were revoked.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Password reset failed',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const toggleStatus = async (target: User) => {
    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    try {
      const updated = await adminService.updateUser(target.id, { status: nextStatus });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      notify({
        variant: 'success',
        title: `Account ${nextStatus}`,
        message: target.email,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Action blocked',
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminService.deleteUser(deleteTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      setDeleteTarget(null);
      notify({ variant: 'success', title: 'User access revoked and removed' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to revoke access',
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.full_name, u.email, u.role, u.department || ''].join(' ').toLowerCase().includes(q),
    );
  }, [users, search]);

  const pendingResets = resetRequests.filter((r) => r.status === 'pending');

  return (
    <AdminLayout
      title="Manage Authorized Users"
      subtitle="Provision accounts, assign roles, reset passwords, and enforce access control"
      action={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Create User Account</span>
        </button>
      }
    >
      <div className="space-y-6">
        <div className="bg-[#EBF2FA] border border-[#C6DAF0] rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-[#082D56]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Public self-registration is disabled. Only accounts provisioned here with an active
            password credential can access the directory. Users cannot elevate or modify their own
            role.
          </p>
        </div>

        {pendingResets.length > 0 && (
          <section className="bg-white border border-amber-200 rounded-xl p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Pending Password Reset Queue ({pendingResets.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {pendingResets.map((req) => {
                const matchedUser = users.find(
                  (u) => u.email.toLowerCase() === req.email.toLowerCase(),
                );
                return (
                  <div
                    key={req.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <span className="font-mono text-xs font-medium text-slate-900">
                        {req.email}
                      </span>
                      <span className="text-xs text-slate-500 ml-3 tabular-nums">
                        Requested {formatDateTime(req.requested_at)}
                      </span>
                    </div>
                    {matchedUser && canManageTarget(matchedUser) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(matchedUser);
                          resetForm.reset();
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0B3B6F] bg-[#EBF2FA] hover:bg-[#dce8f6] rounded-lg"
                      >
                        Issue New Password
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {matchedUser ? 'Requires Super Admin' : 'No matching account'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name, email, or role..."
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
            />
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} provisioned accounts
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Credential</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Loading authorized users...
                    </td>
                  </tr>
                ) : (
                  filtered.map((target) => {
                    const isSelf = target.id === currentUser?.id;
                    const manageable = canManageTarget(target);
                    return (
                      <tr key={target.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">
                            {target.full_name}
                            {isSelf && (
                              <span className="ml-2 text-xs font-normal text-[#0B3B6F]">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="font-mono text-xs text-slate-500">{target.email}</p>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-slate-800">
                          {formatRoleLabel(target.role)}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {target.has_password_set ? (
                            <span className="text-emerald-800 font-medium">Password Active</span>
                          ) : (
                            <span className="text-amber-800 font-medium">Password Pending</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            disabled={isSelf || !manageable}
                            onClick={() => toggleStatus(target)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                          >
                            {target.status === 'active' ? (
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
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatDateTime(target.last_login_at)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={!manageable}
                              onClick={() => {
                                setResetTarget(target);
                                resetForm.reset();
                              }}
                              className="p-2 text-slate-500 hover:text-[#0B3B6F] rounded-lg disabled:opacity-40"
                              title="Set / Reset Password"
                              aria-label={`Reset password for ${target.email}`}
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={!manageable}
                              onClick={() => openEditModal(target)}
                              className="p-2 text-slate-500 hover:text-[#0B3B6F] rounded-lg disabled:opacity-40"
                              title="Edit User"
                              aria-label={`Edit ${target.email}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isSelf || !manageable}
                              onClick={() => setDeleteTarget(target)}
                              className="p-2 text-slate-500 hover:text-red-700 rounded-lg disabled:opacity-40"
                              title="Revoke Access"
                              aria-label={`Revoke access for ${target.email}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Create Authorized User Account
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={createForm.handleSubmit(handleCreateUser)}
              className="p-6 space-y-4"
              noValidate
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  {...createForm.register('full_name')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {createForm.formState.errors.full_name && (
                  <p className="text-xs text-red-700 mt-1">
                    {createForm.formState.errors.full_name.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  University Email
                </label>
                <input
                  type="email"
                  {...createForm.register('email')}
                  placeholder="name@ur.ac.rw"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {createForm.formState.errors.email && (
                  <p className="text-xs text-red-700 mt-1">
                    {createForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Role
                  </label>
                  <select
                    {...createForm.register('role')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="AUTHENTICATED_USER">Campus Member (View Only)</option>
                    {isSuperAdmin && <option value="ADMIN">Admin</option>}
                    {isSuperAdmin && <option value="SUPER_ADMIN">Super Admin</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account Status
                  </label>
                  <select
                    {...createForm.register('status')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Department / Faculty (Optional)
                </label>
                <input
                  type="text"
                  {...createForm.register('department')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Password (hashed on server)
                </label>
                <div className="relative">
                  <input
                    type={showCreatePwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    {...createForm.register('password')}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePwd((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-label={showCreatePwd ? 'Hide password' : 'Show password'}
                  >
                    {showCreatePwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {createForm.formState.errors.password && (
                  <p className="text-xs text-red-700 mt-1">
                    {createForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createForm.formState.isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg"
                >
                  {createForm.formState.isSubmitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Edit User Account
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={editForm.handleSubmit(handleEditUser)}
              className="p-6 space-y-4"
              noValidate
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  {...editForm.register('full_name')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  University Email
                </label>
                <input
                  type="email"
                  {...editForm.register('email')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    {...editForm.register('role')}
                    disabled={editingUser.id === currentUser?.id || !isSuperAdmin}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                  >
                    <option value="AUTHENTICATED_USER">Campus Member</option>
                    <option value="ADMIN">Admin</option>
                    <option value="SUPER_ADMIN">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    {...editForm.register('status')}
                    disabled={editingUser.id === currentUser?.id}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  {...editForm.register('department')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editForm.formState.isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Reset Account Password
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={resetForm.handleSubmit(handleResetPassword)}
              className="p-6 space-y-4"
              noValidate
            >
              <p className="text-xs text-slate-600">
                Assign a new password for{' '}
                <span className="font-mono font-semibold text-slate-900">{resetTarget.email}</span>
                . Any active sessions for this user will be signed out immediately.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showResetPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    {...resetForm.register('new_password')}
                    className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPwd((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {resetForm.formState.errors.new_password && (
                  <p className="text-xs text-red-700 mt-1">
                    {resetForm.formState.errors.new_password.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type={showResetPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  {...resetForm.register('confirm_password')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {resetForm.formState.errors.confirm_password && (
                  <p className="text-xs text-red-700 mt-1">
                    {resetForm.formState.errors.confirm_password.message}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetForm.formState.isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg"
                >
                  Set Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Revoke User Access"
        description={`Permanently remove ${deleteTarget?.full_name} (${deleteTarget?.email}) and revoke all active sessions?`}
        confirmLabel="Revoke & Delete"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
