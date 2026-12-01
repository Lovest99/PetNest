export type UserRole = 'seeker' | 'owner' | 'breeder' | 'shelter' | 'provider' | 'admin';

export type ListingPurpose = 'adoption' | 'sale' | 'rehoming' | 'temporary_care';

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'live'
  | 'reserved'
  | 'adopted'
  | 'sold'
  | 'rejected'
  | 'expired';

export type AgeBand = 'baby' | 'young' | 'adult' | 'senior';

export type PetSex = 'male' | 'female' | 'unknown';

export type PetSize = 'small' | 'medium' | 'large' | 'giant';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type EnquiryStage = 'new' | 'replied' | 'viewing_booked' | 'reserved' | 'closed';

export type ApplicationStatus = 'new' | 'shortlisted' | 'home_check' | 'approved' | 'declined';

export type ServiceCategorySlug =
  | 'vets'
  | 'mobile-vets'
  | 'grooming'
  | 'boarding'
  | 'daycare'
  | 'walking'
  | 'training'
  | 'transport'
  | 'sitting'
  | 'photography'
  | 'food-accessories';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  countryCode: string;
  city: string;
  suburb?: string;
  roles: UserRole[];
  phoneVerified: boolean;
  emailVerified: boolean;
  idVerified: boolean;
  verificationStatus: VerificationStatus;
  foundingMember: boolean;
  trustedAutoPublish: boolean;
  suspended: boolean;
  banned: boolean;
  planCode: string;
  organisation?: OrganisationProfile;
  notificationPrefs: {
    emailMessages: boolean;
    smsAlerts: boolean;
    savedSearchAlerts: boolean;
    tempCareReminders: boolean;
  };
  createdAt: string;
}

export interface OrganisationProfile {
  type: 'breeder' | 'shelter' | 'provider';
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  city: string;
  suburb: string;
  registrationNumber?: string;
  breedsKept?: string[];
  serviceCategories?: ServiceCategorySlug[];
  adoptionInstructions?: string;
  urgentNeeds?: string;
  operatingHours?: Record<string, string>;
  priceGuides?: { service: string; guide: string }[];
  whatsappNumber?: string;
  phoneNumber?: string;
  website?: string;
  coverImage?: string;
  galleryImages?: string[];
  verified: boolean;
  verificationLevel: 'none' | 'id_verified' | 'verified_breeder' | 'verified_shelter' | 'verified_provider';
  foundingMember?: boolean;
  openNow?: boolean;
  yearsActive?: number;
}

export interface VaccinationRecord {
  id: string;
  name: string;
  type: 'vaccination' | 'deworming' | 'tick_flea' | 'vet_check';
  date: string;
  nextDueDate?: string;
  vetClinic?: string;
  verifiedByVet?: boolean;
}

export interface TempCareDetails {
  startDate: string;
  returnDate: string;
  careNeeds: string;
  foodCostResponsibility: 'owner' | 'caregiver' | 'shared';
  vetCostResponsibility: 'owner' | 'caregiver' | 'shared';
  emergencyContactName: string;
  emergencyContactPhone: string;
  requireIdVerifiedCaregiver: boolean;
  agreementStatus: 'not_started' | 'generated' | 'signed_uploaded' | 'active' | 'returned' | 'overdue';
  caregiverUserId?: string;
  caregiverName?: string;
  signedDocumentRef?: string;
  halfwayReminderSent?: boolean;
  twoDayReminderSent?: boolean;
  returnConfirmedAt?: string;
}

export interface PetListing {
  id: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  ownerType: 'individual' | 'breeder' | 'shelter';
  ownerSlug?: string;
  ownerVerified: boolean;
  ownerVerificationLabel: string;
  ownerFoundingMember?: boolean;
  purpose: ListingPurpose;
  status: ListingStatus;
  name: string;
  species: string;
  breed: string;
  ageWeeks: number;
  ageBand: AgeBand;
  sex: PetSex;
  colour: string;
  size: PetSize;
  city: string;
  suburb: string;
  distanceKm?: number;
  priceUsd: number | null;
  adoptionFeeUsd: number | null;
  urgentAdoption?: boolean;
  featured: boolean;
  boostedUntil?: string | null;
  summary: string;
  description: string;
  temperamentTags: string[];
  compatibility: {
    goodWithChildren: boolean;
    goodWithDogs: boolean;
    goodWithCats: boolean;
    apartmentSuitable: boolean;
    requiresFencedYard: boolean;
  };
  health: {
    vaccinated: boolean;
    dewormed: boolean;
    sterilised: boolean;
    microchipped: boolean;
    microchipNumber?: string;
    knownConditions: string;
    vetCheckedDate?: string;
    records: VaccinationRecord[];
  };
  tempCare?: TempCareDetails;
  photos: string[];
  videoUrl?: string;
  moderationNotes?: string;
  statusTimeline: { status: string; date: string; note?: string }[];
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BreederSummary {
  userId: string;
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  city: string;
  suburb: string;
  breedsKept: string[];
  verified: boolean;
  foundingMember: boolean;
  registrationNumber?: string;
  yearsActive?: number;
  coverImage: string;
  galleryImages: string[];
  activeListingCount: number;
  whatsappNumber?: string;
  phoneNumber?: string;
}

export interface ShelterSummary {
  userId: string;
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  city: string;
  suburb: string;
  verified: boolean;
  registrationNumber?: string;
  adoptionInstructions: string;
  urgentNeeds?: string;
  coverImage: string;
  galleryImages: string[];
  activeListingCount: number;
  urgentCount: number;
  whatsappNumber?: string;
  phoneNumber?: string;
}

export interface ServiceProviderSummary {
  id: string;
  userId: string;
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  category: ServiceCategorySlug;
  categories: ServiceCategorySlug[];
  city: string;
  suburb: string;
  verified: boolean;
  foundingMember: boolean;
  openNow: boolean;
  operatingHours: Record<string, string>;
  priceGuides: { service: string; guide: string }[];
  coverImage: string;
  galleryImages: string[];
  phoneNumber?: string;
  whatsappNumber?: string;
  planTier: 'free' | 'pro' | 'premium';
}

export interface PricingPlan {
  code: string;
  name: string;
  audience: string;
  priceUsd: number;
  billingLabel: string;
  validityNote: string;
  category: 'adopter' | 'individual' | 'breeder' | 'provider' | 'shelter' | 'boost';
  mvpAvailable: boolean;
  highlighted?: boolean;
  limits: {
    activeListings: string;
    photosPerListing: number;
    featuredSlots: string;
    verificationIncluded: boolean;
  };
  benefits: string[];
  eligibility: string;
}

export interface MessageItem {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  body: string;
  photoUrl?: string;
  readAt?: string;
  flagged?: boolean;
  flagReason?: string;
  createdAt: string;
}

export interface InboxThread {
  id: string;
  listingId?: string;
  listingSlug?: string;
  listingName?: string;
  listingPhoto?: string;
  listingPurpose?: ListingPurpose;
  participantIds: string[];
  otherPartyName: string;
  otherPartyVerified: boolean;
  listerId: string;
  enquiryStage: EnquiryStage;
  privateNotes: string;
  contactRevealed: boolean;
  otherPartyPhone?: string;
  blockedBy?: string[];
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageAt: string;
  messages: MessageItem[];
}

export interface AdoptionApplication {
  id: string;
  listingId: string;
  listingSlug: string;
  listingName: string;
  listingPhoto: string;
  applicantId: string;
  applicantName: string;
  applicantCity: string;
  applicantVerified: boolean;
  listerId: string;
  listerName: string;
  status: ApplicationStatus;
  homeType: string;
  fencingDetails: string;
  existingPets: string;
  childrenInHome: string;
  hoursAloneDaily: string;
  petExperience: string;
  referenceName: string;
  referencePhone: string;
  additionalNotes?: string;
  agreementReady: boolean;
  timeline: { status: ApplicationStatus; date: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedSearch {
  id: string;
  userId: string;
  label: string;
  queryString: string;
  alertFrequency: 'instant' | 'daily' | 'weekly';
  createdAt: string;
}

export interface VerificationSubmission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  type: 'adopter_id' | 'breeder' | 'shelter' | 'provider';
  status: VerificationStatus;
  documentType: string;
  documentFileName: string;
  documentReferenceId: string;
  notes?: string;
  reviewNotes?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export type PaynowChannel = 'web' | 'ecocash' | 'onemoney' | 'innbucks';

export interface PaynowInnbucksInfo {
  authorizationcode: string;
  deep_link_url: string;
  qr_code: string;
  expires_at?: string;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  userId: string;
  userName: string;
  planCode: string;
  description: string;
  amountUsd: number;
  method: string;
  status: 'paid' | 'pending' | 'failed' | 'cancelled' | 'refunded';
  gateway?: 'paynow' | 'sandbox_paynow' | 'waived';
  channel?: PaynowChannel;
  reference?: string;
  paynowReference?: string;
  pollUrl?: string;
  redirectUrl?: string;
  instructions?: string;
  innbucksInfo?: PaynowInnbucksInfo;
  gatewayStatus?: string;
  targetType?: 'subscription' | 'holiday_booking' | 'listing_boost';
  targetId?: string;
  promoCode?: string;
  fulfilled?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface PaynowGatewayConfig {
  configured: boolean;
  mode: 'sandbox' | 'live';
  provider: 'paynow_zw' | 'ecocash_direct' | 'stripe';
  supportedChannels: PaynowChannel[];
  resultEndpoint: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  link?: string;
  category: 'message' | 'listing' | 'application' | 'verification' | 'temp_care' | 'system';
  read: boolean;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId?: string;
  reporterName: string;
  targetType: 'listing' | 'user' | 'message' | 'temp_care_overdue';
  targetId: string;
  targetLabel: string;
  category: 'scam_deposit' | 'animal_welfare' | 'underage_pet' | 'misrepresentation' | 'harassment' | 'overdue_return';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  assignedTo?: string;
  details: string;
  resolutionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CMSPage {
  slug: string;
  title: string;
  subtitle: string;
  approvalStatus: 'pending_petnest_legal_signoff' | 'approved';
  lastUpdated: string;
  sections: { heading: string; body: string }[];
}

export interface SpeciesCatalogue {
  id: string;
  name: string;
  slug: string;
  minAgeWeeksForSaleAdoption: number;
  breeds: string[];
}

export interface PlatformSettings {
  listingExpiryDays: number;
  gracePeriodDays: number;
  trustedAutoPublishEnabled: boolean;
  foundingMemberSlotsTotal: number;
  foundingMemberSlotsClaimed: number;
  requireHealthInfoBeforeSubmit: boolean;
  welfareSlaHours: number;
  supportEmail: string;
  supportWhatsapp: string;
  defaultCurrency: 'USD' | 'ZWG';
  smsSenderId: string;
  emailFromName: string;
  emailFromAddress: string;
  paymentProvider: 'paynow_zw' | 'ecocash_direct' | 'stripe';
  paymentMode: 'sandbox' | 'live';
  merchantDisplayName: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeSummary?: string;
  afterSummary?: string;
  createdAt: string;
}

export interface PromoCode {
  id: string;
  code: string;
  description: string;
  discountPercent: number;
  monthsFree: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type HolidayCareMode = 'host_home' | 'owner_home';

export type HolidayFoodArrangement =
  | 'owner_supplies_all'
  | 'owner_buys_budget'
  | 'host_supplies_billed';

export type HolidayBookingStatus =
  | 'pending_host'
  | 'accepted'
  | 'active_stay'
  | 'returned'
  | 'declined'
  | 'cancelled';

export interface HolidayHost {
  id: string;
  userId: string;
  slug: string;
  hostName: string;
  headline: string;
  bio: string;
  city: string;
  suburb: string;
  verified: boolean;
  foundingMember?: boolean;
  responseTimeLabel: string;
  acceptedSpecies: string[];
  acceptedSizes: PetSize[];
  careModes: HolidayCareMode[];
  dailyRateUsd: number;
  weeklyRateUsd: number;
  monthlyRateUsd: number;
  foodPolicy: 'owner_provides_food' | 'host_can_supply_extra' | 'both';
  homeFeatures: {
    fencedYard: boolean;
    indoorSleeping: boolean;
    noOtherPets: boolean;
    worksFromHome: boolean;
    ownPetsSummary: string;
    maxPetsAtOnce: number;
  };
  minDays: number;
  maxDays: number;
  availableNow: boolean;
  yearsExperience: number;
  completedStays: number;
  rating: number;
  coverImage: string;
  galleryImages: string[];
  whatsappNumber?: string;
  phoneNumber?: string;
  createdAt: string;
}

export interface HolidayDailyUpdate {
  id: string;
  authorId: string;
  authorName: string;
  date: string;
  mood: 'happy' | 'settled' | 'playful' | 'resting';
  ateWell: boolean;
  walked: boolean;
  note: string;
}

export interface HolidayBooking {
  id: string;
  bookingRef: string;
  hostId: string;
  hostSlug: string;
  hostUserId: string;
  hostName: string;
  hostCity: string;
  hostSuburb: string;
  hostPhoto: string;
  hostPhone?: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  careMode: HolidayCareMode;
  petName: string;
  petSpecies: string;
  petBreed: string;
  petAgeLabel: string;
  petSize: PetSize;
  vaccinatedConfirmed: boolean;
  checkInDate: string;
  checkOutDate: string;
  durationDays: number;
  pricingTierApplied: 'daily' | 'weekly' | 'monthly';
  agreedTotalUsd: number;
  foodArrangement: HolidayFoodArrangement;
  foodDetails: string;
  feedingSchedule: string;
  careInstructions: string;
  vetClinicName: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  paymentMethod?: string;
  receiptNumber?: string;
  status: HolidayBookingStatus;
  checkInConfirmedAt?: string;
  returnedConfirmedAt?: string;
  dailyUpdates: HolidayDailyUpdate[];
  ownerReview?: {
    rating: number;
    comment: string;
    createdAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

