import { useState } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, User, CalendarDays, Users, FileText,
  ClipboardList, Pill, Share2, Bell, LogOut, Menu,
  HeartPulse, ChevronRight, ScanLine, ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { classNames } from '@/lib/utils';

interface NavItem {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  enabled: boolean;
  badge?: string;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/patient/dashboard', icon: LayoutDashboard, enabled: true },
  { label: 'My Profile', path: '/patient/profile', icon: User, enabled: true },
  { label: 'Appointments', path: '/patient/appointments', icon: CalendarDays, enabled: true },
  { label: 'Queue Tracking', path: '/patient/queue', icon: Users, enabled: true },
  { label: 'Medical Reports', path: '/patient/reports', icon: FileText, enabled: true },
  { label: 'Medical History', path: '/patient/history', icon: ClipboardList, enabled: true },
  { label: 'Prescriptions', path: '/patient/prescriptions', icon: Pill, enabled: true },
  { label: 'Scan Prescription', path: '/patient/prescription-scan', icon: ScanLine, enabled: true },
  { label: 'Referrals', path: '/patient/referrals', icon: Share2, enabled: true },
  { label: 'Notifications', path: '/patient/notifications', icon: Bell, enabled: true },
  { label: 'Module Test Report', path: '/patient/module-test-report', icon: ClipboardCheck, enabled: true },
];

export function DashboardLayout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const isActive = (path: string) => {
    if (path === '/patient/dashboard') return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  const sidebar = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-slate-200">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-teal-600 text-white">
          <HeartPulse className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-slate-900">CityCare</h1>
          <p className="text-[10px] text-slate-500">Patient Portal</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <div key={item.path}>
              {item.enabled ? (
                <Link
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={classNames(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                    active
                      ? 'bg-teal-50 text-teal-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <item.icon className={classNames('w-5 h-5', active ? 'text-teal-600' : 'text-slate-400')} />
                  <span className="flex-1">{item.label}</span>
                  {active && <ChevronRight className="w-4 h-4 text-teal-400" />}
                </Link>
              ) : (
                <div
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 cursor-not-allowed"
                  title="Coming in a future module"
                >
                  <item.icon className="w-5 h-5 text-slate-300" />
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-400">
                    {item.badge}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-slate-200">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-all duration-200 w-full"
        >
          <LogOut className="w-5 h-5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 z-30">
        {sidebar}
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 z-50 lg:hidden animate-[slideIn_0.2s_ease-out]">
            {sidebar}
          </aside>
        </>
      )}

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <Menu className="w-5 h-5 text-slate-700" />
          </button>
          <div className="flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-teal-600" />
            <span className="text-sm font-bold text-slate-900">CityCare</span>
          </div>
          <div className="w-9" />
        </header>

        <main className="px-4 sm:px-6 lg:px-8 py-6 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
