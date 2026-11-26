import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  ClipboardList,
  CreditCard,
  FileEdit,
  Flag,
  Home,
  LayoutDashboard,
  List,
  Lock,
  LogOut,
  Menu,
  MessageSquareWarning,
  Settings,
  Shield,
  Tag,
  UserCog,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { PetNestLogo } from '@/src/components/brand/PetNestLogo';
import { Button, Card, DrawerSheet, FormField, Input } from '@/src/components/ui/primitives';
import { ApiError, authApi } from '@/src/lib/api';
import { cn } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

const ADMIN_NAV = [
  {
    group: 'Overview & Moderation',
    items: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
      { label: 'Moderation Queue', to: '/admin/moderation', icon: ClipboardList },
      { label: 'Verifications', to: '/admin/verifications', icon: BadgeCheck },
      { label: 'All Listings', to: '/admin/listings', icon: List },
      { label: 'Reports & Welfare', to: '/admin/reports', icon: Flag },
      { label: 'Message Flags', to: '/admin/messages', icon: MessageSquareWarning },
    ],
  },
  {
    group: 'Accounts & Billing',
    items: [
      { label: 'Users', to: '/admin/users', icon: Users },
      { label: 'Org Profiles', to: '/admin/profiles', icon: Building2 },
      { label: 'Payments', to: '/admin/payments', icon: CreditCard },
      { label: 'Subscriptions', to: '/admin/subscriptions', icon: Shield },
      { label: 'Plans & Pricing', to: '/admin/plans', icon: Tag },
      { label: 'Promos & Founding', to: '/admin/promos', icon: Tag },
    ],
  },
  {
    group: 'Configuration & Audit',
    items: [
      { label: 'CMS & Legal', to: '/admin/content', icon: FileEdit },
      { label: 'Catalogues', to: '/admin/catalogues', icon: BookOpen },
      { label: 'Notification Templates', to: '/admin/notifications', icon: Bell },
      { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
      { label: 'Audit Trail', to: '/admin/audit', icon: Activity },
      { label: 'Staff Roles', to: '/admin/staff', icon: UserCog },
    ],
  },
];

export function AdminLayout() {
  const { user, setSession, clearSession } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: adminStatus, refetch: refetchStatus } = useQuery({
    queryKey: ['admin-status'],
    queryFn: () => authApi.adminStatus(),
    enabled: !user?.roles.includes('admin'),
  });

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = adminStatus?.needsSetup
        ? await authApi.adminBootstrap(passcode)
        : await authApi.adminLogin(passcode);
      setSession(res.token, res.user);
      toast.success(adminStatus?.needsSetup ? 'Administrator password configured and signed in.' : 'Signed in to PetNest Admin.');
      setPasscode('');
      refetchStatus();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user || !user.roles.includes('admin')) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-7">
          <div className="flex items-center justify-between gap-2 mb-5">
            <PetNestLogo variant="horizontal" size="sm" />
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#05384B]">
              <Lock className="h-3.5 w-3.5 text-[#EA580C]" />
              Staff Portal
            </span>
          </div>

          <h1 className="font-display text-2xl font-semibold text-[#05384B]">
            {adminStatus?.needsSetup ? 'Claim Administrator Access' : 'PetNest Staff Sign-In'}
          </h1>
          <p className="mt-2 text-sm text-[#4F6572] leading-relaxed">
            {adminStatus?.needsSetup
              ? 'First-run setup: choose a strong administrator password (minimum 8 characters) to lock and claim the moderation console. You can also override it via ADMIN_PASSCODE in environment secrets.'
              : 'Enter the PetNest administrator password to review listings, verifications, welfare reports, and platform configuration.'}
          </p>

          <form onSubmit={handleAdminAuth} className="mt-5 space-y-4">
            <FormField
              label={adminStatus?.needsSetup ? 'Set administrator password' : 'Administrator password'}
              error={errorMsg}
              required
            >
              <Input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Minimum 8 characters"
                autoComplete={adminStatus?.needsSetup ? 'new-password' : 'current-password'}
              />
            </FormField>
            <Button type="submit" variant="navy" className="w-full" disabled={submitting}>
              {submitting ? 'Verifying...' : adminStatus?.needsSetup ? 'Set password & enter console' : 'Enter Admin Console'}
            </Button>
          </form>

          <div className="mt-5 pt-4 border-t border-[var(--petnest-border)] flex items-center justify-between text-xs text-[#4F6572]">
            <Link to="/" className="hover:text-[#05384B]">Return to PetNest</Link>
            <Link to="/login" className="hover:text-[#05384B]">Member log in</Link>
          </div>
        </Card>
      </div>
    );
  }

  const renderNav = (showBrandHeader: boolean) => (
    <div className="flex flex-col h-full bg-[#032635] text-[#D7E6EC]">
      {showBrandHeader && (
        <div className="p-4 border-b border-white/10">
          <Link to="/" onClick={() => setDrawerOpen(false)} aria-label="PetNest Home">
            <PetNestLogo variant="horizontal" size="xs" inverted />
          </Link>
          <p className="mt-2 text-xs text-[#88ACB9]">Trust, Safety & Operations</p>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5" aria-label="Admin navigation">
        {ADMIN_NAV.map((section) => (
          <div key={section.group}>
            <p className="px-3 mb-1.5 text-xs font-medium text-[#88ACB9]">{section.group}</p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'min-h-[40px] flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive ? 'bg-[#EA580C] text-white shadow-xs' : 'text-[#C6DCE4] hover:bg-white/10 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3 border-t border-white/10 space-y-1">
        <Link
          to="/"
          onClick={() => setDrawerOpen(false)}
          className="min-h-[40px] flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#C6DCE4] hover:bg-white/10 transition-colors"
        >
          <Home className="h-4 w-4 shrink-0" />
          Public Site
        </Link>
        <button
          type="button"
          onClick={() => {
            clearSession();
            navigate('/');
          }}
          className="w-full min-h-[40px] flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#FCA5A5] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Sign out
        </button>
      </div>
    </div>
  );

  const crumbs = location.pathname.split('/').filter(Boolean);

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0">{renderNav(true)}</aside>
      <DrawerSheet open={drawerOpen} onOpenChange={setDrawerOpen} title="Admin Navigation" side="left" noPadding dark>
        {renderNav(false)}
      </DrawerSheet>

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--petnest-border)] bg-white/95 backdrop-blur-sm px-4 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-lg text-[#05384B] hover:bg-[#EAF4F7] transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-[#05384B] capitalize truncate">
              {crumbs.join(' / ')}
            </span>
          </div>
          <span className="text-xs text-[#4F6572] shrink-0 max-w-[140px] sm:max-w-none truncate">
            <span className="hidden sm:inline">Signed in as </span>
            {user.fullName}
          </span>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
