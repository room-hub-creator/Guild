import {
  ArrowLeft,
  ClipboardList,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { UrsuCrest } from '../components/UrsuCrest.tsx';
import { formatRoleLabel } from '../utils/formatters.ts';

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function AdminLayout({ title, subtitle, action, children }: AdminLayoutProps) {
  const { user, isSuperAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navItems = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true, superOnly: false },
    {
      to: '/admin/guild-council',
      label: 'Manage Guild Council',
      icon: Users,
      end: false,
      superOnly: false,
    },
    {
      to: '/admin/class-representatives',
      label: 'Manage Class Representatives',
      icon: GraduationCap,
      end: false,
      superOnly: false,
    },
    { to: '/admin/users', label: 'Manage Users', icon: UserCog, end: false, superOnly: false },
    {
      to: '/admin/levels',
      label: 'Manage Academic Levels',
      icon: Layers,
      end: false,
      superOnly: false,
    },
    {
      to: '/admin/responsibilities',
      label: 'Manage Responsibilities',
      icon: ClipboardList,
      end: false,
      superOnly: false,
    },
    {
      to: '/admin/logs',
      label: 'Activity Logs',
      icon: FileText,
      end: false,
      superOnly: true,
    },
    {
      to: '/admin/settings',
      label: 'Settings',
      icon: Settings,
      end: false,
      superOnly: true,
    },
  ].filter((item) => !item.superOnly || isSuperAdmin);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#0B3B6F] text-white'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Admin Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 bg-white border-r border-slate-200 shrink-0">
        <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-3">
          <UrsuCrest className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#0B3B6F] truncate">
              URSU Administration
            </p>
            <p className="text-xs text-slate-500 truncate">Rukara Campus Console</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-200">
            <Link
              to="/"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Campus Directory</span>
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 truncate">{user?.full_name}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            <p className="text-xs text-[#0B3B6F] font-medium mt-1">
              {user ? formatRoleLabel(user.role) : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UrsuCrest className="w-8 h-8" />
                <span className="font-display text-sm font-bold text-[#0B3B6F]">
                  URSU Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Close admin menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={linkClass}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 mt-3"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Campus Directory</span>
              </Link>
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Link to="/admin" className="hover:text-[#0B3B6F] whitespace-nowrap">
                  Administration
                </Link>
                <span aria-hidden="true">/</span>
                <span className="truncate">{title}</span>
              </div>
              <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
