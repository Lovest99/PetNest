import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Building2,
  CalendarDays,
  CreditCard,
  FileCheck,
  FileText,
  Heart,
  Home,
  Inbox,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Receipt,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import { PetNestLogo } from '@/src/components/brand/PetNestLogo';
import { Button, DrawerSheet } from '@/src/components/ui/primitives';
import { authApi } from '@/src/lib/api';
import { cn } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

interface DashNavGroup {
  group: string;
  items: { label: string; to: string; icon: React.ComponentType<{ className?: string }>; end?: boolean }[];
}

const DASH_NAV: DashNavGroup[] = [
  { group: 'Overview', items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, end: true }] },
  {
    group: 'Listings & Care',
    items: [
      { label: 'My Listings', to: '/dashboard/listings', icon: List },
      { label: 'List a Pet', to: '/dashboard/listings/new', icon: PlusCircle },
      { label: 'Inbox', to: '/dashboard/inbox', icon: Inbox },
      { label: 'Enquiries Tracker', to: '/dashboard/enquiries', icon: MessageSquare },
      { label: 'Adoption Applications', to: '/dashboard/applications', icon: FileCheck },
      { label: 'Holiday Care', to: '/dashboard/holiday-care', icon: CalendarDays },
    ],
  },
  {
    group: 'Saved',
    items: [
      { label: 'Favourites', to: '/dashboard/favourites', icon: Heart },
      { label: 'Saved Searches', to: '/dashboard/saved-searches', icon: Bookmark },
      { label: 'Notifications', to: '/dashboard/notifications', icon: Bell },
    ],
  },
  {
    group: 'Account & Billing',
    items: [
      { label: 'Profile', to: '/dashboard/profile', icon: User },
      { label: 'Organisation', to: '/dashboard/organisation', icon: Building2 },
      { label: 'Verification', to: '/dashboard/verification', icon: ShieldCheck },
      { label: 'Subscription', to: '/dashboard/subscription', icon: CreditCard },
      { label: 'Payments', to: '/dashboard/payments', icon: FileText },
      { label: 'Receipts', to: '/dashboard/receipts', icon: Receipt },
      { label: 'Settings', to: '/dashboard/settings', icon: Settings },
    ],
  },
];

export function DashboardLayout() {
  const { user, clearSession } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-xl border border-[var(--petnest-border)] bg-white p-8 text-center shadow-xs">
          <div className="flex justify-center mb-5">
            <PetNestLogo variant="horizontal" size="md" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#05384B]">Sign in to your dashboard</h1>
          <p className="mt-2 text-sm text-[#4F6572]">
            Manage your pet listings, messages, adoption applications, verification status, and receipts.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button asChild variant="brand">
              <Link to={`/login?next=${encodeURIComponent(location.pathname)}`}>Log in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={`/register?next=${encodeURIComponent(location.pathname)}`}>Create a free account</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/">Return to PetNest home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const crumbs = location.pathname
    .split('/')
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, ' '));

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    clearSession();
    navigate('/');
  };

  const renderNav = (showBrandHeader: boolean) => (
    <div className="flex flex-col h-full">
      {showBrandHeader && (
        <div className="p-4 border-b border-[var(--petnest-border)] flex items-center justify-between">
          <Link to="/" onClick={() => setDrawerOpen(false)} aria-label="PetNest Home">
            <PetNestLogo variant="horizontal" size="sm" />
          </Link>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5" aria-label="Dashboard navigation">
        {DASH_NAV.map((section) => (
          <div key={section.group}>
            <p className="px-3 mb-1.5 text-xs font-medium text-[#6B818E]">{section.group}</p>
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
                        'min-h-[42px] flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-[#FFF3E8] text-[#C84A08]'
                          : 'text-[#244251] hover:bg-[#EAF4F7] hover:text-[#05384B]'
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
      <div className="p-3 border-t border-[var(--petnest-border)] space-y-1">
        <Link
          to="/"
          onClick={() => setDrawerOpen(false)}
          className="min-h-[42px] flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#4F6572] hover:bg-[#EAF4F7] hover:text-[#05384B] transition-colors"
        >
          <Home className="h-4 w-4 shrink-0" />
          Back to Marketplace
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[42px] flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#B91C1C] hover:bg-[#FEE2E2]/50 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[var(--petnest-border)] bg-white">
        {renderNav(true)}
      </aside>

      <DrawerSheet open={drawerOpen} onOpenChange={setDrawerOpen} title="Dashboard Menu" side="left" noPadding>
        {renderNav(false)}
      </DrawerSheet>

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--petnest-border)] bg-white/95 backdrop-blur-sm px-4 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open dashboard menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-lg text-[#05384B] hover:bg-[#EAF4F7] transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-[#4F6572] min-w-0 truncate">
              {crumbs.map((c, idx) => (
                <React.Fragment key={`${c}-${idx}`}>
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  <span className={cn('capitalize truncate', idx === crumbs.length - 1 && 'font-medium text-[#05384B]')}>
                    {c}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/dashboard/notifications"
              aria-label="Notifications"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#05384B] hover:bg-[#EAF4F7] transition-colors"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Button asChild size="sm" variant="brand">
              <Link to="/dashboard/listings/new">List a Pet</Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
