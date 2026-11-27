import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { PetNestLogo } from '@/src/components/brand/PetNestLogo';
import { CountryFlag } from '@/src/components/marketplace/LocationView';
import {
  Button,
  Dialog,
  DialogContent,
  DrawerSheet,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
} from '@/src/components/ui/primitives';
import { authApi, dashboardApi } from '@/src/lib/api';
import { cn } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

const PRIMARY_NAV = [
  { label: 'Adopt', to: '/pets?purpose=adoption' },
  { label: 'Buy', to: '/pets?purpose=sale' },
  { label: 'Holiday Care', to: '/holiday-care' },
  { label: 'Breeders', to: '/breeders' },
  { label: 'Shelters', to: '/shelters' },
  { label: 'Services', to: '/services' },
  { label: 'Pricing', to: '/pricing' },
];

export function PublicLayout() {
  const navigate = useNavigate();
  const { user, clearSession, mobileNavOpen, setMobileNavOpen, globalSearchOpen, setGlobalSearchOpen } = useAppStore();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => dashboardApi.getNotifications(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const unreadCount = notifData?.unreadCount || 0;

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalSearchOpen(false);
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    navigate(`/pets${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network issues on logout
    }
    clearSession();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0B2532]">
      {/* Compact single-row responsive header with official PetNest horizontal lockup */}
      <header className="sticky top-0 z-40 border-b border-[var(--petnest-border)] bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 sm:gap-3 lg:gap-4 px-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Brand + Mobile Menu Button */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 inline-flex items-center justify-center rounded-lg text-[#05384B] hover:bg-[#EAF4F7] transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" aria-label="PetNest Home" className="flex items-center shrink-0">
              <PetNestLogo variant="horizontal" size="sm" className="sm:hidden" />
              <PetNestLogo variant="horizontal" size="md" className="hidden sm:inline-flex" />
            </Link>
            <Link
              to="/pets"
              title="PetNest Zimbabwe — Browse nationwide"
              className="hidden xl:inline-flex items-center gap-1.5 rounded-md border border-[var(--petnest-border)] bg-white px-2 py-1 text-[11px] font-semibold text-[#05384B] hover:border-[#EA580C] transition-colors shrink-0"
            >
              <CountryFlag code="ZW" size="xs" />
              <span>ZW</span>
            </Link>
          </div>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-4 xl:gap-6">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#EA580C]',
                    isActive ? 'text-[#EA580C] font-semibold' : 'text-[#244251]'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Search, Notifications/Account & List a Pet CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label="Search pets and directories"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#05384B] hover:bg-[#EAF4F7] transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            {user ? (
              <>
                <Link
                  to="/dashboard/notifications"
                  aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
                  className="hidden sm:inline-flex relative min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#05384B] hover:bg-[#EAF4F7] transition-colors"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA580C] px-1 font-mono-tabular text-[10px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </Link>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--petnest-border)] bg-white px-3 text-sm font-medium text-[#05384B] hover:bg-[#EAF4F7]/60 transition-colors cursor-pointer"
                    >
                      <UserIcon className="h-4 w-4 text-[#EA580C]" />
                      <span className="max-w-[96px] truncate">{user.fullName.split(' ')[0]}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-[#4F6572]" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <div className="px-3 py-2 border-b border-[var(--petnest-border)]">
                      <p className="text-sm font-semibold text-[#05384B] truncate">{user.fullName}</p>
                      <p className="text-xs text-[#4F6572] truncate">{user.email}</p>
                    </div>
                    <DropdownMenuItem onSelect={() => navigate('/dashboard')}>
                      <LayoutDashboard className="h-4 w-4 text-[#0A5C75]" />
                      Dashboard
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate('/dashboard/holiday-care')}>
                      <CalendarDays className="h-4 w-4 text-[#0A5C75]" />
                      Holiday Care Bookings
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate('/dashboard/inbox')}>
                      <Bell className="h-4 w-4 text-[#EA580C]" />
                      Inbox & Enquiries
                    </DropdownMenuItem>
                    {user.roles.includes('admin') && (
                      <DropdownMenuItem onSelect={() => navigate('/admin')}>
                        <Shield className="h-4 w-4 text-[#05384B]" />
                        Admin Console
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onSelect={handleLogout} className="text-[#B91C1C]">
                      <LogOut className="h-4 w-4" />
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5">
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Log in</Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="hidden md:inline-flex">
                  <Link to="/register">Sign up</Link>
                </Button>
              </div>
            )}

            <Button asChild size="sm" variant="brand" className="min-h-[40px] px-2.5 sm:px-3.5">
              <Link to={user ? '/dashboard/listings/new' : '/register?next=/dashboard/listings/new'}>
                <Plus className="h-4 w-4 shrink-0" />
                <span>List a Pet</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <DrawerSheet open={mobileNavOpen} onOpenChange={setMobileNavOpen} title="Explore PetNest" side="left">
        <div className="flex flex-col gap-1">
          <div className="mb-3 pb-3 border-b border-[var(--petnest-border)] flex items-center justify-between gap-2">
            <Link to="/" onClick={() => setMobileNavOpen(false)} aria-label="PetNest Home">
              <PetNestLogo variant="horizontal" size="sm" />
            </Link>
            <CountryFlag code="ZW" size="xs" />
          </div>
          {[
            { label: 'Home', to: '/' },
            { label: 'Adopt a Pet', to: '/pets?purpose=adoption' },
            { label: 'Buy a Pet', to: '/pets?purpose=sale' },
            { label: 'Holiday Pet Care (Travel Sitting)', to: '/holiday-care' },
            { label: 'Rehoming', to: '/pets?purpose=rehoming' },
            { label: 'Temporary Foster Care', to: '/pets?purpose=temporary_care' },
            { label: 'Verified Breeders', to: '/breeders' },
            { label: 'Animal Shelters', to: '/shelters' },
            { label: 'Pet Services', to: '/services' },
            { label: 'Pricing', to: '/pricing' },
            { label: 'Safety Guide', to: '/safety' },
            { label: 'How It Works', to: '/how-it-works' },
          ].map((link) => (
            <Link
              key={link.label}
              to={link.to}
              onClick={() => setMobileNavOpen(false)}
              className="min-h-[44px] flex items-center rounded-lg px-3 text-sm font-medium text-[#05384B] hover:bg-[#EAF4F7] transition-colors"
            >
              {link.label}
            </Link>
          ))}

          <div className="my-4 border-t border-[var(--petnest-border)] pt-4 space-y-2">
            {user ? (
              <>
                <Link
                  to="/dashboard/notifications"
                  onClick={() => setMobileNavOpen(false)}
                  className="min-h-[44px] flex items-center justify-between rounded-lg border border-[var(--petnest-border)] bg-[#FAF9F6] px-3 text-sm font-medium text-[#05384B] hover:bg-[#EAF4F7] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#EA580C]" />
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[#EA580C] px-2 py-0.5 font-mono-tabular text-xs font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </Link>
                <Button asChild className="w-full" variant="navy" onClick={() => setMobileNavOpen(false)}>
                  <Link to="/dashboard">Open Dashboard</Link>
                </Button>
                {user.roles.includes('admin') && (
                  <Button asChild className="w-full" variant="outline" onClick={() => setMobileNavOpen(false)}>
                    <Link to="/admin">Admin Console</Link>
                  </Button>
                )}
                <Button
                  className="w-full"
                  variant="ghost"
                  onClick={() => {
                    setMobileNavOpen(false);
                    handleLogout();
                  }}
                >
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Button asChild className="w-full" variant="brand" onClick={() => setMobileNavOpen(false)}>
                  <Link to="/register">Create free account</Link>
                </Button>
                <Button asChild className="w-full" variant="outline" onClick={() => setMobileNavOpen(false)}>
                  <Link to="/login">Log in</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </DrawerSheet>

      {/* Global Search Dialog */}
      <Dialog open={globalSearchOpen} onOpenChange={setGlobalSearchOpen}>
        <DialogContent title="Search PetNest Zimbabwe" description="Find pets by breed, species, suburb, or city.">
          <form onSubmit={handleGlobalSearch} className="space-y-4">
            <Input
              autoFocus
              leadingIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Try Boerboel, Harare, Borrowdale, Ginger cat, Rabbit..."
            />
            <div className="flex flex-wrap gap-2 text-xs">
              {['Rhodesian Ridgeback', 'Boerboel', 'Africanis', 'Harare', 'Bulawayo', 'Cat'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setGlobalSearchOpen(false);
                    navigate(`/pets?q=${encodeURIComponent(term)}`);
                  }}
                  className="rounded-md border border-[var(--petnest-border)] bg-[#FAF9F6] px-2.5 py-1.5 text-[#05384B] hover:border-[#EA580C] hover:text-[#EA580C] transition-colors cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setGlobalSearchOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand">Search pets</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Editorial Footer harmonized with PetNest Petrol Teal & Sunset Orange */}
      <footer className="mt-16 border-t-2 border-[#EA580C]/80 bg-[#032635] text-[#D7E6EC]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Link to="/" aria-label="PetNest Home" className="inline-block">
                <PetNestLogo variant="horizontal" size="md" inverted />
              </Link>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#B4CED8]">
                Where Pets Find Their Home. Zimbabwe’s trusted marketplace connecting responsible families, verified
                breeders, animal shelters, and local veterinary care.
              </p>
              <p className="mt-4 text-xs text-[#88ACB9]">
                Safety standard: PetNest never displays private street addresses and advises against paying deposits before
                viewing an animal in person.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Marketplace</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#B4CED8]">
                <li><Link to="/pets?purpose=adoption" className="hover:text-[#FFB347] transition-colors">Adopt a Pet</Link></li>
                <li><Link to="/pets?purpose=sale" className="hover:text-[#FFB347] transition-colors">Buy a Pet</Link></li>
                <li><Link to="/holiday-care" className="hover:text-[#FFB347] transition-colors">Holiday Pet Care</Link></li>
                <li><Link to="/pets?purpose=rehoming" className="hover:text-[#FFB347] transition-colors">Responsible Rehoming</Link></li>
                <li><Link to="/pets?purpose=temporary_care" className="hover:text-[#FFB347] transition-colors">Temporary Foster Care</Link></li>
                <li><Link to="/breeders" className="hover:text-[#FFB347] transition-colors">Breeders Directory</Link></li>
                <li><Link to="/shelters" className="hover:text-[#FFB347] transition-colors">Animal Shelters</Link></li>
                <li><Link to="/services" className="hover:text-[#FFB347] transition-colors">Pet Services</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Platform</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#B4CED8]">
                <li><Link to="/how-it-works" className="hover:text-[#FFB347] transition-colors">How It Works</Link></li>
                <li><Link to="/safety" className="hover:text-[#FFB347] transition-colors">Safety & Scam Prevention</Link></li>
                <li><Link to="/pricing" className="hover:text-[#FFB347] transition-colors">Pricing & Founding Offer</Link></li>
                <li><Link to="/about" className="hover:text-[#FFB347] transition-colors">About PetNest</Link></li>
                <li><Link to="/faq" className="hover:text-[#FFB347] transition-colors">Frequently Asked Questions</Link></li>
                <li><Link to="/contact" className="hover:text-[#FFB347] transition-colors">Contact Us</Link></li>
                <li><Link to="/report" className="hover:text-[#FFB347] transition-colors">Report Welfare Concern</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Governance & Legal</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#B4CED8]">
                <li><Link to="/legal/terms" className="hover:text-[#FFB347] transition-colors">Terms of Service</Link></li>
                <li><Link to="/legal/privacy" className="hover:text-[#FFB347] transition-colors">Privacy Policy</Link></li>
                <li><Link to="/legal/animal-welfare" className="hover:text-[#FFB347] transition-colors">Animal Welfare Policy</Link></li>
                <li><Link to="/legal/breeder-code" className="hover:text-[#FFB347] transition-colors">Breeder Code of Conduct</Link></li>
                <li><Link to="/legal/refunds" className="hover:text-[#FFB347] transition-colors">Refund Policy</Link></li>
                <li><Link to="/admin" className="hover:text-[#FFB347] transition-colors">Staff & Moderation Portal</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#9BBAC6]">
            <p className="inline-flex items-center gap-2">
              <CountryFlag code="ZW" size="xs" />
              <span>© {new Date().getFullYear()} PetNest Zimbabwe. Built for Harare, Bulawayo, Mutare, Gweru, and nationwide.</span>
            </p>
            <p className="text-xs font-medium text-[#E5F1F5]">
              Made with <span aria-label="love">❤️</span> by{' '}
              <span className="text-[#FFB347] font-semibold">Bright Cheteni</span>
            </p>
            <div className="flex items-center gap-4">
              <a href="/sitemap.xml" className="hover:text-white transition-colors">Sitemap</a>
              <a href="/robots.txt" className="hover:text-white transition-colors">Robots</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
