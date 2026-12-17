import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../auth/AuthContext.tsx';
import { UrsuCrest } from '../components/UrsuCrest.tsx';
import { CAMPUS_BANNER_IMAGE } from '../data/sampleData.ts';
import { authService } from '../services/authService.ts';
import type { BootstrapStatus } from '../types/index.ts';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid university email address.'),
  password: z.string().min(1, 'Enter your password.'),
  remember_me: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const bootstrapSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Enter the administrator full name.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirm_password: z.string().min(8, 'Confirm your password.'),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type BootstrapFormValues = z.infer<typeof bootstrapSchema>;

const resetSchema = z.object({
  email: z.string().trim().email('Enter your registered university email address.'),
});

type ResetFormValues = z.infer<typeof resetSchema>;

export function LoginPage() {
  const { isAuthenticated, login, claimSuperAdmin, sessionNotice, clearSessionNotice, rememberedEmail } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from || '/';

  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showBootstrapPassword, setShowBootstrapPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: rememberedEmail || '',
      password: '',
      remember_me: Boolean(rememberedEmail),
    },
  });

  const bootstrapForm = useForm<BootstrapFormValues>({
    resolver: zodResolver(bootstrapSchema),
    defaultValues: {
      full_name: 'System Administrator (URSU Rukara)',
      password: '',
      confirm_password: '',
    },
  });

  const resetForm = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      email: rememberedEmail || '',
    },
  });

  useEffect(() => {
    let active = true;
    authService
      .getBootstrapStatus()
      .then((status) => {
        if (active) setBootstrapStatus(status);
      })
      .catch(() => {
        if (active) {
          setBootstrapStatus({
            needs_bootstrap: false,
            bootstrap_email: 'superadmin@ur.ac.rw',
            auth_mode: 'development_server',
          });
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const handleLoginSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    clearSessionNotice();
    try {
      await login(values);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleBootstrapSubmit = async (values: BootstrapFormValues) => {
    setAuthError(null);
    clearSessionNotice();
    try {
      await claimSuperAdmin({
        full_name: values.full_name,
        password: values.password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to complete initial setup.');
    }
  };

  const handleResetSubmit = async (values: ResetFormValues) => {
    setAuthError(null);
    setResetMessage(null);
    try {
      const res = await authService.requestPasswordReset(values.email);
      setResetMessage(res.message);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to process reset request.');
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left Institutional Visual Panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0B3B6F] text-white p-10">
        <img
          src={CAMPUS_BANNER_IMAGE}
          alt="University of Rwanda Rukara Campus courtyard"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#061F3D]/95 via-[#0B3B6F]/70 to-[#0B3B6F]/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <UrsuCrest className="w-11 h-11 shrink-0" />
          <div>
            <p className="font-display text-base font-bold tracking-tight">
              University of Rwanda Students' Union
            </p>
            <p className="text-xs text-slate-200">Rukara Campus · Official Portal</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <div className="h-0.5 w-14 bg-[#C5962C]" aria-hidden="true" />
          <h1 className="font-display text-4xl font-bold leading-tight text-balance">
            URSU Rukara Campus Digital Directory
          </h1>
          <p className="text-base text-slate-100 leading-relaxed">
            Connect directly with verified Guild Council leaders and Level 1–4 Class
            Representatives for academic support, office hours, and campus governance.
          </p>
          <div className="pt-4 border-t border-white/20 flex items-center gap-4 text-xs text-slate-200">
            <span>Academic Year 2026–2027</span>
            <span aria-hidden="true">·</span>
            <span>Authorized Campus Members Only</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-[#F8FAFC]">
        <div className="w-full max-w-md mx-auto">
          {/* Mobile Header */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <UrsuCrest className="w-10 h-10 shrink-0" />
            <div>
              <p className="font-display text-base font-bold text-[#0B3B6F]">
                URSU Rukara Campus
              </p>
              <p className="text-xs text-slate-500">Digital Directory · 2026–2027</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            {statusLoading ? (
              <div className="space-y-4 py-6">
                <div className="h-6 bg-slate-100 rounded w-2/3 animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
                <div className="h-10 bg-slate-100 rounded w-full animate-pulse mt-4" />
                <div className="h-10 bg-slate-100 rounded w-full animate-pulse" />
              </div>
            ) : bootstrapStatus?.needs_bootstrap ? (
              /* One-Time First-Run Super Admin Claim */
              <div>
                <div className="flex items-center gap-2.5 text-[#0B3B6F] mb-2">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="text-xs font-semibold tracking-wide">
                    First-Run Administrator Setup
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Initialize Super Admin
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Set the initial password for{' '}
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {bootstrapStatus.bootstrap_email}
                  </span>
                  . Once claimed, this setup locks permanently and only administrators can
                  provision additional accounts.
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <form
                  onSubmit={bootstrapForm.handleSubmit(handleBootstrapSubmit)}
                  className="mt-6 space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="bootstrap-name"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Administrator Name
                    </label>
                    <input
                      id="bootstrap-name"
                      type="text"
                      {...bootstrapForm.register('full_name')}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                    />
                    {bootstrapForm.formState.errors.full_name && (
                      <p className="text-xs text-red-700 mt-1">
                        {bootstrapForm.formState.errors.full_name.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="bootstrap-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Set Super Admin Password
                    </label>
                    <div className="relative">
                      <input
                        id="bootstrap-password"
                        type={showBootstrapPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        {...bootstrapForm.register('password')}
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                        placeholder="Minimum 8 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowBootstrapPassword((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showBootstrapPassword ? 'Hide password' : 'Show password'}
                      >
                        {showBootstrapPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {bootstrapForm.formState.errors.password && (
                      <p className="text-xs text-red-700 mt-1">
                        {bootstrapForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="bootstrap-confirm"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="bootstrap-confirm"
                      type={showBootstrapPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      {...bootstrapForm.register('confirm_password')}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                    />
                    {bootstrapForm.formState.errors.confirm_password && (
                      <p className="text-xs text-red-700 mt-1">
                        {bootstrapForm.formState.errors.confirm_password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={bootstrapForm.formState.isSubmitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors disabled:opacity-60"
                  >
                    {bootstrapForm.formState.isSubmitting
                      ? 'Initializing Super Admin...'
                      : 'Activate Super Admin & Enter'}
                  </button>
                </form>
              </div>
            ) : forgotMode ? (
              /* Forgot Password Request Flow */
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setAuthError(null);
                    setResetMessage(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B3B6F] hover:underline mb-4"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to sign in</span>
                </button>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Request Password Reset
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Enter your university email address. An authorized URSU system administrator
                  will verify your identity and issue a secure temporary password.
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                {resetMessage && (
                  <div
                    role="status"
                    className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                    <span>{resetMessage}</span>
                  </div>
                )}

                <form
                  onSubmit={resetForm.handleSubmit(handleResetSubmit)}
                  className="mt-6 space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      University Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-email"
                        type="email"
                        {...resetForm.register('email')}
                        placeholder="name@ur.ac.rw"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                      />
                    </div>
                    {resetForm.formState.errors.email && (
                      <p className="text-xs text-red-700 mt-1">
                        {resetForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={resetForm.formState.isSubmitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors disabled:opacity-60"
                  >
                    {resetForm.formState.isSubmitting
                      ? 'Submitting Request...'
                      : 'Submit Reset Request'}
                  </button>
                </form>
              </div>
            ) : (
              /* Standard Authorized Sign In */
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Campus Member Sign In
                </h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Sign in with your administrator-provisioned University of Rwanda credentials.
                </p>

                {sessionNotice && (
                  <div
                    role="status"
                    className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-sm text-amber-900"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>{sessionNotice}</span>
                  </div>
                )}

                {authError && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <form
                  onSubmit={loginForm.handleSubmit(handleLoginSubmit)}
                  className="mt-6 space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      University Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        {...loginForm.register('email')}
                        placeholder="user@ur.ac.rw"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                      />
                    </div>
                    {loginForm.formState.errors.email && (
                      <p className="text-xs text-red-700 mt-1">
                        {loginForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMode(true);
                          setAuthError(null);
                        }}
                        className="text-xs font-medium text-[#0B3B6F] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        {...loginForm.register('password')}
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B3B6F]/20 focus:border-[#0B3B6F]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="text-xs text-red-700 mt-1">
                        {loginForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        {...loginForm.register('remember_me')}
                        className="w-4 h-4 rounded border-slate-300 text-[#0B3B6F] focus:ring-[#0B3B6F]"
                      />
                      <span>Remember my email</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loginForm.formState.isSubmitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors disabled:opacity-60"
                  >
                    {loginForm.formState.isSubmitting ? 'Signing In...' : 'Sign In to Directory'}
                  </button>
                </form>
              </div>
            )}
          </div>

          <p className="mt-5 text-xs text-slate-500 text-center leading-relaxed">
            Access is provisioned exclusively by URSU Rukara Campus administrators. Self-registration
            is disabled to protect student leadership records.
          </p>
        </div>
      </div>
    </div>
  );
}
