import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import {
  AppErrorBoundary,
  RouteLoadingFallback,
  useDismissInitialPreloader,
} from '@/src/components/brand/PetNestPreloader';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button, TooltipProvider } from '@/src/components/ui/primitives';
import { HomePage } from '@/src/pages/public/HomePage';

// Lazy-load secondary, dashboard, and admin routes so initial mobile boot skips
// heavy modules (recharts, zod, react-hook-form, and 35+ secondary screens).
const AdminLayout = lazy(() =>
  import('@/src/components/layout/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const DashboardLayout = lazy(() =>
  import('@/src/components/layout/DashboardLayout').then((m) => ({ default: m.DashboardLayout }))
);

const PetSearchPage = lazy(() =>
  import('@/src/pages/public/PetSearchPage').then((m) => ({ default: m.PetSearchPage }))
);
const AnimalProfilePage = lazy(() =>
  import('@/src/pages/public/AnimalProfilePage').then((m) => ({ default: m.AnimalProfilePage }))
);

const BreedersDirectoryPage = lazy(() =>
  import('@/src/pages/public/DirectoryPages').then((m) => ({ default: m.BreedersDirectoryPage }))
);
const BreederProfilePage = lazy(() =>
  import('@/src/pages/public/DirectoryPages').then((m) => ({ default: m.BreederProfilePage }))
);
const SheltersDirectoryPage = lazy(() =>
  import('@/src/pages/public/DirectoryPages').then((m) => ({ default: m.SheltersDirectoryPage }))
);
const ShelterProfilePage = lazy(() =>
  import('@/src/pages/public/DirectoryPages').then((m) => ({ default: m.ShelterProfilePage }))
);
const ServicesDirectoryPage = lazy(() =>
  import('@/src/pages/public/DirectoryPages').then((m) => ({ default: m.ServicesDirectoryPage }))
);
const ServiceProviderProfilePage = lazy(() =>
  import('@/src/pages/public/DirectoryPages').then((m) => ({ default: m.ServiceProviderProfilePage }))
);
const HolidayCareDirectoryPage = lazy(() =>
  import('@/src/pages/public/HolidayCarePage').then((m) => ({ default: m.HolidayCareDirectoryPage }))
);
const HolidayHostDetailPage = lazy(() =>
  import('@/src/pages/public/HolidayCarePage').then((m) => ({ default: m.HolidayHostDetailPage }))
);

const PricingPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.PricingPage }))
);
const HowItWorksPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.HowItWorksPage }))
);
const SafetyPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.SafetyPage }))
);
const AboutPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.FaqPage }))
);
const ReportPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.ReportPage }))
);
const LegalCmsPage = lazy(() =>
  import('@/src/pages/public/PricingAndStaticPages').then((m) => ({ default: m.LegalCmsPage }))
);

const RegisterPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.RegisterPage }))
);
const LoginPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const VerifyPhonePage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.VerifyPhonePage }))
);
const VerifyEmailPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.VerifyEmailPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
);
const OnboardingRolesPage = lazy(() =>
  import('@/src/pages/auth/AuthPages').then((m) => ({ default: m.OnboardingRolesPage }))
);

const DashboardHomePage = lazy(() =>
  import('@/src/pages/dashboard/DashboardHome').then((m) => ({ default: m.DashboardHomePage }))
);
const DashboardInboxPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardInboxAndApps').then((m) => ({ default: m.DashboardInboxPage }))
);
const DashboardEnquiriesPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardInboxAndApps').then((m) => ({ default: m.DashboardEnquiriesPage }))
);
const DashboardApplicationsPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardInboxAndApps').then((m) => ({ default: m.DashboardApplicationsPage }))
);
const DashboardProfilePage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardProfilePage }))
);
const DashboardOrganisationPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardOrganisationPage }))
);
const DashboardVerificationPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardVerificationPage }))
);
const DashboardListingsPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardListingsPage }))
);
const DashboardFavouritesPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardFavouritesPage }))
);
const DashboardSavedSearchesPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardSavedSearchesPage }))
);
const DashboardSubscriptionPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardSubscriptionPage }))
);
const DashboardPaymentsPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardPaymentsPage }))
);
const DashboardSettingsPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardSettingsPage }))
);
const DashboardNotificationsPage = lazy(() =>
  import('@/src/pages/dashboard/DashboardListingsAndAccount').then((m) => ({ default: m.DashboardNotificationsPage }))
);
const ListingWizardPage = lazy(() =>
  import('@/src/pages/dashboard/ListingWizardPage').then((m) => ({ default: m.ListingWizardPage }))
);
const DashboardHolidayCarePage = lazy(() =>
  import('@/src/pages/dashboard/DashboardHolidayCarePage').then((m) => ({ default: m.DashboardHolidayCarePage }))
);

const AdminOverviewPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewAndModeration').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminModerationPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewAndModeration').then((m) => ({ default: m.AdminModerationPage }))
);
const AdminVerificationsPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewAndModeration').then((m) => ({ default: m.AdminVerificationsPage }))
);
const AdminReportsPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewAndModeration').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminMessagesPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewAndModeration').then((m) => ({ default: m.AdminMessagesPage }))
);
const AdminUsersPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminPaymentsAndSubsPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminPaymentsAndSubsPage }))
);
const AdminPlansPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminPlansPage }))
);
const AdminPromosPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminPromosPage }))
);
const AdminContentPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminContentPage }))
);
const AdminCataloguesPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminCataloguesPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminNotificationsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminAuditPage = lazy(() =>
  import('@/src/pages/admin/AdminManagementPages').then((m) => ({ default: m.AdminAuditPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: (failureCount, err) => {
        const status = (err as { status?: number } | null)?.status;
        if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429) {
          return false;
        }
        return failureCount < 3;
      },
      retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 4000),
      refetchOnReconnect: true,
      refetchOnWindowFocus: (query) => query.state.status === 'error',
    },
  },
});

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <p className="font-mono-tabular text-sm font-medium text-[#EA580C]">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-[#05384B]">Page not found</h1>
      <p className="mt-2 text-sm text-[#4F6572]">
        The listing or directory page you requested may have been adopted, closed, or moved.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button asChild variant="brand"><Link to="/pets">Browse live pets</Link></Button>
        <Button asChild variant="outline"><Link to="/">Back to home</Link></Button>
      </div>
    </div>
  );
}

export default function App() {
  useDismissInitialPreloader(450);

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                {/* Public Website & Auth Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/pets" element={<PetSearchPage />} />
                  <Route path="/pets/:slug" element={<AnimalProfilePage />} />

                  <Route path="/breeders" element={<BreedersDirectoryPage />} />
                  <Route path="/breeders/:slug" element={<BreederProfilePage />} />

                  <Route path="/shelters" element={<SheltersDirectoryPage />} />
                  <Route path="/shelters/:slug" element={<ShelterProfilePage />} />

                  <Route path="/services" element={<ServicesDirectoryPage />} />
                  <Route path="/services/:category" element={<ServicesDirectoryPage />} />
                  <Route path="/services/:category/:slug" element={<ServiceProviderProfilePage />} />

                  <Route path="/holiday-care" element={<HolidayCareDirectoryPage />} />
                  <Route path="/holiday-care/:slug" element={<HolidayHostDetailPage />} />

                  <Route path="/pricing" element={<PricingPage />} />

                  {/* Static & Editable CMS Legal Pages */}
                  <Route path="/how-it-works" element={<HowItWorksPage />} />
                  <Route path="/safety" element={<SafetyPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faq" element={<FaqPage />} />
                  <Route path="/report" element={<ReportPage />} />
                  <Route path="/legal/terms" element={<LegalCmsPage slugOverride="terms" />} />
                  <Route path="/legal/privacy" element={<LegalCmsPage slugOverride="privacy" />} />
                  <Route path="/legal/animal-welfare" element={<LegalCmsPage slugOverride="animal-welfare" />} />
                  <Route path="/legal/breeder-code" element={<LegalCmsPage slugOverride="breeder-code" />} />
                  <Route path="/legal/refunds" element={<LegalCmsPage slugOverride="refunds" />} />

                  {/* Authentication & Multi-role Onboarding */}
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/verify-phone" element={<VerifyPhonePage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/onboarding/roles" element={<OnboardingRolesPage />} />

                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Authenticated User Dashboard (All 18 Routes) */}
                <Route path="/dashboard" element={<DashboardLayout />}>
                  <Route index element={<DashboardHomePage />} />
                  <Route path="profile" element={<DashboardProfilePage />} />
                  <Route path="organisation" element={<DashboardOrganisationPage />} />
                  <Route path="verification" element={<DashboardVerificationPage />} />
                  <Route path="listings" element={<DashboardListingsPage />} />
                  <Route path="listings/new" element={<ListingWizardPage />} />
                  <Route path="listings/:id/edit" element={<ListingWizardPage />} />
                  <Route path="inbox" element={<DashboardInboxPage />} />
                  <Route path="inbox/:threadId" element={<DashboardInboxPage />} />
                  <Route path="enquiries" element={<DashboardEnquiriesPage />} />
                  <Route path="applications" element={<DashboardApplicationsPage />} />
                  <Route path="holiday-care" element={<DashboardHolidayCarePage />} />
                  <Route path="favourites" element={<DashboardFavouritesPage />} />
                  <Route path="saved-searches" element={<DashboardSavedSearchesPage />} />
                  <Route path="subscription" element={<DashboardSubscriptionPage />} />
                  <Route path="payments" element={<DashboardPaymentsPage mode="payments" />} />
                  <Route path="receipts" element={<DashboardPaymentsPage mode="receipts" />} />
                  <Route path="settings" element={<DashboardSettingsPage />} />
                  <Route path="notifications" element={<DashboardNotificationsPage />} />
                </Route>

                {/* Admin & Moderation Portal (All 18 Routes) */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="moderation" element={<AdminModerationPage />} />
                  <Route path="verifications" element={<AdminVerificationsPage />} />
                  <Route path="listings" element={<AdminModerationPage showAll />} />
                  <Route path="users" element={<AdminUsersPage mode="users" />} />
                  <Route path="profiles" element={<AdminUsersPage mode="profiles" />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                  <Route path="messages" element={<AdminMessagesPage />} />
                  <Route path="payments" element={<AdminPaymentsAndSubsPage mode="payments" />} />
                  <Route path="subscriptions" element={<AdminPaymentsAndSubsPage mode="subscriptions" />} />
                  <Route path="plans" element={<AdminPlansPage />} />
                  <Route path="promos" element={<AdminPromosPage />} />
                  <Route path="content" element={<AdminContentPage />} />
                  <Route path="catalogues" element={<AdminCataloguesPage />} />
                  <Route path="notifications" element={<AdminNotificationsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="audit" element={<AdminAuditPage />} />
                  <Route path="staff" element={<AdminUsersPage mode="staff" />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster position="bottom-right" richColors closeButton />
        </TooltipProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
