import { useAppStore } from '@/src/store/useAppStore';
import type {
  AdoptionApplication,
  AuditLogEntry,
  BreederSummary,
  CMSPage,
  HolidayBooking,
  HolidayCareMode,
  HolidayFoodArrangement,
  HolidayHost,
  InboxThread,
  NotificationItem,
  PaginatedResponse,
  PaymentRecord,
  PaynowChannel,
  PaynowGatewayConfig,
  PaynowInnbucksInfo,
  PetListing,
  PetSize,
  PlatformSettings,
  PricingPlan,
  PromoCode,
  ReportRecord,
  SavedSearch,
  ServiceProviderSummary,
  ShelterSummary,
  SpeciesCatalogue,
  User,
  VerificationSubmission,
} from '@/src/types/petnest';

export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, code?: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

const TRANSIENT_HTTP_STATUSES = new Set([408, 502, 503, 504]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const maxAttempts = isIdempotent ? 3 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const token = useAppStore.getState().token;
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');
    if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    let res: Response;
    try {
      res = await fetch(path, {
        ...options,
        headers,
        credentials: 'include',
        cache: isIdempotent ? 'no-store' : options.cache,
      });
    } catch {
      if (attempt < maxAttempts - 1) {
        await delay(700 * (attempt + 1));
        continue;
      }
      throw new ApiError(0, 'Unable to reach the PetNest server. Please check your connection and try again.', 'NETWORK_ERROR');
    }

    const text = await res.text();
    let data: any = {};
    let parsedJson = true;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      parsedJson = false;
      data = { error: 'Unexpected response format from server.' };
    }

    const isRetryableStatus = TRANSIENT_HTTP_STATUSES.has(res.status) || (!parsedJson && text.trim().length > 0);
    if (isIdempotent && isRetryableStatus && attempt < maxAttempts - 1) {
      await delay(700 * (attempt + 1));
      continue;
    }

    if (!res.ok) {
      if (res.status === 401 && path !== '/api/auth/login' && path !== '/api/auth/admin-login') {
        useAppStore.getState().clearSession();
      }
      throw new ApiError(
        res.status,
        data?.error || defaultStatusMessage(res.status),
        data?.code,
        data?.fieldErrors
      );
    }

    if (!parsedJson && text.trim().length > 0) {
      throw new ApiError(502, 'The server is still starting up. Please tap Try again in a moment.', 'INVALID_JSON');
    }

    return data as T;
  }

  throw new ApiError(0, 'Unable to reach the PetNest server. Please try again.', 'NETWORK_ERROR');
}

function defaultStatusMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Please sign in to access this area.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource could not be found.';
    case 422:
      return 'Please check the highlighted form fields.';
    case 429:
      return 'Too many requests. Please wait a moment before trying again.';
    default:
      return 'Something went wrong on our end. Please try again.';
  }
}

export const authApi = {
  register: (body: {
    fullName: string;
    email: string;
    phone: string;
    countryCode: string;
    password: string;
    city: string;
    suburb?: string;
  }) =>
    apiFetch<{
      token: string;
      user: User;
      verificationDispatch: { phoneOtpPreview?: string; emailTokenPreview?: string };
    }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    apiFetch<{ token: string; user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => apiFetch<{ user: User }>('/api/auth/me'),

  sendPhoneOtp: () =>
    apiFetch<{ sent: boolean; message: string; devOtpPreview?: string }>('/api/auth/verify-phone/send', { method: 'POST' }),

  confirmPhoneOtp: (code: string) =>
    apiFetch<{ verified: boolean; user: User }>('/api/auth/verify-phone/confirm', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  sendEmailVerification: () =>
    apiFetch<{ sent: boolean; message: string; devTokenPreview?: string }>('/api/auth/verify-email/send', {
      method: 'POST',
    }),

  confirmEmailVerification: (token: string) =>
    apiFetch<{ verified: boolean; user: User }>('/api/auth/verify-email/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  forgotPassword: (email: string) =>
    apiFetch<{ ok: boolean; message: string; devResetTokenPreview?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    apiFetch<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),

  saveOnboardingRoles: (body: Record<string, unknown>) =>
    apiFetch<{ user: User }>('/api/auth/roles', { method: 'POST', body: JSON.stringify(body) }),

  adminStatus: () => apiFetch<{ needsSetup: boolean; envConfigured: boolean }>('/api/auth/admin-status'),

  adminBootstrap: (passcode: string) =>
    apiFetch<{ token: string; user: User }>('/api/auth/admin-bootstrap', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogin: (passcode: string) =>
    apiFetch<{ token: string; user: User }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
};

export const marketplaceApi = {
  getHome: () =>
    apiFetch<{
      heroImage: string;
      speciesCounts: { id: string; name: string; slug: string; count: number }[];
      recentPets: PetListing[];
      featuredBreeders: BreederSummary[];
      urgentShelters: ShelterSummary[];
      urgentPets: PetListing[];
      serviceCategories: { slug: string; name: string; shortDescription: string }[];
      foundingSlotsRemaining: number;
    }>('/api/home'),

  getCatalogues: () =>
    apiFetch<{
      species: SpeciesCatalogue[];
      serviceCategories: { slug: string; name: string; shortDescription: string }[];
      cities: { name: string; lat: number; lng: number; suburbs: string[] }[];
      settings: {
        listingExpiryDays: number;
        requireHealthInfoBeforeSubmit: boolean;
        foundingMemberSlotsTotal: number;
        foundingMemberSlotsClaimed: number;
      };
    }>('/api/catalogues'),

  searchListings: (params: URLSearchParams) => apiFetch<PaginatedResponse<PetListing>>(`/api/listings?${params.toString()}`),

  getListing: (slug: string) =>
    apiFetch<{
      listing: PetListing;
      ownerSummary: {
        id: string;
        name: string;
        type: string;
        slug?: string;
        city: string;
        suburb: string;
        verified: boolean;
        verificationLabel: string;
        foundingMember?: boolean;
        memberSince: string;
        registrationNumber?: string;
      } | null;
      similar: PetListing[];
    }>(`/api/listings/${encodeURIComponent(slug)}`),

  getBreeders: (params: URLSearchParams) =>
    apiFetch<{ items: BreederSummary[]; total: number }>(`/api/breeders?${params.toString()}`),

  getBreeder: (slug: string) =>
    apiFetch<{ breeder: BreederSummary; listings: PetListing[] }>(`/api/breeders/${encodeURIComponent(slug)}`),

  getShelters: (params: URLSearchParams) =>
    apiFetch<{ items: ShelterSummary[]; total: number }>(`/api/shelters?${params.toString()}`),

  getShelter: (slug: string) =>
    apiFetch<{ shelter: ShelterSummary; listings: PetListing[] }>(`/api/shelters/${encodeURIComponent(slug)}`),

  getServices: (params: URLSearchParams) =>
    apiFetch<{
      items: ServiceProviderSummary[];
      categories: { slug: string; name: string; shortDescription: string }[];
      total: number;
    }>(`/api/services?${params.toString()}`),

  getServiceProvider: (category: string, slug: string) =>
    apiFetch<{ provider: ServiceProviderSummary }>(
      `/api/services/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`
    ),

  getPlans: () =>
    apiFetch<{
      plans: PricingPlan[];
      foundingOffer: { totalSlots: number; claimedSlots: number; remainingSlots: number; benefit: string };
    }>('/api/plans'),

  getCmsPage: (slug: string) => apiFetch<{ page: CMSPage }>(`/api/cms/${encodeURIComponent(slug)}`),

  submitContact: (body: { name: string; email: string; phone?: string; topic: string; message: string }) =>
    apiFetch<{ ok: boolean; id: string; message: string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  submitReport: (body: {
    targetType: 'listing' | 'user' | 'message' | 'temp_care_overdue';
    targetId: string;
    targetLabel: string;
    category: string;
    details: string;
  }) => apiFetch<{ ok: boolean; report: ReportRecord }>('/api/reports', { method: 'POST', body: JSON.stringify(body) }),
};

export const dashboardApi = {
  getOverview: () =>
    apiFetch<{
      kpis: {
        liveListings: number;
        pendingListings: number;
        unreadMessages: number;
        activeApplications: number;
        savedFavourites: number;
        totalViews: number;
      };
      tasks: { title: string; link: string; actionLabel: string }[];
      listingStatusBreakdown: { label: string; count: number }[];
      verificationStatus: string;
      plan: PricingPlan;
      recentActivity: NotificationItem[];
      activitySeries: { day: string; views: number; enquiries: number }[];
    }>('/api/dashboard/overview'),

  updateProfile: (body: Record<string, unknown>) =>
    apiFetch<{ user: User }>('/api/dashboard/profile', { method: 'PATCH', body: JSON.stringify(body) }),

  updateOrganisation: (body: Record<string, unknown>) =>
    apiFetch<{ user: User }>('/api/dashboard/organisation', { method: 'PATCH', body: JSON.stringify(body) }),

  updateSettings: (body: Record<string, unknown>) =>
    apiFetch<{ user: User }>('/api/dashboard/settings', { method: 'PATCH', body: JSON.stringify(body) }),

  getVerifications: () => apiFetch<{ items: VerificationSubmission[]; status: string }>('/api/dashboard/verifications'),

  submitVerification: (body: { type: string; documentType: string; documentFileName: string; notes?: string }) =>
    apiFetch<{ submission: VerificationSubmission; user: User }>('/api/dashboard/verifications', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getMyListings: () => apiFetch<{ items: PetListing[] }>('/api/dashboard/listings'),

  createListing: (body: Record<string, unknown>) =>
    apiFetch<{ listing: PetListing }>('/api/listings', { method: 'POST', body: JSON.stringify(body) }),

  updateListing: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ listing: PetListing }>(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteListing: (id: string) => apiFetch<{ ok: boolean }>(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  boostListing: (id: string, method = 'EcoCash USD') =>
    apiFetch<{ listing: PetListing; receipt: PaymentRecord }>(`/api/listings/${encodeURIComponent(id)}/boost`, {
      method: 'POST',
      body: JSON.stringify({ method }),
    }),

  tempCareAction: (listingId: string, body: { action: string; signedDocumentRef?: string }) =>
    apiFetch<{ listing: PetListing }>(`/api/temp-care/${encodeURIComponent(listingId)}/agreement`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getInbox: () => apiFetch<{ threads: InboxThread[] }>('/api/inbox'),

  getThread: (threadId: string) => apiFetch<{ thread: InboxThread }>(`/api/inbox/${encodeURIComponent(threadId)}`),

  startThread: (body: { listingId?: string; recipientId?: string; body: string }) =>
    apiFetch<{ thread: InboxThread }>('/api/inbox', { method: 'POST', body: JSON.stringify(body) }),

  sendMessage: (threadId: string, body: { body: string; photoUrl?: string }) =>
    apiFetch<{ thread: InboxThread }>(`/api/inbox/${encodeURIComponent(threadId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateThreadStatus: (threadId: string, body: { enquiryStage?: string; privateNotes?: string; contactRevealed?: boolean }) =>
    apiFetch<{ thread: InboxThread }>(`/api/inbox/${encodeURIComponent(threadId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  blockThread: (threadId: string) =>
    apiFetch<{ thread: InboxThread }>(`/api/inbox/${encodeURIComponent(threadId)}/block`, { method: 'POST' }),

  getApplications: () => apiFetch<{ submitted: AdoptionApplication[]; received: AdoptionApplication[] }>('/api/applications'),

  submitApplication: (body: Record<string, unknown>) =>
    apiFetch<{ application: AdoptionApplication }>('/api/applications', { method: 'POST', body: JSON.stringify(body) }),

  updateApplication: (id: string, body: { status?: string; note?: string; agreementReady?: boolean }) =>
    apiFetch<{ application: AdoptionApplication }>(`/api/applications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  getFavourites: () => apiFetch<{ ids: string[]; items: PetListing[] }>('/api/favourites'),

  toggleFavourite: (listingId: string) =>
    apiFetch<{ ids: string[]; saved: boolean }>(`/api/favourites/${encodeURIComponent(listingId)}`, { method: 'POST' }),

  getSavedSearches: () => apiFetch<{ items: SavedSearch[] }>('/api/saved-searches'),

  createSavedSearch: (body: { label: string; queryString: string; alertFrequency?: string }) =>
    apiFetch<{ item: SavedSearch }>('/api/saved-searches', { method: 'POST', body: JSON.stringify(body) }),

  deleteSavedSearch: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/saved-searches/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getNotifications: () => apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications'),

  markAllNotificationsRead: () => apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'PATCH' }),

  getSubscriptions: () =>
    apiFetch<{
      currentPlan: PricingPlan;
      plans: PricingPlan[];
      foundingMember: boolean;
      foundingSlotsRemaining: number;
    }>('/api/subscriptions'),

  selectPlan: (body: { planCode: string; promoCode?: string; paymentMethod?: string }) =>
    apiFetch<{ user: User; plan: PricingPlan; receipt: PaymentRecord }>('/api/subscriptions/select', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getPayments: () => apiFetch<{ items: PaymentRecord[] }>('/api/payments'),
};

export const paynowApi = {
  getConfig: () => apiFetch<PaynowGatewayConfig>('/api/paynow/config'),

  initiate: (body: {
    targetType: 'subscription' | 'holiday_booking' | 'listing_boost';
    targetId: string;
    channel: PaynowChannel;
    phone?: string;
    promoCode?: string;
  }) =>
    apiFetch<{
      payment: PaymentRecord;
      paidImmediately: boolean;
      sandboxSimulated: boolean;
      redirectUrl?: string;
      instructions?: string;
      innbucksInfo?: PaynowInnbucksInfo;
      user?: User;
    }>('/api/paynow/initiate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  checkStatus: (paymentIdOrRef: string) =>
    apiFetch<{
      payment: PaymentRecord;
      paid: boolean;
      gatewayStatus: string;
      message?: string;
      user?: User;
    }>(`/api/paynow/status/${encodeURIComponent(paymentIdOrRef)}`),

  sandboxConfirm: (paymentId: string) =>
    apiFetch<{
      payment: PaymentRecord;
      paid: boolean;
      user?: User;
    }>(`/api/paynow/sandbox-confirm/${encodeURIComponent(paymentId)}`, {
      method: 'POST',
    }),
};

export const adminApi = {
  getOverview: () =>
    apiFetch<{
      kpis: {
        newUsers: number;
        liveListings: number;
        pendingReviews: number;
        openReports: number;
        activeSubscribers: number;
        mrrUsd: number;
        adoptionsAndSalesMonth: number;
        welfareSlaMetPercent: number;
        welfareAvgHours: number;
      };
      trends: { month: string; users: number; listings: number; mrr: number }[];
      recentActivity: AuditLogEntry[];
    }>('/api/admin/overview'),

  getModeration: () => apiFetch<{ queue: PetListing[]; allListings: PetListing[] }>('/api/admin/moderation'),

  reviewListing: (id: string, body: { decision: 'approve' | 'reject' | 'request_changes'; reason?: string }) =>
    apiFetch<{ listing: PetListing }>(`/api/admin/listings/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getVerifications: () => apiFetch<{ items: VerificationSubmission[] }>('/api/admin/verifications'),

  reviewVerification: (id: string, body: { decision: 'verified' | 'rejected'; reviewNotes?: string }) =>
    apiFetch<{ item: VerificationSubmission }>(`/api/admin/verifications/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getUsers: () => apiFetch<{ items: User[] }>('/api/admin/users'),

  updateUser: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ user: User }>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }),

  getReports: () => apiFetch<{ items: ReportRecord[] }>('/api/admin/reports'),

  updateReport: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ report: ReportRecord }>(`/api/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  getMessages: () => apiFetch<{ items: any[] }>('/api/admin/messages'),
  getPayments: () => apiFetch<{ items: PaymentRecord[] }>('/api/admin/payments'),
  getPlans: () => apiFetch<{ items: PricingPlan[] }>('/api/admin/plans'),
  updatePlan: (code: string, body: Record<string, unknown>) =>
    apiFetch<{ plan: PricingPlan }>(`/api/admin/plans/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getPromos: () => apiFetch<{ items: PromoCode[] }>('/api/admin/promos'),
  createPromo: (body: Record<string, unknown>) =>
    apiFetch<{ promo: PromoCode }>('/api/admin/promos', { method: 'POST', body: JSON.stringify(body) }),
  getContent: () => apiFetch<{ items: CMSPage[] }>('/api/admin/content'),
  updateContent: (slug: string, body: Record<string, unknown>) =>
    apiFetch<{ page: CMSPage }>(`/api/admin/content/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getCatalogues: () =>
    apiFetch<{ species: SpeciesCatalogue[]; serviceCategories: { slug: string; name: string; shortDescription: string }[] }>(
      '/api/admin/catalogues'
    ),
  updateSpecies: (id: string, body: { minAgeWeeksForSaleAdoption: number; breeds: string[] }) =>
    apiFetch<{ species: SpeciesCatalogue }>(`/api/admin/catalogues/species/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  getNotificationTemplates: () => apiFetch<{ items: any[] }>('/api/admin/notifications'),
  updateNotificationTemplate: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ template: any }>(`/api/admin/notifications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getSettings: () => apiFetch<{ settings: PlatformSettings }>('/api/admin/settings'),
  updateSettings: (body: Partial<PlatformSettings>) =>
    apiFetch<{ settings: PlatformSettings }>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(body) }),
  changeAdminPassword: (body: { currentPassword: string; newPassword: string }) =>
    apiFetch<{ ok: boolean; message: string }>('/api/admin/password', { method: 'POST', body: JSON.stringify(body) }),
  getAuditLogs: () => apiFetch<{ items: AuditLogEntry[] }>('/api/admin/audit'),
};

export const holidayCareApi = {
  getHosts: (params: URLSearchParams) =>
    apiFetch<{ items: HolidayHost[]; total: number }>(`/api/holiday-care/hosts?${params.toString()}`),

  getHost: (slug: string) =>
    apiFetch<{
      host: HolidayHost;
      reviews: { id: string; ownerName: string; petName: string; durationDays: number; rating: number; comment: string; createdAt: string }[];
    }>(`/api/holiday-care/hosts/${encodeURIComponent(slug)}`),

  getMyHostProfile: () => apiFetch<{ host: HolidayHost | null }>('/api/holiday-care/my-host'),

  saveHostProfile: (body: {
    hostName: string;
    headline: string;
    bio: string;
    city: string;
    suburb: string;
    acceptedSpecies: string[];
    acceptedSizes: PetSize[];
    careModes: HolidayCareMode[];
    dailyRateUsd: number;
    weeklyRateUsd: number;
    monthlyRateUsd: number;
    foodPolicy: 'owner_provides_food' | 'host_can_supply_extra' | 'both';
    fencedYard: boolean;
    indoorSleeping: boolean;
    noOtherPets: boolean;
    worksFromHome: boolean;
    ownPetsSummary: string;
    maxPetsAtOnce: number;
    minDays: number;
    maxDays: number;
    availableNow: boolean;
    yearsExperience: number;
  }) => apiFetch<{ host: HolidayHost }>('/api/holiday-care/hosts', { method: 'POST', body: JSON.stringify(body) }),

  getMyBookings: () =>
    apiFetch<{ asOwner: HolidayBooking[]; asHost: HolidayBooking[] }>('/api/holiday-care/bookings'),

  createBooking: (body: {
    hostId: string;
    careMode: HolidayCareMode;
    petName: string;
    petSpecies: string;
    petBreed: string;
    petAgeLabel: string;
    petSize: PetSize;
    vaccinatedConfirmed: boolean;
    checkInDate: string;
    checkOutDate: string;
    foodArrangement: HolidayFoodArrangement;
    foodDetails: string;
    feedingSchedule: string;
    careInstructions: string;
    vetClinicName: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }) => apiFetch<{ booking: HolidayBooking }>('/api/holiday-care/bookings', { method: 'POST', body: JSON.stringify(body) }),

  updateBookingStatus: (
    id: string,
    body: {
      action: 'accept' | 'decline' | 'check_in' | 'confirm_return' | 'cancel';
      rating?: number;
      reviewComment?: string;
    }
  ) =>
    apiFetch<{ booking: HolidayBooking }>(`/api/holiday-care/bookings/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  payBooking: (id: string, method = 'EcoCash USD') =>
    apiFetch<{ booking: HolidayBooking; receipt: PaymentRecord }>(
      `/api/holiday-care/bookings/${encodeURIComponent(id)}/pay`,
      { method: 'POST', body: JSON.stringify({ method }) }
    ),

  addDailyUpdate: (
    id: string,
    body: { mood: 'happy' | 'settled' | 'playful' | 'resting'; ateWell: boolean; walked: boolean; note: string }
  ) =>
    apiFetch<{ booking: HolidayBooking }>(`/api/holiday-care/bookings/${encodeURIComponent(id)}/updates`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

