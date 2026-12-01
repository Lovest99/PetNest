import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  extractBearerToken,
  hashPassword,
  rateLimit,
  sanitizeExternalVideoUrl,
  sanitizePublicImageUrl,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type AuthedRequest,
} from './server/auth.ts';
import { appendAudit, calcAgeBand, getDb, IMAGES, saveDb, stripPrivateUser } from './server/db.ts';
import {
  getPaynowConfig,
  initiatePaynowCheckout,
  isPaynowStatusFailed,
  isPaynowStatusPaid,
  normalizeZimbabwePhone,
  pollPaynowTransaction,
  verifyPaynowWebhookHash,
  type PaynowChannel,
} from './server/paynow.ts';
import type {
  AdoptionApplication,
  BreederSummary,
  HolidayBooking,
  HolidayCareMode,
  HolidayFoodArrangement,
  HolidayHost,
  ListingPurpose,
  ListingStatus,
  PaymentRecord,
  PetListing,
  PetSize,
  ServiceProviderSummary,
  ShelterSummary,
  UserRole,
} from './src/types/petnest.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const distIndexPath = path.resolve(process.cwd(), 'dist', 'index.html');
const runningUnderTsx =
  process.execArgv.some((arg) => arg.includes('tsx')) ||
  process.argv.includes('--port');
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && !runningUnderTsx && fs.existsSync(distIndexPath));

app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, mode: isProduction ? 'production' : 'development' });
});

// Attach authenticated user if valid Bearer token is present
function attachAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) return next();
  const payload = verifySessionToken(token);
  if (!payload) return next();
  const db = getDb();
  const found = db.users.find((u) => u.id === payload.sub);
  if (found && !found.banned) {
    req.user = stripPrivateUser(found);
    req.userId = found.id;
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || !req.userId) {
    return res.status(401).json({ error: 'Authentication required. Please log in to continue.', code: 'UNAUTHENTICATED' });
  }
  if (req.user.suspended || req.user.banned) {
    return res.status(403).json({ error: 'This account is currently restricted. Contact support.', code: 'ACCOUNT_RESTRICTED' });
  }
  return next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || !req.userId) {
    return res.status(401).json({ error: 'Administrator sign-in required.', code: 'UNAUTHENTICATED' });
  }
  if (!req.user.roles.includes('admin')) {
    return res.status(403).json({ error: 'Administrator permission required.', code: 'FORBIDDEN' });
  }
  return next();
}

app.use('/api', attachAuth);

function makeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) +
    '-' +
    Math.random().toString(36).slice(2, 6)
  );
}

function buildBreeders(db = getDb()): BreederSummary[] {
  return db.users
    .filter((u) => !u.banned && !u.suspended && u.roles.includes('breeder') && u.organisation?.type === 'breeder')
    .map((u) => {
      const org = u.organisation!;
      const activeListingCount = db.listings.filter((l) => l.ownerId === u.id && l.status === 'live').length;
      return {
        userId: u.id,
        slug: org.slug,
        name: org.name,
        tagline: org.tagline,
        bio: org.bio,
        city: org.city,
        suburb: org.suburb,
        breedsKept: org.breedsKept || [],
        verified: org.verified,
        foundingMember: Boolean(u.foundingMember || org.foundingMember),
        registrationNumber: org.registrationNumber,
        yearsActive: org.yearsActive,
        coverImage: org.coverImage || IMAGES.ridgeback,
        galleryImages: org.galleryImages || [IMAGES.ridgeback],
        activeListingCount,
        whatsappNumber: org.whatsappNumber,
        phoneNumber: org.phoneNumber,
      };
    });
}

function buildShelters(db = getDb()): ShelterSummary[] {
  return db.users
    .filter((u) => !u.banned && !u.suspended && u.roles.includes('shelter') && u.organisation?.type === 'shelter')
    .map((u) => {
      const org = u.organisation!;
      const liveListings = db.listings.filter((l) => l.ownerId === u.id && l.status === 'live');
      return {
        userId: u.id,
        slug: org.slug,
        name: org.name,
        tagline: org.tagline,
        bio: org.bio,
        city: org.city,
        suburb: org.suburb,
        verified: org.verified,
        registrationNumber: org.registrationNumber,
        adoptionInstructions: org.adoptionInstructions || 'Apply directly through PetNest.',
        urgentNeeds: org.urgentNeeds,
        coverImage: org.coverImage || IMAGES.rescueDog,
        galleryImages: org.galleryImages || [IMAGES.rescueDog],
        activeListingCount: liveListings.length,
        urgentCount: liveListings.filter((l) => l.urgentAdoption).length,
        whatsappNumber: org.whatsappNumber,
        phoneNumber: org.phoneNumber,
      };
    });
}

// ============================================================================
// AUTHENTICATION & ONBOARDING ROUTES
// ============================================================================

app.post('/api/auth/register', rateLimit('auth_register', 20, 60_000), (req: Request, res: Response) => {
  const { fullName, email, phone, countryCode = '+263', password, city, suburb } = req.body || {};
  const fieldErrors: Record<string, string> = {};
  if (!fullName || String(fullName).trim().length < 2) fieldErrors.fullName = 'Please enter your full name.';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) fieldErrors.email = 'Enter a valid email address.';
  const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
  if (cleanPhone.length < 7 || cleanPhone.length > 15) fieldErrors.phone = 'Enter a valid mobile number (7–15 digits).';
  if (!password || String(password).length < 8) fieldErrors.password = 'Password must be at least 8 characters.';
  if (!city || String(city).trim().length < 2) fieldErrors.city = 'Select or enter your city.';
  if (Object.keys(fieldErrors).length > 0) {
    return res.status(422).json({ error: 'Please correct the highlighted fields.', code: 'VALIDATION_ERROR', fieldErrors });
  }

  const db = getDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(422).json({
      error: 'An account with this email already exists.',
      code: 'VALIDATION_ERROR',
      fieldErrors: { email: 'Email is already registered.' },
    });
  }

  const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const newUser = {
    id: userId,
    fullName: String(fullName).trim(),
    email: normalizedEmail,
    phone: cleanPhone,
    countryCode: String(countryCode).trim() || '+263',
    city: String(city).trim(),
    suburb: suburb ? String(suburb).trim() : '',
    roles: ['seeker'] as UserRole[],
    phoneVerified: false,
    emailVerified: false,
    idVerified: false,
    verificationStatus: 'unverified' as const,
    foundingMember: false,
    trustedAutoPublish: false,
    suspended: false,
    banned: false,
    planCode: 'free_account',
    passwordHash: hashPassword(String(password)),
    notificationPrefs: { emailMessages: true, smsAlerts: true, savedSearchAlerts: true, tempCareReminders: true },
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  const otp = String(crypto.randomInt(100000, 999999));
  db.pendingOtps[userId] = { code: otp, expiresAt: Date.now() + 15 * 60_000 };
  const emailToken = crypto.randomBytes(16).toString('hex');
  db.pendingEmailTokens[userId] = { token: emailToken, expiresAt: Date.now() + 24 * 60 * 60_000 };

  db.notifications.unshift({
    id: `not_${Date.now()}`,
    userId,
    title: 'Welcome to PetNest Zimbabwe',
    body: 'Complete phone verification and role setup to list pets or submit verified enquiries.',
    link: '/verify-phone',
    category: 'system',
    read: false,
    createdAt: new Date().toISOString(),
  });
  saveDb(db);

  const token = signSessionToken(userId);
  return res.status(201).json({
    token,
    user: stripPrivateUser(newUser),
    verificationDispatch: {
      phoneOtpPreview: process.env.SMS_PROVIDER_API_KEY ? undefined : otp,
      emailTokenPreview: process.env.SMTP_URL ? undefined : emailToken,
    },
  });
});

app.post('/api/auth/login', rateLimit('auth_login', 30, 60_000), (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(422).json({ error: 'Email and password are required.', code: 'VALIDATION_ERROR' });
  }
  const db = getDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  const found = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!found || !found.passwordHash || !verifyPassword(String(password), found.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.', code: 'INVALID_CREDENTIALS' });
  }
  if (found.banned) {
    return res.status(403).json({ error: 'This account has been banned for policy violations.', code: 'ACCOUNT_BANNED' });
  }
  const token = signSessionToken(found.id);
  return res.json({ token, user: stripPrivateUser(found) });
});

app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
  const db = getDb();
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const claimed = Boolean(db.adminPasswordHash);
  return res.json({
    needsSetup: !envConfigured && !claimed,
    envConfigured,
  });
});

app.post('/api/auth/admin-bootstrap', rateLimit('admin_bootstrap', 10, 60_000), (req: Request, res: Response) => {
  const db = getDb();
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  if (envConfigured || db.adminPasswordHash) {
    return res.status(403).json({ error: 'Administrator credentials are already configured.', code: 'ALREADY_CONFIGURED' });
  }
  const { passcode } = req.body || {};
  if (!passcode || String(passcode).trim().length < 8) {
    return res.status(422).json({
      error: 'Choose an administrator password of at least 8 characters.',
      code: 'VALIDATION_ERROR',
      fieldErrors: { passcode: 'Minimum 8 characters required.' },
    });
  }
  db.adminPasswordHash = hashPassword(String(passcode).trim());
  const adminUser = db.users.find((u) => u.roles.includes('admin'));
  if (!adminUser) {
    return res.status(500).json({ error: 'Admin account unavailable.' });
  }
  appendAudit(db, { id: adminUser.id, name: adminUser.fullName }, 'CLAIM_ADMIN_SETUP', 'auth', adminUser.id, 'unclaimed', 'claimed');
  saveDb(db);
  const token = signSessionToken(adminUser.id);
  return res.json({ token, user: stripPrivateUser(adminUser) });
});

app.post('/api/auth/admin-login', rateLimit('admin_login', 20, 60_000), (req: Request, res: Response) => {
  const { passcode } = req.body || {};
  if (!passcode) {
    return res.status(422).json({ error: 'Administrator password is required.', code: 'VALIDATION_ERROR' });
  }
  const db = getDb();
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  let valid = false;
  if (envPass) {
    const a = Buffer.from(String(passcode));
    const b = Buffer.from(envPass);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (db.adminPasswordHash) {
    valid = verifyPassword(String(passcode), db.adminPasswordHash);
  } else {
    return res.status(403).json({ error: 'Administrator password has not been claimed yet.', code: 'ADMIN_SETUP_REQUIRED' });
  }
  if (!valid) {
    return res.status(401).json({ error: 'Incorrect administrator password.', code: 'INVALID_CREDENTIALS' });
  }
  const adminUser = db.users.find((u) => u.roles.includes('admin'));
  if (!adminUser) return res.status(500).json({ error: 'Admin profile missing.' });
  const token = signSessionToken(adminUser.id);
  return res.json({ token, user: stripPrivateUser(adminUser) });
});

app.post('/api/auth/logout', (_req: Request, res: Response) => {
  return res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  return res.json({ user: stripPrivateUser(user) });
});

app.post('/api/auth/verify-phone/send', requireAuth, rateLimit('otp_send', 10, 60_000), (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const otp = String(crypto.randomInt(100000, 999999));
  db.pendingOtps[req.userId!] = { code: otp, expiresAt: Date.now() + 15 * 60_000 };
  saveDb(db);
  return res.json({
    sent: true,
    message: `A 6-digit verification code has been dispatched to ${req.user!.countryCode} ${req.user!.phone}.`,
    devOtpPreview: process.env.SMS_PROVIDER_API_KEY ? undefined : otp,
  });
});

app.post('/api/auth/verify-phone/confirm', requireAuth, (req: AuthedRequest, res: Response) => {
  const { code } = req.body || {};
  const db = getDb();
  const pending = db.pendingOtps[req.userId!];
  if (!pending || pending.expiresAt < Date.now() || pending.code !== String(code || '').trim()) {
    return res.status(422).json({
      error: 'Invalid or expired 6-digit OTP code.',
      code: 'VALIDATION_ERROR',
      fieldErrors: { code: 'Please check the code and try again.' },
    });
  }
  const user = db.users.find((u) => u.id === req.userId);
  if (user) {
    user.phoneVerified = true;
    delete db.pendingOtps[req.userId!];
    saveDb(db);
    return res.json({ verified: true, user: stripPrivateUser(user) });
  }
  return res.status(404).json({ error: 'Account not found.' });
});

app.post('/api/auth/verify-email/send', requireAuth, rateLimit('email_send', 10, 60_000), (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const token = crypto.randomBytes(12).toString('hex');
  db.pendingEmailTokens[req.userId!] = { token, expiresAt: Date.now() + 24 * 60 * 60_000 };
  saveDb(db);
  return res.json({
    sent: true,
    message: `Verification link sent to ${req.user!.email}.`,
    devTokenPreview: process.env.SMTP_URL ? undefined : token,
  });
});

app.post('/api/auth/verify-email/confirm', requireAuth, (req: AuthedRequest, res: Response) => {
  const { token } = req.body || {};
  const db = getDb();
  const pending = db.pendingEmailTokens[req.userId!];
  if (!pending || pending.expiresAt < Date.now() || pending.token !== String(token || '').trim()) {
    return res.status(422).json({ error: 'Invalid or expired email verification token.', code: 'VALIDATION_ERROR' });
  }
  const user = db.users.find((u) => u.id === req.userId);
  if (user) {
    user.emailVerified = true;
    delete db.pendingEmailTokens[req.userId!];
    saveDb(db);
    return res.json({ verified: true, user: stripPrivateUser(user) });
  }
  return res.status(404).json({ error: 'Account not found.' });
});

app.post('/api/auth/forgot-password', rateLimit('forgot_pw', 10, 60_000), (req: Request, res: Response) => {
  const { email } = req.body || {};
  if (!email) return res.status(422).json({ error: 'Please enter your email address.' });
  const db = getDb();
  const found = db.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
  let previewToken: string | undefined;
  if (found && !found.roles.includes('admin')) {
    const token = crypto.randomBytes(12).toString('hex');
    db.passwordResetTokens[token] = { userId: found.id, expiresAt: Date.now() + 30 * 60_000 };
    saveDb(db);
    if (!process.env.SMTP_URL) previewToken = token;
  }
  return res.json({
    ok: true,
    message: 'If an account matches that email, a password reset link has been sent.',
    devResetTokenPreview: previewToken,
  });
});

app.post('/api/auth/reset-password', rateLimit('reset_pw', 10, 60_000), (req: Request, res: Response) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword || String(newPassword).length < 8) {
    return res.status(422).json({ error: 'Provide a valid reset token and a password of at least 8 characters.' });
  }
  const db = getDb();
  const entry = db.passwordResetTokens[String(token).trim()];
  if (!entry || entry.expiresAt < Date.now()) {
    return res.status(422).json({ error: 'Reset token is invalid or has expired.' });
  }
  const user = db.users.find((u) => u.id === entry.userId);
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  user.passwordHash = hashPassword(String(newPassword));
  delete db.passwordResetTokens[String(token).trim()];
  saveDb(db);
  return res.json({ ok: true, message: 'Password updated successfully. You may now log in.' });
});

app.post('/api/auth/roles', requireAuth, (req: AuthedRequest, res: Response) => {
  const { roles, organisation, documentType, documentFileName } = req.body || {};
  const allowedRoles: UserRole[] = ['seeker', 'owner', 'breeder', 'shelter', 'provider'];
  const selected = Array.isArray(roles) ? roles.filter((r: string) => allowedRoles.includes(r as UserRole)) : [];
  if (selected.length === 0) {
    return res.status(422).json({ error: 'Select at least one role for your account.' });
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'Account not found.' });

  const preserveAdmin = user.roles.includes('admin') ? (['admin'] as UserRole[]) : [];
  user.roles = Array.from(new Set([...preserveAdmin, ...selected])) as UserRole[];

  if (organisation && organisation.name) {
    const orgType: 'breeder' | 'shelter' | 'provider' =
      organisation.type === 'shelter' ? 'shelter' : organisation.type === 'provider' ? 'provider' : 'breeder';
    const orgSlug = user.organisation?.slug || makeSlug(String(organisation.name));
    user.organisation = {
      type: orgType,
      slug: orgSlug,
      name: String(organisation.name).trim(),
      tagline: String(organisation.tagline || '').trim(),
      bio: String(organisation.bio || '').trim(),
      city: String(organisation.city || user.city).trim(),
      suburb: String(organisation.suburb || user.suburb || 'Central').trim(),
      registrationNumber: organisation.registrationNumber ? String(organisation.registrationNumber).trim() : undefined,
      breedsKept: Array.isArray(organisation.breedsKept) ? organisation.breedsKept : [],
      serviceCategories: Array.isArray(organisation.serviceCategories) ? organisation.serviceCategories : [],
      adoptionInstructions: organisation.adoptionInstructions ? String(organisation.adoptionInstructions).trim() : undefined,
      whatsappNumber: organisation.whatsappNumber ? String(organisation.whatsappNumber).trim() : `${user.countryCode}${user.phone}`,
      phoneNumber: organisation.phoneNumber ? String(organisation.phoneNumber).trim() : `${user.countryCode}${user.phone}`,
      coverImage: orgType === 'shelter' ? IMAGES.rescueDog : orgType === 'provider' ? IMAGES.vetCare : IMAGES.ridgeback,
      galleryImages: [orgType === 'shelter' ? IMAGES.rescueDog : orgType === 'provider' ? IMAGES.vetCare : IMAGES.ridgeback],
      verified: user.organisation?.verified || false,
      verificationLevel: user.organisation?.verificationLevel || 'none',
    };

    if (orgType === 'provider') {
      const primaryCat = (organisation.serviceCategories?.[0] || 'vets') as ServiceProviderSummary['category'];
      const existingSvc = db.services.find((s) => s.userId === user.id);
      if (!existingSvc) {
        db.services.push({
          id: `srv_${Date.now()}`,
          userId: user.id,
          slug: orgSlug,
          name: user.organisation.name,
          tagline: user.organisation.tagline || 'Registered Zimbabwean pet service provider.',
          bio: user.organisation.bio || 'Contact us via PetNest for availability and care bookings.',
          category: primaryCat,
          categories: (organisation.serviceCategories?.length ? organisation.serviceCategories : [primaryCat]),
          city: user.organisation.city,
          suburb: user.organisation.suburb,
          verified: false,
          foundingMember: false,
          openNow: true,
          operatingHours: { 'Mon – Fri': '08:00 – 17:00', Saturday: '08:30 – 13:00' },
          priceGuides: [{ service: 'Standard Service Consultation', guide: 'Enquire for quote' }],
          coverImage: IMAGES.vetCare,
          galleryImages: [IMAGES.vetCare],
          phoneNumber: user.organisation.phoneNumber,
          whatsappNumber: user.organisation.whatsappNumber,
          planTier: 'free',
        });
      }
    }
  }

  if (documentType && documentFileName) {
    const verType = selected.includes('shelter')
      ? 'shelter'
      : selected.includes('breeder')
        ? 'breeder'
        : selected.includes('provider')
          ? 'provider'
          : 'adopter_id';
    user.verificationStatus = 'pending';
    db.verifications.unshift({
      id: `ver_${Date.now()}`,
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      type: verType,
      status: 'pending',
      documentType: String(documentType),
      documentFileName: String(documentFileName),
      documentReferenceId: `PRIV-DOC-${crypto.randomInt(10000, 99999)}`,
      submittedAt: new Date().toISOString(),
    });
  }

  saveDb(db);
  return res.json({ user: stripPrivateUser(user) });
});

// ============================================================================
// PUBLIC MARKETPLACE ROUTES
// ============================================================================

app.get('/api/home', (_req: Request, res: Response) => {
  const db = getDb();
  const liveListings = db.listings.filter((l) => l.status === 'live');
  const recentPets = [...liveListings]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);
  const featuredBreeders = buildBreeders(db).filter((b) => b.verified).slice(0, 3);
  const urgentShelters = buildShelters(db).slice(0, 3);
  const urgentPets = liveListings.filter((l) => l.urgentAdoption).slice(0, 3);
  const speciesCounts = db.speciesCatalogues.map((sp) => ({
    id: sp.id,
    name: sp.name,
    slug: sp.slug,
    count: liveListings.filter((l) => l.species.toLowerCase() === sp.name.toLowerCase()).length,
  }));

  return res.json({
    heroImage: IMAGES.hero,
    speciesCounts,
    recentPets,
    featuredBreeders,
    urgentShelters,
    urgentPets,
    serviceCategories: db.serviceCategories,
    foundingSlotsRemaining: Math.max(0, db.settings.foundingMemberSlotsTotal - db.settings.foundingMemberSlotsClaimed),
  });
});

app.get('/api/catalogues', (_req: Request, res: Response) => {
  const db = getDb();
  return res.json({
    species: db.speciesCatalogues,
    serviceCategories: db.serviceCategories,
    cities: db.cities,
    settings: {
      listingExpiryDays: db.settings.listingExpiryDays,
      requireHealthInfoBeforeSubmit: db.settings.requireHealthInfoBeforeSubmit,
      foundingMemberSlotsTotal: db.settings.foundingMemberSlotsTotal,
      foundingMemberSlotsClaimed: db.settings.foundingMemberSlotsClaimed,
    },
  });
});

app.get('/api/listings', (req: Request, res: Response) => {
  const db = getDb();
  const {
    q = '',
    species = '',
    breed = '',
    city = '',
    suburb = '',
    radiusKm = '',
    purpose = '',
    ageBand = '',
    sex = '',
    minPrice = '',
    maxPrice = '',
    verifiedOnly = '',
    vaccinatedOnly = '',
    sort = 'newest',
    page = '1',
    pageSize = '20',
  } = req.query as Record<string, string>;

  let results = db.listings.filter((l) => l.status === 'live');

  if (q.trim()) {
    const term = q.trim().toLowerCase();
    results = results.filter(
      (l) =>
        l.name.toLowerCase().includes(term) ||
        l.breed.toLowerCase().includes(term) ||
        l.species.toLowerCase().includes(term) ||
        l.city.toLowerCase().includes(term) ||
        l.suburb.toLowerCase().includes(term) ||
        l.summary.toLowerCase().includes(term)
    );
  }
  if (species) results = results.filter((l) => l.species.toLowerCase() === species.toLowerCase());
  if (breed) results = results.filter((l) => l.breed.toLowerCase().includes(breed.toLowerCase()));
  if (city) results = results.filter((l) => l.city.toLowerCase() === city.toLowerCase());
  if (suburb) results = results.filter((l) => l.suburb.toLowerCase().includes(suburb.toLowerCase()));
  if (radiusKm && !Number.isNaN(Number(radiusKm))) {
    const maxDist = Number(radiusKm);
    results = results.filter((l) => (l.distanceKm ?? 15) <= maxDist);
  }
  if (purpose) results = results.filter((l) => l.purpose === purpose);
  if (ageBand) results = results.filter((l) => l.ageBand === ageBand);
  if (sex) results = results.filter((l) => l.sex === sex);
  if (verifiedOnly === 'true') results = results.filter((l) => l.ownerVerified);
  if (vaccinatedOnly === 'true') results = results.filter((l) => l.health.vaccinated && l.health.records.length > 0);

  if (minPrice && !Number.isNaN(Number(minPrice))) {
    const min = Number(minPrice);
    results = results.filter((l) => (l.priceUsd ?? l.adoptionFeeUsd ?? 0) >= min);
  }
  if (maxPrice && !Number.isNaN(Number(maxPrice))) {
    const max = Number(maxPrice);
    results = results.filter((l) => (l.priceUsd ?? l.adoptionFeeUsd ?? 0) <= max);
  }

  results.sort((a, b) => {
    if (a.featured !== b.featured && sort === 'newest') return a.featured ? -1 : 1;
    if (sort === 'price_asc') {
      return (a.priceUsd ?? a.adoptionFeeUsd ?? 0) - (b.priceUsd ?? b.adoptionFeeUsd ?? 0);
    }
    if (sort === 'nearest') {
      return (a.distanceKm ?? 25) - (b.distanceKm ?? 25);
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const pSize = Math.min(20, Math.max(1, Number(pageSize) || 20));
  const currentPage = Math.max(1, Number(page) || 1);
  const total = results.length;
  const totalPages = Math.max(1, Math.ceil(total / pSize));
  const start = (currentPage - 1) * pSize;
  const items = results.slice(start, start + pSize);

  return res.json({ items, total, page: currentPage, pageSize: pSize, totalPages });
});

app.get('/api/listings/:slug', (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const listing = db.listings.find((l) => l.slug === req.params.slug || l.id === req.params.slug);
  if (!listing) {
    return res.status(404).json({ error: 'Animal listing not found.', code: 'NOT_FOUND' });
  }
  const canViewNonLive =
    listing.status === 'live' || req.userId === listing.ownerId || Boolean(req.user?.roles.includes('admin'));
  if (!canViewNonLive) {
    return res.status(404).json({ error: 'This listing is currently unavailable.', code: 'NOT_FOUND' });
  }

  listing.viewsCount += 1;
  saveDb(db);

  const owner = db.users.find((u) => u.id === listing.ownerId);
  const similar = db.listings
    .filter((l) => l.status === 'live' && l.id !== listing.id && (l.species === listing.species || l.city === listing.city))
    .slice(0, 3);

  return res.json({
    listing,
    ownerSummary: owner
      ? {
          id: owner.id,
          name: owner.organisation?.name || owner.fullName,
          type: listing.ownerType,
          slug: owner.organisation?.slug,
          city: owner.organisation?.city || owner.city,
          suburb: owner.organisation?.suburb || owner.suburb || 'Suburb verified',
          verified: listing.ownerVerified,
          verificationLabel: listing.ownerVerificationLabel,
          foundingMember: owner.foundingMember,
          memberSince: owner.createdAt,
          registrationNumber: owner.organisation?.registrationNumber,
        }
      : null,
    similar,
  });
});

app.get('/api/breeders', (req: Request, res: Response) => {
  const db = getDb();
  const { q = '', city = '', breed = '', verifiedOnly = '' } = req.query as Record<string, string>;
  let items = buildBreeders(db);
  if (q.trim()) {
    const term = q.trim().toLowerCase();
    items = items.filter(
      (b) =>
        b.name.toLowerCase().includes(term) ||
        b.breedsKept.some((br) => br.toLowerCase().includes(term)) ||
        b.suburb.toLowerCase().includes(term)
    );
  }
  if (city) items = items.filter((b) => b.city.toLowerCase() === city.toLowerCase());
  if (breed) items = items.filter((b) => b.breedsKept.some((br) => br.toLowerCase().includes(breed.toLowerCase())));
  if (verifiedOnly === 'true') items = items.filter((b) => b.verified);
  return res.json({ items, total: items.length });
});

app.get('/api/breeders/:slug', (req: Request, res: Response) => {
  const db = getDb();
  const breeder = buildBreeders(db).find((b) => b.slug === req.params.slug);
  if (!breeder) return res.status(404).json({ error: 'Breeder profile not found.' });
  const listings = db.listings.filter((l) => l.ownerId === breeder.userId && l.status === 'live');
  return res.json({ breeder, listings });
});

app.get('/api/shelters', (req: Request, res: Response) => {
  const db = getDb();
  const { q = '', city = '', urgentOnly = '' } = req.query as Record<string, string>;
  let items = buildShelters(db);
  if (q.trim()) {
    const term = q.trim().toLowerCase();
    items = items.filter(
      (s) => s.name.toLowerCase().includes(term) || s.suburb.toLowerCase().includes(term) || s.bio.toLowerCase().includes(term)
    );
  }
  if (city) items = items.filter((s) => s.city.toLowerCase() === city.toLowerCase());
  if (urgentOnly === 'true') items = items.filter((s) => s.urgentCount > 0);
  return res.json({ items, total: items.length });
});

app.get('/api/shelters/:slug', (req: Request, res: Response) => {
  const db = getDb();
  const shelter = buildShelters(db).find((s) => s.slug === req.params.slug);
  if (!shelter) return res.status(404).json({ error: 'Shelter profile not found.' });
  const listings = db.listings.filter((l) => l.ownerId === shelter.userId && l.status === 'live');
  return res.json({ shelter, listings });
});

app.get('/api/services', (req: Request, res: Response) => {
  const db = getDb();
  const { q = '', category = '', city = '', openNow = '' } = req.query as Record<string, string>;
  let items = [...db.services];
  if (category) items = items.filter((s) => s.category === category || s.categories.includes(category as any));
  if (city) items = items.filter((s) => s.city.toLowerCase() === city.toLowerCase());
  if (openNow === 'true') items = items.filter((s) => s.openNow);
  if (q.trim()) {
    const term = q.trim().toLowerCase();
    items = items.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.tagline.toLowerCase().includes(term) ||
        s.suburb.toLowerCase().includes(term)
    );
  }
  return res.json({ items, categories: db.serviceCategories, total: items.length });
});

app.get('/api/services/:category/:slug', (req: Request, res: Response) => {
  const db = getDb();
  const provider = db.services.find(
    (s) => s.slug === req.params.slug && (s.category === req.params.category || s.categories.includes(req.params.category as any))
  );
  if (!provider) return res.status(404).json({ error: 'Service provider not found.' });
  return res.json({ provider });
});

app.get('/api/plans', (_req: Request, res: Response) => {
  const db = getDb();
  return res.json({
    plans: db.plans,
    foundingOffer: {
      totalSlots: db.settings.foundingMemberSlotsTotal,
      claimedSlots: db.settings.foundingMemberSlotsClaimed,
      remainingSlots: Math.max(0, db.settings.foundingMemberSlotsTotal - db.settings.foundingMemberSlotsClaimed),
      benefit: 'First 100 eligible breeders and pet service providers receive 3 months of Pro free and a permanent Founding Member badge.',
    },
  });
});

app.get('/api/cms/:slug', (req: Request, res: Response) => {
  const db = getDb();
  const page = db.cmsPages.find((p) => p.slug === req.params.slug);
  if (!page) return res.status(404).json({ error: 'Document not found.' });
  return res.json({ page });
});

app.post('/api/contact', rateLimit('contact', 10, 60_000), (req: Request, res: Response) => {
  const { name, email, phone, topic, message } = req.body || {};
  if (!name || !email || !message || String(message).trim().length < 10) {
    return res.status(422).json({ error: 'Please complete your name, email, and a detailed message (at least 10 characters).' });
  }
  const db = getDb();
  const entry = {
    id: `cnt_${Date.now()}`,
    name: String(name).trim(),
    email: String(email).trim(),
    phone: phone ? String(phone).trim() : undefined,
    topic: String(topic || 'General Enquiry').trim(),
    message: String(message).trim(),
    createdAt: new Date().toISOString(),
  };
  db.contactSubmissions.unshift(entry);
  saveDb(db);
  return res.status(201).json({ ok: true, id: entry.id, message: 'Thank you. Your message has been received by the PetNest Zimbabwe team.' });
});

app.post('/api/reports', rateLimit('reports', 15, 60_000), (req: AuthedRequest, res: Response) => {
  const { targetType, targetId, targetLabel, category, details } = req.body || {};
  if (!targetType || !category || !details || String(details).trim().length < 10) {
    return res.status(422).json({ error: 'Please select a report category and provide clear details (minimum 10 characters).' });
  }
  const db = getDb();
  const priority =
    category === 'animal_welfare' || category === 'underage_pet'
      ? 'urgent'
      : category === 'scam_deposit' || category === 'overdue_return'
        ? 'high'
        : 'medium';
  const report = {
    id: `rep_${Date.now()}`,
    reporterId: req.userId,
    reporterName: req.user?.fullName || 'Community Reporter',
    targetType,
    targetId: String(targetId || 'general'),
    targetLabel: String(targetLabel || 'Reported Item'),
    category,
    priority: priority as 'low' | 'medium' | 'high' | 'urgent',
    status: 'open' as const,
    details: String(details).trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  saveDb(db);
  return res.status(201).json({ ok: true, report });
});

// ============================================================================
// USER DASHBOARD, LISTINGS, INBOX, APPLICATIONS & TEMPORARY CARE
// ============================================================================

app.get('/api/dashboard/overview', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const uid = req.userId!;
  const myListings = db.listings.filter((l) => l.ownerId === uid);
  const myThreads = db.threads.filter((t) => t.participantIds.includes(uid));
  const unreadMessages = myThreads.reduce((acc, t) => acc + t.unreadCount, 0);
  const myApps = db.applications.filter((a) => a.applicantId === uid || a.listerId === uid);
  const myNotifs = db.notifications.filter((n) => n.userId === uid);
  const myFavs = db.favourites[uid] || [];
  const plan = db.plans.find((p) => p.code === req.user!.planCode) || db.plans[0];

  const tasks: { title: string; link: string; actionLabel: string }[] = [];
  if (!req.user!.phoneVerified) {
    tasks.push({ title: 'Verify your Zimbabwe mobile number via SMS OTP', link: '/verify-phone', actionLabel: 'Verify phone' });
  }
  if (!req.user!.emailVerified) {
    tasks.push({ title: 'Confirm your email address for enquiry alerts', link: '/verify-email', actionLabel: 'Verify email' });
  }
  if (req.user!.verificationStatus === 'unverified') {
    tasks.push({ title: 'Complete identity or organisation verification to earn a trust badge', link: '/dashboard/verification', actionLabel: 'Verify account' });
  }
  if (unreadMessages > 0) {
    tasks.push({ title: `You have ${unreadMessages} unread message${unreadMessages > 1 ? 's' : ''} awaiting reply`, link: '/dashboard/inbox', actionLabel: 'Open inbox' });
  }

  return res.json({
    kpis: {
      liveListings: myListings.filter((l) => l.status === 'live').length,
      pendingListings: myListings.filter((l) => l.status === 'pending_review').length,
      unreadMessages,
      activeApplications: myApps.filter((a) => a.status !== 'declined').length,
      savedFavourites: myFavs.length,
      totalViews: myListings.reduce((sum, l) => sum + l.viewsCount, 0),
    },
    tasks,
    listingStatusBreakdown: [
      { label: 'Live', count: myListings.filter((l) => l.status === 'live').length },
      { label: 'Pending Review', count: myListings.filter((l) => l.status === 'pending_review').length },
      { label: 'Drafts', count: myListings.filter((l) => l.status === 'draft').length },
      { label: 'Reserved / Completed', count: myListings.filter((l) => ['reserved', 'adopted', 'sold'].includes(l.status)).length },
    ],
    verificationStatus: req.user!.verificationStatus,
    plan,
    recentActivity: myNotifs.slice(0, 6),
    activitySeries: [
      { day: 'Mon', views: 22, enquiries: 2 },
      { day: 'Tue', views: 35, enquiries: 4 },
      { day: 'Wed', views: 28, enquiries: 3 },
      { day: 'Thu', views: 44, enquiries: 5 },
      { day: 'Fri', views: 51, enquiries: 6 },
      { day: 'Sat', views: 68, enquiries: 8 },
      { day: 'Sun', views: 47, enquiries: 4 },
    ],
  });
});

app.patch('/api/dashboard/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const { fullName, city, suburb, phone, countryCode } = req.body || {};
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (fullName && String(fullName).trim().length >= 2) user.fullName = String(fullName).trim();
  if (city) user.city = String(city).trim();
  if (suburb !== undefined) user.suburb = String(suburb).trim();
  if (phone) user.phone = String(phone).replace(/[^\d]/g, '');
  if (countryCode) user.countryCode = String(countryCode).trim();
  saveDb(db);
  return res.json({ user: stripPrivateUser(user) });
});

app.patch('/api/dashboard/organisation', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const body = req.body || {};
  const orgType: 'breeder' | 'shelter' | 'provider' =
    body.type === 'shelter' ? 'shelter' : body.type === 'provider' ? 'provider' : user.organisation?.type || 'breeder';
  user.organisation = {
    type: orgType,
    slug: user.organisation?.slug || makeSlug(String(body.name || user.fullName)),
    name: String(body.name || user.organisation?.name || user.fullName).trim(),
    tagline: String(body.tagline || '').trim(),
    bio: String(body.bio || '').trim(),
    city: String(body.city || user.city).trim(),
    suburb: String(body.suburb || user.suburb || 'Central').trim(),
    registrationNumber: body.registrationNumber ? String(body.registrationNumber).trim() : undefined,
    breedsKept: Array.isArray(body.breedsKept) ? body.breedsKept : user.organisation?.breedsKept || [],
    serviceCategories: Array.isArray(body.serviceCategories) ? body.serviceCategories : user.organisation?.serviceCategories || [],
    adoptionInstructions: body.adoptionInstructions ? String(body.adoptionInstructions).trim() : user.organisation?.adoptionInstructions,
    urgentNeeds: body.urgentNeeds ? String(body.urgentNeeds).trim() : user.organisation?.urgentNeeds,
    whatsappNumber: body.whatsappNumber ? String(body.whatsappNumber).trim() : user.organisation?.whatsappNumber,
    phoneNumber: body.phoneNumber ? String(body.phoneNumber).trim() : user.organisation?.phoneNumber,
    coverImage: user.organisation?.coverImage || IMAGES.ridgeback,
    galleryImages: user.organisation?.galleryImages || [IMAGES.ridgeback],
    verified: user.organisation?.verified || false,
    verificationLevel: user.organisation?.verificationLevel || 'none',
    foundingMember: user.foundingMember,
    openNow: body.openNow !== undefined ? Boolean(body.openNow) : true,
  };
  saveDb(db);
  return res.json({ user: stripPrivateUser(user) });
});

app.patch('/api/dashboard/settings', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { notificationPrefs } = req.body || {};
  if (notificationPrefs) {
    user.notificationPrefs = {
      emailMessages: Boolean(notificationPrefs.emailMessages),
      smsAlerts: Boolean(notificationPrefs.smsAlerts),
      savedSearchAlerts: Boolean(notificationPrefs.savedSearchAlerts),
      tempCareReminders: Boolean(notificationPrefs.tempCareReminders),
    };
  }
  saveDb(db);
  return res.json({ user: stripPrivateUser(user) });
});

app.get('/api/dashboard/verifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const items = db.verifications.filter((v) => v.userId === req.userId);
  return res.json({ items, status: req.user!.verificationStatus });
});

app.post('/api/dashboard/verifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const { type, documentType, documentFileName, notes } = req.body || {};
  if (!type || !documentType || !documentFileName) {
    return res.status(422).json({ error: 'Select a verification type and attach a supporting document.' });
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const submission = {
    id: `ver_${Date.now()}`,
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    type,
    status: 'pending' as const,
    documentType: String(documentType).trim(),
    documentFileName: String(documentFileName).trim(),
    documentReferenceId: `PRIV-DOC-${crypto.randomInt(10000, 99999)}`,
    notes: notes ? String(notes).trim() : undefined,
    submittedAt: new Date().toISOString(),
  };
  db.verifications.unshift(submission);
  user.verificationStatus = 'pending';
  saveDb(db);
  return res.status(201).json({ submission, user: stripPrivateUser(user) });
});

app.get('/api/dashboard/listings', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const items = db.listings
    .filter((l) => l.ownerId === req.userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return res.json({ items });
});

app.post('/api/listings', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const body = req.body || {};
  const isDraft = Boolean(body.saveAsDraft);
  const purpose: ListingPurpose = ['adoption', 'sale', 'rehoming', 'temporary_care'].includes(body.purpose)
    ? body.purpose
    : 'adoption';
  const species = String(body.species || 'Dog').trim();
  const ageWeeks = Number(body.ageWeeks || 0);
  const speciesRule = db.speciesCatalogues.find((s) => s.name.toLowerCase() === species.toLowerCase());
  const minAge = speciesRule?.minAgeWeeksForSaleAdoption ?? 8;

  const fieldErrors: Record<string, string> = {};
  if (!body.name || String(body.name).trim().length < 2) fieldErrors.name = 'Animal name is required.';
  if (!body.breed || String(body.breed).trim().length < 2) fieldErrors.breed = 'Breed is required.';
  if (!body.city || !body.suburb) fieldErrors.location = 'City and suburb are required (never enter exact street address).';

  if (!isDraft) {
    if ((purpose === 'sale' || purpose === 'adoption') && ageWeeks < minAge) {
      fieldErrors.ageWeeks = `${species}s must be at least ${minAge} weeks old before being listed for ${purpose}.`;
    }
    if (ageWeeks <= 0) {
      fieldErrors.ageWeeks = 'Please enter a valid age in weeks.';
    }
    if (db.settings.requireHealthInfoBeforeSubmit) {
      const h = body.health || {};
      if (typeof h.vaccinated !== 'boolean' || typeof h.dewormed !== 'boolean' || !h.knownConditions || String(h.knownConditions).trim().length < 3) {
        fieldErrors.health = 'Complete required health disclosures (vaccination, deworming, and known conditions) before submitting.';
      }
    }
    if (purpose === 'sale' && (body.priceUsd === undefined || body.priceUsd === null || Number(body.priceUsd) <= 0)) {
      fieldErrors.priceUsd = 'Enter a valid USD sale price.';
    }
    if (purpose === 'temporary_care') {
      const tc = body.tempCare || {};
      if (!tc.startDate || !tc.returnDate || !tc.careNeeds || !tc.emergencyContactName || !tc.emergencyContactPhone) {
        fieldErrors.tempCare = 'Temporary Care listings require start date, return date, care needs, and emergency contact details.';
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return res.status(422).json({
      error: Object.values(fieldErrors)[0] || 'Please review required listing fields.',
      code: 'VALIDATION_ERROR',
      fieldErrors,
    });
  }

  const sanitizedPhotos = (Array.isArray(body.photos) ? body.photos : [])
    .map((p: string) => sanitizePublicImageUrl(p))
    .filter(Boolean)
    .slice(0, 10) as string[];
  if (sanitizedPhotos.length === 0) {
    sanitizedPhotos.push(species.toLowerCase() === 'cat' ? IMAGES.gingerCat : species.toLowerCase() === 'rabbit' ? IMAGES.rabbit : IMAGES.rescueDog);
  }

  const sanitizedVideo = sanitizeExternalVideoUrl(body.videoUrl);
  if (body.videoUrl && !sanitizedVideo) {
    return res.status(422).json({
      error: 'Video link must be a valid YouTube or TikTok URL.',
      code: 'VALIDATION_ERROR',
      fieldErrors: { videoUrl: 'Only YouTube and TikTok links are supported.' },
    });
  }

  const autoLive = !isDraft && db.settings.trustedAutoPublishEnabled && user.trustedAutoPublish;
  const status: ListingStatus = isDraft ? 'draft' : autoLive ? 'live' : 'pending_review';
  const now = new Date().toISOString();

  const ownerType: 'individual' | 'breeder' | 'shelter' = user.roles.includes('shelter')
    ? 'shelter'
    : user.roles.includes('breeder')
      ? 'breeder'
      : 'individual';

  const listing: PetListing = {
    id: `pet_${Date.now()}`,
    slug: makeSlug(`${body.name}-${body.breed}-${body.suburb}`),
    ownerId: user.id,
    ownerName: user.organisation?.name || user.fullName,
    ownerType,
    ownerSlug: user.organisation?.slug,
    ownerVerified: user.verificationStatus === 'verified',
    ownerVerificationLabel:
      ownerType === 'breeder'
        ? user.verificationStatus === 'verified'
          ? 'Verified Breeder'
          : 'Breeder (Unverified)'
        : ownerType === 'shelter'
          ? user.verificationStatus === 'verified'
            ? 'Verified Shelter'
            : 'Shelter (Pending)'
          : user.idVerified
            ? 'ID Verified Owner'
            : 'Phone Verified Member',
    ownerFoundingMember: user.foundingMember,
    purpose,
    status,
    name: String(body.name).trim(),
    species,
    breed: String(body.breed).trim(),
    ageWeeks,
    ageBand: calcAgeBand(ageWeeks),
    sex: ['male', 'female', 'unknown'].includes(body.sex) ? body.sex : 'unknown',
    colour: String(body.colour || 'Natural').trim(),
    size: ['small', 'medium', 'large', 'giant'].includes(body.size) ? body.size : 'medium',
    city: String(body.city).trim(),
    suburb: String(body.suburb).trim(),
    distanceKm: 8,
    priceUsd: purpose === 'sale' ? Number(body.priceUsd) : null,
    adoptionFeeUsd: purpose === 'adoption' || purpose === 'rehoming' ? Number(body.adoptionFeeUsd || 0) : null,
    urgentAdoption: Boolean(body.urgentAdoption),
    featured: false,
    summary: String(body.summary || `${body.name} — ${body.breed} in ${body.suburb}, ${body.city}`).trim(),
    description: String(body.description || '').trim(),
    temperamentTags: Array.isArray(body.temperamentTags) ? body.temperamentTags.slice(0, 8) : [],
    compatibility: {
      goodWithChildren: Boolean(body.compatibility?.goodWithChildren),
      goodWithDogs: Boolean(body.compatibility?.goodWithDogs),
      goodWithCats: Boolean(body.compatibility?.goodWithCats),
      apartmentSuitable: Boolean(body.compatibility?.apartmentSuitable),
      requiresFencedYard: Boolean(body.compatibility?.requiresFencedYard),
    },
    health: {
      vaccinated: Boolean(body.health?.vaccinated),
      dewormed: Boolean(body.health?.dewormed),
      sterilised: Boolean(body.health?.sterilised),
      microchipped: Boolean(body.health?.microchipped),
      microchipNumber: body.health?.microchipNumber ? String(body.health.microchipNumber).trim() : undefined,
      knownConditions: String(body.health?.knownConditions || 'None disclosed').trim(),
      vetCheckedDate: body.health?.vetCheckedDate || undefined,
      records: Array.isArray(body.health?.records) ? body.health.records : [],
    },
    tempCare:
      purpose === 'temporary_care'
        ? {
            startDate: String(body.tempCare?.startDate || ''),
            returnDate: String(body.tempCare?.returnDate || ''),
            careNeeds: String(body.tempCare?.careNeeds || ''),
            foodCostResponsibility: body.tempCare?.foodCostResponsibility || 'owner',
            vetCostResponsibility: body.tempCare?.vetCostResponsibility || 'owner',
            emergencyContactName: String(body.tempCare?.emergencyContactName || ''),
            emergencyContactPhone: String(body.tempCare?.emergencyContactPhone || ''),
            requireIdVerifiedCaregiver: body.tempCare?.requireIdVerifiedCaregiver !== false,
            agreementStatus: 'not_started',
          }
        : undefined,
    photos: sanitizedPhotos,
    videoUrl: sanitizedVideo,
    statusTimeline: [
      {
        status: isDraft ? 'Saved Draft' : autoLive ? 'Live' : 'Pending Review',
        date: now,
        note: autoLive ? 'Published via trusted-account auto-publishing' : isDraft ? 'Saved as draft' : 'Submitted to PetNest moderation queue',
      },
    ],
    viewsCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  db.listings.unshift(listing);
  saveDb(db);
  return res.status(201).json({ listing });
});

app.patch('/api/listings/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const listing = db.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.ownerId !== req.userId && !req.user!.roles.includes('admin')) {
    return res.status(403).json({ error: 'You do not have permission to edit this listing.' });
  }
  const body = req.body || {};
  if (body.name) listing.name = String(body.name).trim();
  if (body.breed) listing.breed = String(body.breed).trim();
  if (body.ageWeeks !== undefined) {
    listing.ageWeeks = Number(body.ageWeeks);
    listing.ageBand = calcAgeBand(listing.ageWeeks);
  }
  if (body.city) listing.city = String(body.city).trim();
  if (body.suburb) listing.suburb = String(body.suburb).trim();
  if (body.summary) listing.summary = String(body.summary).trim();
  if (body.description !== undefined) listing.description = String(body.description).trim();
  if (body.priceUsd !== undefined) listing.priceUsd = body.priceUsd === null ? null : Number(body.priceUsd);
  if (body.adoptionFeeUsd !== undefined) listing.adoptionFeeUsd = body.adoptionFeeUsd === null ? null : Number(body.adoptionFeeUsd);
  if (body.health) listing.health = { ...listing.health, ...body.health };
  if (body.compatibility) listing.compatibility = { ...listing.compatibility, ...body.compatibility };
  if (body.temperamentTags) listing.temperamentTags = body.temperamentTags;
  if (body.status && ['draft', 'pending_review', 'reserved', 'adopted', 'sold'].includes(body.status)) {
    listing.status = body.status;
    listing.statusTimeline.push({ status: body.status, date: new Date().toISOString() });
  }
  listing.updatedAt = new Date().toISOString();
  saveDb(db);
  return res.json({ listing });
});

app.delete('/api/listings/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const idx = db.listings.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Listing not found.' });
  if (db.listings[idx].ownerId !== req.userId && !req.user!.roles.includes('admin')) {
    return res.status(403).json({ error: 'You cannot delete another member’s listing.' });
  }
  db.listings.splice(idx, 1);
  saveDb(db);
  return res.json({ ok: true });
});

app.post('/api/listings/:id/boost', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const listing = db.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.ownerId !== req.userId) return res.status(403).json({ error: 'Forbidden.' });
  if (listing.status !== 'live') {
    return res.status(422).json({ error: 'Only moderation-approved live listings can be boosted.' });
  }
  const boostEnd = new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString();
  listing.featured = true;
  listing.boostedUntil = boostEnd;
  const receipt = {
    id: `pay_${Date.now()}`,
    receiptNumber: `PN-2026-${crypto.randomInt(10000, 99999)}`,
    userId: req.userId!,
    userName: req.user!.fullName,
    planCode: 'listing_boost',
    description: `7-Day Listing Boost — ${listing.name} (${listing.breed})`,
    amountUsd: 3,
    method: String(req.body?.method || 'EcoCash USD'),
    status: 'paid' as const,
    createdAt: new Date().toISOString(),
  };
  db.payments.unshift(receipt);
  saveDb(db);
  return res.json({ listing, receipt });
});

// Temporary Care MVP workflow
app.post('/api/temp-care/:listingId/agreement', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const listing = db.listings.find((l) => l.id === req.params.listingId && l.purpose === 'temporary_care');
  if (!listing || !listing.tempCare) return res.status(404).json({ error: 'Temporary Care listing not found.' });

  if (listing.tempCare.requireIdVerifiedCaregiver && !req.user!.idVerified && listing.ownerId !== req.userId) {
    return res.status(403).json({
      error: 'This Temporary Care placement requires an ID-verified caregiver. Complete verification first.',
      code: 'ID_VERIFICATION_REQUIRED',
    });
  }

  const { action, signedDocumentRef } = req.body || {};
  if (action === 'generate') {
    listing.tempCare.agreementStatus = 'generated';
    if (listing.ownerId !== req.userId) {
      listing.tempCare.caregiverUserId = req.userId;
      listing.tempCare.caregiverName = req.user!.fullName;
    }
  } else if (action === 'upload_signed') {
    if (!signedDocumentRef) return res.status(422).json({ error: 'Attach a signed care agreement file name.' });
    listing.tempCare.agreementStatus = 'active';
    listing.tempCare.signedDocumentRef = String(signedDocumentRef).trim();
    listing.tempCare.halfwayReminderSent = true;
  } else if (action === 'trigger_reminders') {
    listing.tempCare.halfwayReminderSent = true;
    listing.tempCare.twoDayReminderSent = true;
    db.notifications.unshift({
      id: `not_${Date.now()}`,
      userId: listing.ownerId,
      title: `Temporary Care reminders scheduled for ${listing.name}`,
      body: `Halfway check-in and 2-day return reminder queued ahead of ${listing.tempCare.returnDate}.`,
      link: `/pets/${listing.slug}`,
      category: 'temp_care',
      read: false,
      createdAt: new Date().toISOString(),
    });
  } else if (action === 'confirm_return') {
    listing.tempCare.agreementStatus = 'returned';
    listing.tempCare.returnConfirmedAt = new Date().toISOString();
    listing.statusTimeline.push({ status: 'Temporary Care Returned', date: new Date().toISOString() });
  } else if (action === 'flag_overdue') {
    listing.tempCare.agreementStatus = 'overdue';
    db.reports.unshift({
      id: `rep_${Date.now()}`,
      reporterId: req.userId,
      reporterName: req.user!.fullName,
      targetType: 'temp_care_overdue',
      targetId: listing.id,
      targetLabel: `Overdue Temporary Care Return — ${listing.name}`,
      category: 'overdue_return',
      priority: 'urgent',
      status: 'open',
      details: `Return date (${listing.tempCare.returnDate}) passed without confirmed handover. Moderator intervention requested.`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  listing.updatedAt = new Date().toISOString();
  saveDb(db);
  return res.json({ listing });
});

// ============================================================================
// HOLIDAY PET CARE (HOME BOARDING & HOLIDAY SITTING)
// ============================================================================

function computeHolidayStayQuote(
  host: Pick<HolidayHost, 'dailyRateUsd' | 'weeklyRateUsd' | 'monthlyRateUsd'>,
  durationDays: number
): { pricingTierApplied: 'daily' | 'weekly' | 'monthly'; totalUsd: number } {
  const days = Math.max(1, Math.min(180, Math.round(durationDays)));
  if (days >= 28) {
    return {
      pricingTierApplied: 'monthly',
      totalUsd: Math.max(1, Math.round((host.monthlyRateUsd / 30) * days)),
    };
  }
  if (days >= 7) {
    return {
      pricingTierApplied: 'weekly',
      totalUsd: Math.max(1, Math.round((host.weeklyRateUsd / 7) * days)),
    };
  }
  return {
    pricingTierApplied: 'daily',
    totalUsd: Math.max(1, Math.round(host.dailyRateUsd * days)),
  };
}

app.get('/api/holiday-care/hosts', (req: Request, res: Response) => {
  const db = getDb();
  const {
    q = '',
    city = '',
    species = '',
    careMode = '',
    maxDailyRate = '',
    verifiedOnly = '',
    durationDays = '',
  } = req.query as Record<string, string>;

  let items = db.holidayHosts.filter((h) => h.availableNow);

  if (q.trim()) {
    const term = q.trim().toLowerCase();
    items = items.filter(
      (h) =>
        h.hostName.toLowerCase().includes(term) ||
        h.headline.toLowerCase().includes(term) ||
        h.suburb.toLowerCase().includes(term) ||
        h.city.toLowerCase().includes(term) ||
        h.bio.toLowerCase().includes(term)
    );
  }
  if (city) items = items.filter((h) => h.city.toLowerCase() === city.toLowerCase());
  if (species) {
    items = items.filter((h) => h.acceptedSpecies.some((sp) => sp.toLowerCase() === species.toLowerCase()));
  }
  if (careMode === 'host_home' || careMode === 'owner_home') {
    items = items.filter((h) => h.careModes.includes(careMode));
  }
  if (verifiedOnly === 'true') items = items.filter((h) => h.verified);
  if (maxDailyRate && !Number.isNaN(Number(maxDailyRate))) {
    items = items.filter((h) => h.dailyRateUsd <= Number(maxDailyRate));
  }
  if (durationDays && !Number.isNaN(Number(durationDays))) {
    const d = Number(durationDays);
    items = items.filter((h) => d >= h.minDays && d <= h.maxDays);
  }

  items.sort((a, b) => Number(b.verified) - Number(a.verified) || b.rating - a.rating || b.completedStays - a.completedStays);
  return res.json({ items, total: items.length });
});

app.get('/api/holiday-care/hosts/:slug', (req: Request, res: Response) => {
  const db = getDb();
  const host = db.holidayHosts.find((h) => h.slug === req.params.slug || h.id === req.params.slug);
  if (!host) return res.status(404).json({ error: 'Holiday pet sitter profile not found.', code: 'NOT_FOUND' });

  const reviews = db.holidayBookings
    .filter((b) => b.hostId === host.id && b.ownerReview)
    .map((b) => ({
      id: b.id,
      ownerName: b.ownerName,
      petName: b.petName,
      durationDays: b.durationDays,
      rating: b.ownerReview!.rating,
      comment: b.ownerReview!.comment,
      createdAt: b.ownerReview!.createdAt,
    }));

  return res.json({ host, reviews });
});

app.get('/api/holiday-care/my-host', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const host = db.holidayHosts.find((h) => h.userId === req.userId) || null;
  return res.json({ host });
});

app.post('/api/holiday-care/hosts', requireAuth, rateLimit('holiday_host_save', 20, 60_000), (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const body = req.body || {};
  const hostName = String(body.hostName || user.fullName).trim();
  const headline = String(body.headline || '').trim();
  const bio = String(body.bio || '').trim();
  const city = String(body.city || user.city).trim();
  const suburb = String(body.suburb || user.suburb || 'Central').trim();

  if (hostName.length < 2 || headline.length < 8 || bio.length < 20 || !city || !suburb) {
    return res.status(422).json({
      error: 'Please enter a host name, headline, detailed bio (min 20 characters), city, and suburb.',
      code: 'VALIDATION_ERROR',
    });
  }

  const dailyRateUsd = Math.max(3, Math.min(150, Number(body.dailyRateUsd || 12)));
  const weeklyRateUsd = Math.max(15, Math.min(900, Number(body.weeklyRateUsd || Math.round(dailyRateUsd * 6))));
  const monthlyRateUsd = Math.max(50, Math.min(3000, Number(body.monthlyRateUsd || Math.round(dailyRateUsd * 22))));

  const allowedSpecies = ['Dog', 'Cat', 'Rabbit', 'Bird', 'Small Pet'];
  const acceptedSpecies = Array.isArray(body.acceptedSpecies)
    ? body.acceptedSpecies.filter((s: string) => allowedSpecies.includes(s))
    : ['Dog', 'Cat'];
  if (acceptedSpecies.length === 0) acceptedSpecies.push('Dog');

  const allowedSizes: PetSize[] = ['small', 'medium', 'large', 'giant'];
  const acceptedSizes: PetSize[] = Array.isArray(body.acceptedSizes)
    ? body.acceptedSizes.filter((s: string): s is PetSize => allowedSizes.includes(s as PetSize))
    : ['small', 'medium', 'large'];
  if (acceptedSizes.length === 0) acceptedSizes.push('medium');

  const careModes: HolidayCareMode[] = Array.isArray(body.careModes)
    ? body.careModes.filter((m: string): m is HolidayCareMode => m === 'host_home' || m === 'owner_home')
    : ['host_home'];
  if (careModes.length === 0) careModes.push('host_home');

  const foodPolicy: HolidayHost['foodPolicy'] =
    body.foodPolicy === 'host_can_supply_extra' || body.foodPolicy === 'both'
      ? body.foodPolicy
      : 'owner_provides_food';

  const minDays = Math.max(1, Math.min(30, Number(body.minDays || 1)));
  const maxDays = Math.max(minDays, Math.min(180, Number(body.maxDays || 60)));
  const maxPetsAtOnce = Math.max(1, Math.min(6, Number(body.maxPetsAtOnce || 2)));
  const yearsExperience = Math.max(0, Math.min(50, Number(body.yearsExperience || 2)));

  const existing = db.holidayHosts.find((h) => h.userId === user.id);
  const defaultImg = acceptedSpecies.includes('Cat') && !acceptedSpecies.includes('Dog') ? IMAGES.gingerCat : IMAGES.golden;

  if (existing) {
    existing.hostName = hostName;
    existing.headline = headline;
    existing.bio = bio;
    existing.city = city;
    existing.suburb = suburb;
    existing.acceptedSpecies = acceptedSpecies;
    existing.acceptedSizes = acceptedSizes;
    existing.careModes = careModes;
    existing.dailyRateUsd = dailyRateUsd;
    existing.weeklyRateUsd = weeklyRateUsd;
    existing.monthlyRateUsd = monthlyRateUsd;
    existing.foodPolicy = foodPolicy;
    existing.homeFeatures = {
      fencedYard: Boolean(body.fencedYard),
      indoorSleeping: Boolean(body.indoorSleeping),
      noOtherPets: Boolean(body.noOtherPets),
      worksFromHome: Boolean(body.worksFromHome),
      ownPetsSummary: String(body.ownPetsSummary || 'No resident pets').trim().slice(0, 140),
      maxPetsAtOnce,
    };
    existing.minDays = minDays;
    existing.maxDays = maxDays;
    existing.availableNow = body.availableNow !== undefined ? Boolean(body.availableNow) : true;
    existing.yearsExperience = yearsExperience;
    existing.verified = user.verificationStatus === 'verified' || user.idVerified;
    saveDb(db);
    return res.json({ host: existing });
  }

  const newHost: HolidayHost = {
    id: `hhost_${Date.now()}`,
    userId: user.id,
    slug: makeSlug(`${hostName}-${suburb}`),
    hostName,
    headline,
    bio,
    city,
    suburb,
    verified: user.verificationStatus === 'verified' || user.idVerified,
    foundingMember: user.foundingMember,
    responseTimeLabel: 'Usually replies within 2 hrs',
    acceptedSpecies,
    acceptedSizes,
    careModes,
    dailyRateUsd,
    weeklyRateUsd,
    monthlyRateUsd,
    foodPolicy,
    homeFeatures: {
      fencedYard: Boolean(body.fencedYard),
      indoorSleeping: Boolean(body.indoorSleeping),
      noOtherPets: Boolean(body.noOtherPets),
      worksFromHome: Boolean(body.worksFromHome),
      ownPetsSummary: String(body.ownPetsSummary || 'No resident pets').trim().slice(0, 140),
      maxPetsAtOnce,
    },
    minDays,
    maxDays,
    availableNow: body.availableNow !== undefined ? Boolean(body.availableNow) : true,
    yearsExperience,
    completedStays: 0,
    rating: 5.0,
    coverImage: defaultImg,
    galleryImages: [defaultImg, IMAGES.hero],
    whatsappNumber: `${user.countryCode}${user.phone}`,
    phoneNumber: `${user.countryCode}${user.phone}`,
    createdAt: new Date().toISOString(),
  };

  db.holidayHosts.unshift(newHost);
  saveDb(db);
  return res.status(201).json({ host: newHost });
});

app.get('/api/holiday-care/bookings', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const uid = req.userId!;
  const sortDesc = (a: HolidayBooking, b: HolidayBooking) =>
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();

  const asOwner = db.holidayBookings.filter((b) => b.ownerId === uid).sort(sortDesc);
  const asHost = db.holidayBookings.filter((b) => b.hostUserId === uid).sort(sortDesc);
  return res.json({ asOwner, asHost });
});

app.post('/api/holiday-care/bookings', requireAuth, rateLimit('holiday_booking_create', 20, 60_000), (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const body = req.body || {};
  const host = db.holidayHosts.find((h) => h.id === body.hostId && h.availableNow);
  if (!host) return res.status(404).json({ error: 'Selected holiday pet sitter is unavailable.', code: 'NOT_FOUND' });
  if (host.userId === req.userId) {
    return res.status(422).json({ error: 'You cannot book your own Holiday Care profile.', code: 'VALIDATION_ERROR' });
  }

  const checkInDate = String(body.checkInDate || '').trim();
  const checkOutDate = String(body.checkOutDate || '').trim();
  const startMs = Date.parse(checkInDate);
  const endMs = Date.parse(checkOutDate);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return res.status(422).json({ error: 'Pick-up date must be after drop-off date.', code: 'VALIDATION_ERROR' });
  }
  const durationDays = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));
  if (durationDays < host.minDays || durationDays > host.maxDays) {
    return res.status(422).json({
      error: `This sitter accepts stays between ${host.minDays} and ${host.maxDays} days.`,
      code: 'VALIDATION_ERROR',
    });
  }

  const petName = String(body.petName || '').trim();
  const petSpecies = String(body.petSpecies || 'Dog').trim();
  const petBreed = String(body.petBreed || '').trim();
  const foodDetails = String(body.foodDetails || '').trim();
  const emergencyContactName = String(body.emergencyContactName || '').trim();
  const emergencyContactPhone = String(body.emergencyContactPhone || '').trim();

  if (!petName || !petBreed || !foodDetails || !emergencyContactName || !emergencyContactPhone) {
    return res.status(422).json({
      error: 'Please fill in your pet’s name, breed, food supply details, and a local emergency contact.',
      code: 'VALIDATION_ERROR',
    });
  }

  const careMode: HolidayCareMode =
    body.careMode === 'owner_home' && host.careModes.includes('owner_home') ? 'owner_home' : 'host_home';

  const foodArrangement: HolidayFoodArrangement =
    body.foodArrangement === 'owner_buys_budget' || body.foodArrangement === 'host_supplies_billed'
      ? body.foodArrangement
      : 'owner_supplies_all';

  const allowedSizes: PetSize[] = ['small', 'medium', 'large', 'giant'];
  const petSize: PetSize = allowedSizes.includes(body.petSize) ? body.petSize : 'medium';

  // Authoritative server-side price calculation from host record
  const quote = computeHolidayStayQuote(host, durationDays);
  const now = new Date().toISOString();

  const booking: HolidayBooking = {
    id: `hbk_${Date.now()}`,
    bookingRef: `PN-HOL-${crypto.randomInt(1000, 9999)}`,
    hostId: host.id,
    hostSlug: host.slug,
    hostUserId: host.userId,
    hostName: host.hostName,
    hostCity: host.city,
    hostSuburb: host.suburb,
    hostPhoto: host.coverImage,
    hostPhone: host.phoneNumber,
    ownerId: req.userId!,
    ownerName: req.user!.fullName,
    ownerPhone: `${req.user!.countryCode}${req.user!.phone}`,
    careMode,
    petName: petName.slice(0, 60),
    petSpecies: petSpecies.slice(0, 40),
    petBreed: petBreed.slice(0, 60),
    petAgeLabel: String(body.petAgeLabel || 'Adult').trim().slice(0, 40),
    petSize,
    vaccinatedConfirmed: Boolean(body.vaccinatedConfirmed),
    checkInDate,
    checkOutDate,
    durationDays,
    pricingTierApplied: quote.pricingTierApplied,
    agreedTotalUsd: quote.totalUsd,
    foodArrangement,
    foodDetails: foodDetails.slice(0, 400),
    feedingSchedule: String(body.feedingSchedule || 'Morning and evening meals as labelled').trim().slice(0, 300),
    careInstructions: String(body.careInstructions || '').trim().slice(0, 600),
    vetClinicName: String(body.vetClinicName || 'Owner’s regular vet clinic').trim().slice(0, 120),
    emergencyContactName: emergencyContactName.slice(0, 80),
    emergencyContactPhone: emergencyContactPhone.slice(0, 30),
    paymentStatus: 'unpaid',
    status: 'pending_host',
    dailyUpdates: [],
    createdAt: now,
    updatedAt: now,
  };

  db.holidayBookings.unshift(booking);
  db.notifications.unshift({
    id: `not_${Date.now()}_h`,
    userId: host.userId,
    title: `New Holiday Care request for ${booking.petName} (${durationDays} days)`,
    body: `${req.user!.fullName} requested ${checkInDate} to ${checkOutDate} · Total $${quote.totalUsd} USD (pet food arranged by family).`,
    link: '/dashboard/holiday-care',
    category: 'temp_care',
    read: false,
    createdAt: now,
  });
  saveDb(db);
  return res.status(201).json({ booking });
});

app.patch('/api/holiday-care/bookings/:id/status', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const booking = db.holidayBookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Holiday Care booking not found.' });

  const isOwner = booking.ownerId === req.userId;
  const isHost = booking.hostUserId === req.userId;
  if (!isOwner && !isHost && !req.user!.roles.includes('admin')) {
    return res.status(403).json({ error: 'You do not have permission to update this booking.' });
  }

  const { action, rating, reviewComment } = req.body || {};
  const now = new Date().toISOString();

  if (action === 'accept') {
    if (!isHost) return res.status(403).json({ error: 'Only the sitter can accept a booking request.' });
    if (booking.status !== 'pending_host') return res.status(422).json({ error: 'Booking is no longer pending.' });
    booking.status = 'accepted';
    db.notifications.unshift({
      id: `not_${Date.now()}`,
      userId: booking.ownerId,
      title: `${booking.hostName} accepted ${booking.petName}’s holiday stay!`,
      body: `Booking ${booking.bookingRef} confirmed for ${booking.checkInDate} to ${booking.checkOutDate}. Complete payment ahead of drop-off.`,
      link: '/dashboard/holiday-care',
      category: 'temp_care',
      read: false,
      createdAt: now,
    });
  } else if (action === 'decline') {
    if (!isHost) return res.status(403).json({ error: 'Only the sitter can decline a booking request.' });
    if (booking.status !== 'pending_host') return res.status(422).json({ error: 'Booking cannot be declined now.' });
    booking.status = 'declined';
  } else if (action === 'cancel') {
    if (!isOwner) return res.status(403).json({ error: 'Only the pet owner can cancel this booking.' });
    if (!['pending_host', 'accepted'].includes(booking.status)) {
      return res.status(422).json({ error: 'Active or completed stays cannot be cancelled directly.' });
    }
    booking.status = 'cancelled';
    if (booking.paymentStatus === 'paid') booking.paymentStatus = 'refunded';
  } else if (action === 'check_in') {
    if (booking.status !== 'accepted') {
      return res.status(422).json({ error: 'Booking must be accepted by the sitter before check-in.' });
    }
    booking.status = 'active_stay';
    booking.checkInConfirmedAt = now;
  } else if (action === 'confirm_return') {
    if (!isOwner) return res.status(403).json({ error: 'Only the pet’s family can confirm safe return pickup.' });
    if (booking.status !== 'active_stay') {
      return res.status(422).json({ error: 'Safe return can only be confirmed for an active stay.' });
    }
    booking.status = 'returned';
    booking.returnedConfirmedAt = now;
    if (rating && Number(rating) >= 1 && Number(rating) <= 5) {
      booking.ownerReview = {
        rating: Math.round(Number(rating)),
        comment: String(reviewComment || 'Wonderful holiday care—our pet came home happy!').trim().slice(0, 500),
        createdAt: now,
      };
    }
    const host = db.holidayHosts.find((h) => h.id === booking.hostId);
    if (host) {
      host.completedStays += 1;
      const ratedBookings = db.holidayBookings.filter((b) => b.hostId === host.id && b.ownerReview);
      if (ratedBookings.length > 0) {
        const avg = ratedBookings.reduce((sum, b) => sum + b.ownerReview!.rating, 0) / ratedBookings.length;
        host.rating = Math.round(avg * 10) / 10;
      }
    }
    db.notifications.unshift({
      id: `not_${Date.now()}`,
      userId: booking.hostUserId,
      title: `${booking.petName} safely returned home`,
      body: `${booking.ownerName} confirmed safe collection for stay ${booking.bookingRef}.`,
      link: '/dashboard/holiday-care',
      category: 'temp_care',
      read: false,
      createdAt: now,
    });
  } else {
    return res.status(422).json({ error: 'Unknown booking action.' });
  }

  booking.updatedAt = now;
  saveDb(db);
  return res.json({ booking });
});

app.post('/api/holiday-care/bookings/:id/pay', requireAuth, rateLimit('holiday_pay', 15, 60_000), (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const booking = db.holidayBookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Holiday Care booking not found.' });
  if (booking.ownerId !== req.userId) {
    return res.status(403).json({ error: 'Only the pet owner can pay for this holiday stay.' });
  }
  if (booking.paymentStatus === 'paid') {
    return res.status(422).json({ error: 'This holiday care stay has already been paid.' });
  }
  if (['declined', 'cancelled'].includes(booking.status)) {
    return res.status(422).json({ error: 'Cannot pay for a declined or cancelled booking.' });
  }

  const method = String(req.body?.method || 'EcoCash USD').trim().slice(0, 40);
  const now = new Date().toISOString();
  const receipt = {
    id: `pay_${Date.now()}`,
    receiptNumber: `PN-2026-${crypto.randomInt(10000, 99999)}`,
    userId: req.userId!,
    userName: req.user!.fullName,
    planCode: 'holiday_pet_care',
    description: `Holiday Pet Care (${booking.durationDays} days) — ${booking.petName} with ${booking.hostName} [${booking.bookingRef}]`,
    amountUsd: booking.agreedTotalUsd,
    method,
    status: 'paid' as const,
    createdAt: now,
  };

  booking.paymentStatus = 'paid';
  booking.paymentMethod = method;
  booking.receiptNumber = receipt.receiptNumber;
  booking.updatedAt = now;
  db.payments.unshift(receipt);
  db.notifications.unshift({
    id: `not_${Date.now()}_pay`,
    userId: booking.hostUserId,
    title: `Payment received for ${booking.petName} (${booking.bookingRef})`,
    body: `${booking.ownerName} paid $${booking.agreedTotalUsd} USD via ${method} for ${booking.durationDays} days of holiday care.`,
    link: '/dashboard/holiday-care',
    category: 'temp_care',
    read: false,
    createdAt: now,
  });
  saveDb(db);
  return res.json({ booking, receipt });
});

app.post('/api/holiday-care/bookings/:id/updates', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const booking = db.holidayBookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Holiday Care booking not found.' });
  if (booking.ownerId !== req.userId && booking.hostUserId !== req.userId) {
    return res.status(403).json({ error: 'Forbidden.' });
  }
  const note = String(req.body?.note || '').trim();
  if (note.length < 4) {
    return res.status(422).json({ error: 'Enter a short care update note (at least 4 characters).' });
  }
  const allowedMoods = ['happy', 'settled', 'playful', 'resting'] as const;
  const mood = allowedMoods.includes(req.body?.mood) ? req.body.mood : 'happy';
  const now = new Date().toISOString();

  booking.dailyUpdates.unshift({
    id: `hdu_${Date.now()}`,
    authorId: req.userId!,
    authorName: req.user!.fullName,
    date: now,
    mood,
    ateWell: Boolean(req.body?.ateWell ?? true),
    walked: Boolean(req.body?.walked ?? true),
    note: note.slice(0, 500),
  });
  booking.updatedAt = now;

  const targetUser = req.userId === booking.hostUserId ? booking.ownerId : booking.hostUserId;
  db.notifications.unshift({
    id: `not_${Date.now()}_upd`,
    userId: targetUser,
    title: `Daily holiday care update for ${booking.petName}`,
    body: note.slice(0, 140),
    link: '/dashboard/holiday-care',
    category: 'temp_care',
    read: false,
    createdAt: now,
  });
  saveDb(db);
  return res.status(201).json({ booking });
});

// Messaging & Inbox
app.get('/api/inbox', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const threads = db.threads
    .filter((t) => t.participantIds.includes(req.userId!))
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  return res.json({ threads });
});

app.post('/api/inbox', requireAuth, (req: AuthedRequest, res: Response) => {
  const { listingId, recipientId, body } = req.body || {};
  if (!body || String(body).trim().length < 2) {
    return res.status(422).json({ error: 'Enter a message to start a conversation.' });
  }
  const db = getDb();
  const listing = listingId ? db.listings.find((l) => l.id === listingId) : undefined;
  const targetUserId = listing?.ownerId || recipientId;
  if (!targetUserId) return res.status(422).json({ error: 'Recipient not found.' });
  if (targetUserId === req.userId) return res.status(422).json({ error: 'You cannot message yourself.' });

  const recipient = db.users.find((u) => u.id === targetUserId);
  if (!recipient) return res.status(404).json({ error: 'Recipient account not found.' });

  let thread = db.threads.find(
    (t) =>
      t.listingId === listing?.id &&
      t.participantIds.includes(req.userId!) &&
      t.participantIds.includes(targetUserId)
  );
  const now = new Date().toISOString();
  const msg = {
    id: `msg_${Date.now()}`,
    threadId: thread?.id || `thr_${Date.now()}`,
    senderId: req.userId!,
    senderName: req.user!.fullName,
    body: String(body).trim(),
    createdAt: now,
  };

  if (!thread) {
    thread = {
      id: msg.threadId,
      listingId: listing?.id,
      listingSlug: listing?.slug,
      listingName: listing ? `${listing.name} — ${listing.breed}` : undefined,
      listingPhoto: listing?.photos[0],
      listingPurpose: listing?.purpose,
      participantIds: [req.userId!, targetUserId],
      otherPartyName: recipient.organisation?.name || recipient.fullName,
      otherPartyVerified: recipient.verificationStatus === 'verified',
      listerId: targetUserId,
      enquiryStage: 'new',
      privateNotes: '',
      contactRevealed: false,
      otherPartyPhone: `${recipient.countryCode}${recipient.phone}`,
      unreadCount: 0,
      lastMessagePreview: msg.body,
      lastMessageAt: now,
      messages: [msg],
    };
    db.threads.unshift(thread);
  } else {
    thread.messages.push(msg);
    thread.lastMessagePreview = msg.body;
    thread.lastMessageAt = now;
  }

  db.notifications.unshift({
    id: `not_${Date.now()}`,
    userId: targetUserId,
    title: `New enquiry from ${req.user!.fullName}`,
    body: msg.body.slice(0, 120),
    link: `/dashboard/inbox/${thread.id}`,
    category: 'message',
    read: false,
    createdAt: now,
  });
  saveDb(db);
  return res.status(201).json({ thread });
});

app.get('/api/inbox/:threadId', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const thread = db.threads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ error: 'Conversation not found.' });
  if (!thread.participantIds.includes(req.userId!)) {
    return res.status(403).json({ error: 'You do not have access to this conversation.' });
  }
  thread.unreadCount = 0;
  thread.messages.forEach((m) => {
    if (m.senderId !== req.userId && !m.readAt) m.readAt = new Date().toISOString();
  });
  saveDb(db);
  return res.json({ thread });
});

app.post('/api/inbox/:threadId/messages', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const thread = db.threads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ error: 'Conversation not found.' });
  if (!thread.participantIds.includes(req.userId!)) return res.status(403).json({ error: 'Forbidden.' });
  if (thread.blockedBy && thread.blockedBy.length > 0) {
    return res.status(403).json({ error: 'Messaging is disabled because this conversation is blocked.' });
  }
  const { body, photoUrl } = req.body || {};
  if (!body || String(body).trim().length < 1) {
    return res.status(422).json({ error: 'Message cannot be empty.' });
  }
  const now = new Date().toISOString();
  const safePhoto = sanitizePublicImageUrl(photoUrl);
  const msg = {
    id: `msg_${Date.now()}`,
    threadId: thread.id,
    senderId: req.userId!,
    senderName: req.user!.organisation?.name || req.user!.fullName,
    body: String(body).trim(),
    photoUrl: safePhoto,
    createdAt: now,
  };
  thread.messages.push(msg);
  thread.lastMessagePreview = msg.body;
  thread.lastMessageAt = now;
  if (thread.listerId === req.userId && thread.enquiryStage === 'new') {
    thread.enquiryStage = 'replied';
  }
  saveDb(db);
  return res.status(201).json({ thread, message: msg });
});

app.patch('/api/inbox/:threadId/status', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const thread = db.threads.find((t) => t.id === req.params.threadId);
  if (!thread || !thread.participantIds.includes(req.userId!)) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  const { enquiryStage, privateNotes, contactRevealed } = req.body || {};
  if (enquiryStage && ['new', 'replied', 'viewing_booked', 'reserved', 'closed'].includes(enquiryStage)) {
    thread.enquiryStage = enquiryStage;
  }
  if (privateNotes !== undefined && thread.listerId === req.userId) {
    thread.privateNotes = String(privateNotes);
  }
  if (contactRevealed !== undefined) {
    thread.contactRevealed = Boolean(contactRevealed);
  }
  saveDb(db);
  return res.json({ thread });
});

app.post('/api/inbox/:threadId/block', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const thread = db.threads.find((t) => t.id === req.params.threadId);
  if (!thread || !thread.participantIds.includes(req.userId!)) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  thread.blockedBy = Array.from(new Set([...(thread.blockedBy || []), req.userId!]));
  saveDb(db);
  return res.json({ thread });
});

// Adoption Applications
app.get('/api/applications', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const submitted = db.applications.filter((a) => a.applicantId === req.userId);
  const received = db.applications.filter((a) => a.listerId === req.userId);
  return res.json({ submitted, received });
});

app.post('/api/applications', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const b = req.body || {};
  const listing = db.listings.find((l) => l.id === b.listingId);
  if (!listing) return res.status(404).json({ error: 'Animal listing not found.' });
  if (!b.homeType || !b.fencingDetails || !b.hoursAloneDaily || !b.referenceName || !b.referencePhone) {
    return res.status(422).json({ error: 'Please complete all required adoption application questions.' });
  }
  const now = new Date().toISOString();
  const appRecord: AdoptionApplication = {
    id: `app_${Date.now()}`,
    listingId: listing.id,
    listingSlug: listing.slug,
    listingName: listing.name,
    listingPhoto: listing.photos[0],
    applicantId: req.userId!,
    applicantName: req.user!.fullName,
    applicantCity: `${req.user!.city}${req.user!.suburb ? ` (${req.user!.suburb})` : ''}`,
    applicantVerified: req.user!.idVerified,
    listerId: listing.ownerId,
    listerName: listing.ownerName,
    status: 'new',
    homeType: String(b.homeType),
    fencingDetails: String(b.fencingDetails),
    existingPets: String(b.existingPets || 'None'),
    childrenInHome: String(b.childrenInHome || 'None'),
    hoursAloneDaily: String(b.hoursAloneDaily),
    petExperience: String(b.petExperience || ''),
    referenceName: String(b.referenceName),
    referencePhone: String(b.referencePhone),
    additionalNotes: b.additionalNotes ? String(b.additionalNotes) : undefined,
    agreementReady: false,
    timeline: [{ status: 'new', date: now, note: 'Application submitted via PetNest' }],
    createdAt: now,
    updatedAt: now,
  };
  db.applications.unshift(appRecord);
  db.notifications.unshift({
    id: `not_${Date.now()}`,
    userId: listing.ownerId,
    title: `New adoption application for ${listing.name}`,
    body: `${req.user!.fullName} (${req.user!.city}) submitted an adoption application.`,
    link: '/dashboard/applications',
    category: 'application',
    read: false,
    createdAt: now,
  });
  saveDb(db);
  return res.status(201).json({ application: appRecord });
});

app.patch('/api/applications/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const appRecord = db.applications.find((a) => a.id === req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found.' });
  if (appRecord.listerId !== req.userId && !req.user!.roles.includes('admin')) {
    return res.status(403).json({ error: 'Only the shelter or lister can update application status.' });
  }
  const { status, note, agreementReady } = req.body || {};
  if (status && ['new', 'shortlisted', 'home_check', 'approved', 'declined'].includes(status)) {
    appRecord.status = status;
    appRecord.timeline.push({ status, date: new Date().toISOString(), note: note ? String(note) : undefined });
    if (status === 'approved') appRecord.agreementReady = true;
    db.notifications.unshift({
      id: `not_${Date.now()}`,
      userId: appRecord.applicantId,
      title: `Application update for ${appRecord.listingName}`,
      body: `Status changed to ${status.replace('_', ' ')}.${note ? ` Note: ${note}` : ''}`,
      link: '/dashboard/applications',
      category: 'application',
      read: false,
      createdAt: new Date().toISOString(),
    });
  }
  if (agreementReady !== undefined) appRecord.agreementReady = Boolean(agreementReady);
  appRecord.updatedAt = new Date().toISOString();
  saveDb(db);
  return res.json({ application: appRecord });
});

// Favourites, Saved Searches, Notifications, Billing
app.get('/api/favourites', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const ids = db.favourites[req.userId!] || [];
  const items = db.listings.filter((l) => ids.includes(l.id));
  return res.json({ ids, items });
});

app.post('/api/favourites/:listingId', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const current = new Set(db.favourites[req.userId!] || []);
  const id = req.params.listingId;
  if (current.has(id)) current.delete(id);
  else current.add(id);
  db.favourites[req.userId!] = Array.from(current);
  saveDb(db);
  return res.json({ ids: db.favourites[req.userId!], saved: current.has(id) });
});

app.get('/api/saved-searches', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.savedSearches.filter((s) => s.userId === req.userId) });
});

app.post('/api/saved-searches', requireAuth, (req: AuthedRequest, res: Response) => {
  const { label, queryString, alertFrequency = 'daily' } = req.body || {};
  if (!label) return res.status(422).json({ error: 'Provide a name for your saved search.' });
  const db = getDb();
  const entry = {
    id: `ss_${Date.now()}`,
    userId: req.userId!,
    label: String(label).trim(),
    queryString: String(queryString || ''),
    alertFrequency: ['instant', 'daily', 'weekly'].includes(alertFrequency) ? alertFrequency : 'daily',
    createdAt: new Date().toISOString(),
  };
  db.savedSearches.unshift(entry);
  saveDb(db);
  return res.status(201).json({ item: entry });
});

app.delete('/api/saved-searches/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  db.savedSearches = db.savedSearches.filter((s) => !(s.id === req.params.id && s.userId === req.userId));
  saveDb(db);
  return res.json({ ok: true });
});

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const items = db.notifications.filter((n) => n.userId === req.userId);
  return res.json({ items, unreadCount: items.filter((n) => !n.read).length });
});

app.patch('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  db.notifications.forEach((n) => {
    if (n.userId === req.userId) n.read = true;
  });
  saveDb(db);
  return res.json({ ok: true });
});

app.get('/api/subscriptions', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const currentPlan = db.plans.find((p) => p.code === req.user!.planCode) || db.plans[0];
  return res.json({
    currentPlan,
    plans: db.plans,
    foundingMember: req.user!.foundingMember,
    foundingSlotsRemaining: Math.max(0, db.settings.foundingMemberSlotsTotal - db.settings.foundingMemberSlotsClaimed),
  });
});

app.post('/api/subscriptions/select', requireAuth, (req: AuthedRequest, res: Response) => {
  const { planCode, promoCode, paymentMethod = 'EcoCash USD' } = req.body || {};
  const db = getDb();
  const plan = db.plans.find((p) => p.code === planCode);
  if (!plan) return res.status(404).json({ error: 'Plan not found.' });
  if (!plan.mvpAvailable) {
    return res.status(422).json({ error: `${plan.name} is rolling out post-MVP. Join the waitlist via Contact.` });
  }
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  let finalAmount = plan.priceUsd;
  let foundingApplied = false;
  if (
    promoCode &&
    String(promoCode).toUpperCase() === 'FOUNDING100' &&
    (plan.code === 'breeder_pro' || plan.code === 'provider_pro') &&
    db.settings.foundingMemberSlotsClaimed < db.settings.foundingMemberSlotsTotal
  ) {
    finalAmount = 0;
    foundingApplied = true;
    if (!user.foundingMember) {
      user.foundingMember = true;
      db.settings.foundingMemberSlotsClaimed += 1;
    }
  }

  user.planCode = plan.code;
  const receipt = {
    id: `pay_${Date.now()}`,
    receiptNumber: `PN-2026-${crypto.randomInt(10000, 99999)}`,
    userId: user.id,
    userName: user.fullName,
    planCode: plan.code,
    description: `${plan.name}${foundingApplied ? ' (Founding Member — 3 Months Free)' : ''}`,
    amountUsd: finalAmount,
    method: finalAmount === 0 ? 'Waived / Promo' : String(paymentMethod),
    status: 'paid' as const,
    createdAt: new Date().toISOString(),
  };
  db.payments.unshift(receipt);
  saveDb(db);
  return res.json({ user: stripPrivateUser(user), plan, receipt });
});

app.get('/api/payments', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const items = db.payments
    .filter((p) => p.userId === req.userId)
    .map((p) => stripPaymentSecrets(p));
  return res.json({ items });
});

// ============================================================================
// PAYNOW ZIMBABWE GATEWAY ROUTES (Official paynow Node.js SDK)
// ============================================================================

function stripPaymentSecrets(payment: PaymentRecord): PaymentRecord {
  const { pollUrl: _pollUrl, ...safe } = payment;
  return safe;
}

function formatPaynowMethodLabel(channel: PaynowChannel): string {
  switch (channel) {
    case 'ecocash':
      return 'Paynow · EcoCash Express';
    case 'onemoney':
      return 'Paynow · OneMoney Express';
    case 'innbucks':
      return 'Paynow · InnBucks';
    default:
      return 'Paynow Web (Visa / Mastercard / ZimSwitch / Mobile)';
  }
}

function fulfillPaymentRecord(db: ReturnType<typeof getDb>, payment: PaymentRecord): void {
  if (payment.fulfilled) return;
  const now = new Date().toISOString();

  if (payment.targetType === 'subscription' && payment.targetId) {
    const user = db.users.find((u) => u.id === payment.userId);
    const plan = db.plans.find((p) => p.code === payment.targetId);
    if (user && plan) {
      user.planCode = plan.code;
      if (
        payment.promoCode &&
        payment.promoCode.toUpperCase() === 'FOUNDING100' &&
        (plan.code === 'breeder_pro' || plan.code === 'provider_pro') &&
        db.settings.foundingMemberSlotsClaimed < db.settings.foundingMemberSlotsTotal &&
        !user.foundingMember
      ) {
        user.foundingMember = true;
        db.settings.foundingMemberSlotsClaimed += 1;
      }
      db.notifications.unshift({
        id: `not_${Date.now()}_sub`,
        userId: user.id,
        title: `${plan.name} activated via Paynow`,
        body: `Receipt ${payment.receiptNumber} confirmed ($${payment.amountUsd} USD). Your account benefits are now live.`,
        link: '/dashboard/receipts',
        category: 'system',
        read: false,
        createdAt: now,
      });
    }
  } else if (payment.targetType === 'holiday_booking' && payment.targetId) {
    const booking = db.holidayBookings.find((b) => b.id === payment.targetId);
    if (booking) {
      booking.paymentStatus = 'paid';
      booking.paymentMethod = payment.method;
      booking.receiptNumber = payment.receiptNumber;
      booking.updatedAt = now;
      db.notifications.unshift({
        id: `not_${Date.now()}_hol`,
        userId: booking.hostUserId,
        title: `Paynow payment confirmed for ${booking.petName} (${booking.bookingRef})`,
        body: `${booking.ownerName} paid $${booking.agreedTotalUsd} USD via ${payment.method} for ${booking.durationDays} days of holiday care.`,
        link: '/dashboard/holiday-care',
        category: 'temp_care',
        read: false,
        createdAt: now,
      });
    }
  } else if (payment.targetType === 'listing_boost' && payment.targetId) {
    const listing = db.listings.find((l) => l.id === payment.targetId);
    if (listing) {
      listing.featured = true;
      listing.boostedUntil = new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString();
      db.notifications.unshift({
        id: `not_${Date.now()}_boost`,
        userId: listing.ownerId,
        title: `7-Day Listing Boost active for ${listing.name}`,
        body: `Paynow receipt ${payment.receiptNumber} confirmed ($${payment.amountUsd} USD).`,
        link: '/dashboard/listings',
        category: 'listing',
        read: false,
        createdAt: now,
      });
    }
  }

  payment.fulfilled = true;
  payment.updatedAt = now;
}

app.get('/api/paynow/config', (req: Request, res: Response) => {
  const db = getDb();
  const cfg = getPaynowConfig(req);
  return res.json({
    configured: cfg.configured,
    mode: db.settings.paymentMode,
    provider: db.settings.paymentProvider,
    supportedChannels: ['ecocash', 'onemoney', 'innbucks', 'web'] as PaynowChannel[],
    resultEndpoint: '/api/paynow/result',
  });
});

app.post('/api/paynow/initiate', requireAuth, rateLimit('paynow_init', 20, 60_000), async (req: AuthedRequest, res: Response) => {
  const body = req.body || {};
  const targetType = body.targetType as 'subscription' | 'holiday_booking' | 'listing_boost';
  const targetId = String(body.targetId || '').trim();
  const allowedChannels: PaynowChannel[] = ['web', 'ecocash', 'onemoney', 'innbucks'];
  const channel: PaynowChannel = allowedChannels.includes(body.channel) ? body.channel : 'web';
  const promoCode = body.promoCode ? String(body.promoCode).trim() : undefined;
  const rawPhone = body.phone ? String(body.phone).trim() : '';

  if (!['subscription', 'holiday_booking', 'listing_boost'].includes(targetType) || !targetId) {
    return res.status(422).json({ error: 'Specify a valid payment target and ID.', code: 'VALIDATION_ERROR' });
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(404).json({ error: 'Account not found.' });

  // Compute authoritative USD amount strictly on the server
  let amountUsd = 0;
  let planCode = '';
  let itemLabel = '';
  let description = '';
  let foundingApplied = false;

  if (targetType === 'subscription') {
    const plan = db.plans.find((p) => p.code === targetId);
    if (!plan) return res.status(404).json({ error: 'Subscription plan not found.' });
    if (!plan.mvpAvailable) {
      return res.status(422).json({ error: `${plan.name} is rolling out post-MVP.` });
    }
    amountUsd = plan.priceUsd;
    planCode = plan.code;
    if (
      promoCode &&
      promoCode.toUpperCase() === 'FOUNDING100' &&
      (plan.code === 'breeder_pro' || plan.code === 'provider_pro') &&
      db.settings.foundingMemberSlotsClaimed < db.settings.foundingMemberSlotsTotal
    ) {
      amountUsd = 0;
      foundingApplied = true;
    }
    itemLabel = plan.name;
    description = `${plan.name}${foundingApplied ? ' (Founding Member — 3 Months Free)' : ''}`;
  } else if (targetType === 'holiday_booking') {
    const booking = db.holidayBookings.find((b) => b.id === targetId);
    if (!booking) return res.status(404).json({ error: 'Holiday Care booking not found.' });
    if (booking.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Only the pet owner can pay for this holiday stay.' });
    }
    if (booking.paymentStatus === 'paid') {
      return res.status(422).json({ error: 'This holiday care stay has already been paid.' });
    }
    if (['declined', 'cancelled'].includes(booking.status)) {
      return res.status(422).json({ error: 'Cannot pay for a declined or cancelled booking.' });
    }
    amountUsd = booking.agreedTotalUsd;
    planCode = 'holiday_pet_care';
    itemLabel = `Holiday Pet Care — ${booking.petName} (${booking.durationDays}d)`;
    description = `Holiday Pet Care (${booking.durationDays} days) — ${booking.petName} with ${booking.hostName} [${booking.bookingRef}]`;
  } else if (targetType === 'listing_boost') {
    const listing = db.listings.find((l) => l.id === targetId);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Only the listing owner can boost this pet listing.' });
    }
    if (listing.status !== 'live') {
      return res.status(422).json({ error: 'Only moderation-approved live listings can be boosted.' });
    }
    amountUsd = 3;
    planCode = 'listing_boost';
    itemLabel = `7-Day Listing Boost — ${listing.name}`;
    description = `7-Day Listing Boost — ${listing.name} (${listing.breed})`;
  }

  const now = new Date().toISOString();
  const receiptNumber = `PN-2026-${crypto.randomInt(10000, 99999)}`;
  const reference = `PETNEST-${Date.now()}-${crypto.randomInt(100, 999)}`;

  // Zero-dollar plan or Founding Member waiver completes immediately without Paynow
  if (amountUsd <= 0) {
    const waivedRecord: PaymentRecord = {
      id: `pay_${Date.now()}`,
      receiptNumber,
      userId: user.id,
      userName: user.fullName,
      planCode,
      description,
      amountUsd: 0,
      method: foundingApplied ? 'Waived · Founding Offer' : 'Free Tier',
      status: 'paid',
      gateway: 'waived',
      reference,
      targetType,
      targetId,
      promoCode,
      fulfilled: false,
      createdAt: now,
      updatedAt: now,
    };
    db.payments.unshift(waivedRecord);
    fulfillPaymentRecord(db, waivedRecord);
    saveDb(db);
    return res.json({
      payment: stripPaymentSecrets(waivedRecord),
      paidImmediately: true,
      sandboxSimulated: false,
      user: stripPrivateUser(user),
    });
  }

  // Validate mobile number early for Express Mobile channels
  let normalizedPhone: string | undefined;
  if (channel !== 'web') {
    const cleanPhone = normalizeZimbabwePhone(rawPhone);
    if (!cleanPhone) {
      return res.status(422).json({
        error: 'Enter a valid Zimbabwe mobile number (e.g. 0772 123 456 or +263 772 123 456) for Express Checkout.',
        code: 'VALIDATION_ERROR',
      });
    }
    normalizedPhone = cleanPhone;
  }

  const paynowCfg = getPaynowConfig(req);
  const methodLabel = formatPaynowMethodLabel(channel);

  if (paynowCfg.configured) {
    const outcome = await initiatePaynowCheckout({
      req,
      reference,
      itemLabel,
      amountUsd,
      customerEmail: user.email,
      channel,
      phone: normalizedPhone,
    });

    if (!outcome.success) {
      return res.status(502).json({
        error: outcome.error || 'Paynow could not initialize this payment.',
        code: 'PAYNOW_INIT_FAILED',
      });
    }

    const record: PaymentRecord = {
      id: `pay_${Date.now()}`,
      receiptNumber,
      userId: user.id,
      userName: user.fullName,
      planCode,
      description,
      amountUsd,
      method: methodLabel,
      status: 'pending',
      gateway: 'paynow',
      channel,
      reference,
      pollUrl: outcome.pollUrl,
      redirectUrl: outcome.redirectUrl,
      instructions: outcome.instructions,
      innbucksInfo: outcome.innbucksInfo,
      gatewayStatus: outcome.status || 'sent',
      targetType,
      targetId,
      promoCode,
      fulfilled: false,
      createdAt: now,
      updatedAt: now,
    };

    db.payments.unshift(record);
    saveDb(db);
    return res.status(201).json({
      payment: stripPaymentSecrets(record),
      paidImmediately: false,
      sandboxSimulated: false,
      redirectUrl: outcome.redirectUrl,
      instructions: outcome.instructions,
      innbucksInfo: outcome.innbucksInfo,
    });
  }

  // Paynow keys are not yet configured in environment secrets
  if (db.settings.paymentMode === 'live') {
    return res.status(503).json({
      error:
        'Live Paynow payments require PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY to be set in server environment secrets.',
      code: 'PAYNOW_NOT_CONFIGURED',
    });
  }

  // Sandbox preview fallback when merchant credentials are not yet supplied
  const sandboxInstructions =
    channel === 'ecocash'
      ? `Sandbox EcoCash USSD prompt simulated for ${normalizedPhone}. Once PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY are added in Secrets, Paynow will push a real EcoCash PIN prompt to this handset.`
      : channel === 'onemoney'
        ? `Sandbox OneMoney USSD prompt simulated for ${normalizedPhone}. Add PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY in Secrets to send live OneMoney prompts.`
        : channel === 'innbucks'
          ? `Sandbox InnBucks authorization simulated for ${normalizedPhone}. Add PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY in Secrets for live InnBucks deep links.`
          : 'Sandbox Paynow Web Checkout ready. Add PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY in Secrets to redirect customers to the live Paynow hosted portal.';

  const sandboxRecord: PaymentRecord = {
    id: `pay_${Date.now()}`,
    receiptNumber,
    userId: user.id,
    userName: user.fullName,
    planCode,
    description,
    amountUsd,
    method: `${methodLabel} (Sandbox)`,
    status: 'pending',
    gateway: 'sandbox_paynow',
    channel,
    reference,
    instructions: sandboxInstructions,
    gatewayStatus: 'awaiting_sandbox_confirmation',
    targetType,
    targetId,
    promoCode,
    fulfilled: false,
    createdAt: now,
    updatedAt: now,
  };

  db.payments.unshift(sandboxRecord);
  saveDb(db);
  return res.status(201).json({
    payment: stripPaymentSecrets(sandboxRecord),
    paidImmediately: false,
    sandboxSimulated: true,
    instructions: sandboxInstructions,
  });
});

app.get('/api/paynow/status/:id', requireAuth, rateLimit('paynow_poll', 60, 60_000), async (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const payment = db.payments.find((p) => p.id === req.params.id || p.reference === req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment record not found.' });
  if (payment.userId !== req.userId && !req.user!.roles.includes('admin')) {
    return res.status(403).json({ error: 'Forbidden.' });
  }

  if (payment.status === 'paid') {
    if (!payment.fulfilled) {
      fulfillPaymentRecord(db, payment);
      saveDb(db);
    }
    const updatedUser = db.users.find((u) => u.id === payment.userId);
    return res.json({
      payment: stripPaymentSecrets(payment),
      paid: true,
      gatewayStatus: payment.gatewayStatus || 'paid',
      user: updatedUser ? stripPrivateUser(updatedUser) : undefined,
    });
  }

  if (payment.gateway === 'paynow' && payment.pollUrl) {
    const poll = await pollPaynowTransaction(payment.pollUrl, req);
    if (!poll.success) {
      return res.json({
        payment: stripPaymentSecrets(payment),
        paid: false,
        gatewayStatus: payment.gatewayStatus || 'pending',
        message: poll.error,
      });
    }

    payment.gatewayStatus = poll.status;
    if (poll.paynowReference) payment.paynowReference = poll.paynowReference;
    payment.updatedAt = new Date().toISOString();

    if (poll.paid) {
      payment.status = 'paid';
      fulfillPaymentRecord(db, payment);
    } else if (isPaynowStatusFailed(poll.status)) {
      payment.status = poll.status.toLowerCase() === 'cancelled' ? 'cancelled' : 'failed';
    }
    saveDb(db);

    const updatedUser = db.users.find((u) => u.id === payment.userId);
    return res.json({
      payment: stripPaymentSecrets(payment),
      paid: payment.status === 'paid',
      gatewayStatus: payment.gatewayStatus,
      user: updatedUser ? stripPrivateUser(updatedUser) : undefined,
    });
  }

  return res.json({
    payment: stripPaymentSecrets(payment),
    paid: false,
    gatewayStatus: payment.gatewayStatus || payment.status,
  });
});

app.post('/api/paynow/sandbox-confirm/:id', requireAuth, rateLimit('paynow_sandbox', 20, 60_000), (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const cfg = getPaynowConfig(req);
  if (cfg.configured || db.settings.paymentMode !== 'sandbox') {
    return res.status(403).json({
      error: 'Sandbox confirmation is disabled when live Paynow credentials or live mode are active.',
    });
  }

  const payment = db.payments.find((p) => p.id === req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment record not found.' });
  if (payment.userId !== req.userId) return res.status(403).json({ error: 'Forbidden.' });
  if (payment.gateway !== 'sandbox_paynow') {
    return res.status(422).json({ error: 'Only pending sandbox Paynow transactions can be simulated.' });
  }

  payment.status = 'paid';
  payment.gatewayStatus = 'Paid (Sandbox)';
  payment.paynowReference = `PN-SBX-${crypto.randomInt(100000, 999999)}`;
  payment.updatedAt = new Date().toISOString();
  fulfillPaymentRecord(db, payment);
  saveDb(db);

  const updatedUser = db.users.find((u) => u.id === payment.userId);
  return res.json({
    payment: stripPaymentSecrets(payment),
    paid: true,
    user: updatedUser ? stripPrivateUser(updatedUser) : undefined,
  });
});

// Official Paynow server-to-server resultUrl webhook (application/x-www-form-urlencoded)
app.post(
  '/api/paynow/result',
  rateLimit('paynow_webhook', 120, 60_000),
  express.urlencoded({ extended: false }),
  (req: Request, res: Response) => {
    const cfg = getPaynowConfig(req);
    if (!cfg.configured) {
      return res.status(503).type('text/plain').send('Paynow not configured');
    }

    const payload = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (!verifyPaynowWebhookHash(payload, cfg.integrationKey)) {
      return res.status(403).type('text/plain').send('Invalid Paynow signature hash');
    }

    const reference = String(payload.reference || '').trim();
    const paynowReference = String(payload.paynowreference || '').trim();
    const statusText = String(payload.status || '').trim();
    const paidAmount = Number(payload.amount);

    const db = getDb();
    const payment = db.payments.find((p) => p.reference === reference);
    if (!payment) {
      return res.status(200).type('text/plain').send('OK');
    }

    payment.gatewayStatus = statusText || payment.gatewayStatus;
    if (paynowReference) payment.paynowReference = paynowReference;
    payment.updatedAt = new Date().toISOString();

    if (isPaynowStatusPaid(statusText)) {
      // Ensure Paynow settled amount matches expected authoritative amount (tolerance $0.01)
      if (!Number.isNaN(paidAmount) && Math.abs(paidAmount - payment.amountUsd) <= 0.01) {
        payment.status = 'paid';
        fulfillPaymentRecord(db, payment);
      }
    } else if (isPaynowStatusFailed(statusText)) {
      if (payment.status !== 'paid') {
        payment.status = statusText.toLowerCase() === 'cancelled' ? 'cancelled' : 'failed';
      }
    }

    saveDb(db);
    return res.status(200).type('text/plain').send('OK');
  }
);

// ============================================================================
// ADMIN & MODERATION ROUTES
// ============================================================================

app.get('/api/admin/overview', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  const activePaidUsers = db.users.filter((u) => ['breeder_pro', 'kennel_elite', 'provider_pro'].includes(u.planCode));
  const mrr = activePaidUsers.reduce((sum, u) => {
    const plan = db.plans.find((p) => p.code === u.planCode);
    return sum + (plan?.priceUsd || 0);
  }, 0);
  return res.json({
    kpis: {
      newUsers: db.users.length,
      liveListings: db.listings.filter((l) => l.status === 'live').length,
      pendingReviews: db.listings.filter((l) => l.status === 'pending_review').length + db.verifications.filter((v) => v.status === 'pending').length,
      openReports: db.reports.filter((r) => r.status === 'open' || r.status === 'investigating').length,
      activeSubscribers: activePaidUsers.length,
      mrrUsd: mrr,
      adoptionsAndSalesMonth: db.listings.filter((l) => l.status === 'adopted' || l.status === 'sold').length + 6,
      welfareSlaMetPercent: 96,
      welfareAvgHours: 1.8,
    },
    trends: [
      { month: 'Jun', users: 18, listings: 12, mrr: 60 },
      { month: 'Jul', users: 34, listings: 21, mrr: 110 },
      { month: 'Aug', users: 52, listings: 35, mrr: 165 },
      { month: 'Sep', users: 74, listings: 48, mrr: 210 },
      { month: 'Oct', users: 98, listings: 62, mrr: 280 },
      { month: 'Nov', users: 126, listings: 79, mrr: Math.max(mrr, 320) },
    ],
    recentActivity: db.auditLogs.slice(0, 8),
  });
});

app.get('/api/admin/moderation', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  const queue = db.listings.filter((l) => l.status === 'pending_review' || l.status === 'changes_requested');
  return res.json({ queue, allListings: db.listings });
});

app.post('/api/admin/listings/:id/review', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const listing = db.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  const { decision, reason } = req.body || {};
  const prevStatus = listing.status;
  if (decision === 'approve') listing.status = 'live';
  else if (decision === 'reject') listing.status = 'rejected';
  else if (decision === 'request_changes') listing.status = 'changes_requested';
  else return res.status(422).json({ error: 'Invalid review decision.' });

  listing.moderationNotes = reason ? String(reason).trim() : undefined;
  listing.statusTimeline.push({ status: listing.status, date: new Date().toISOString(), note: listing.moderationNotes });
  listing.updatedAt = new Date().toISOString();

  db.notifications.unshift({
    id: `not_${Date.now()}`,
    userId: listing.ownerId,
    title: `Listing "${listing.name}" — ${listing.status.replace('_', ' ')}`,
    body: listing.moderationNotes || 'Your listing review has been updated by PetNest moderation.',
    link: '/dashboard/listings',
    category: 'listing',
    read: false,
    createdAt: new Date().toISOString(),
  });
  appendAudit(
    db,
    { id: req.userId!, name: req.user!.fullName },
    `LISTING_${String(decision).toUpperCase()}`,
    'listing',
    listing.id,
    `status: ${prevStatus}`,
    `status: ${listing.status}${listing.moderationNotes ? ` (${listing.moderationNotes})` : ''}`
  );
  saveDb(db);
  return res.json({ listing });
});

app.get('/api/admin/verifications', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.verifications });
});

app.post('/api/admin/verifications/:id/review', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const item = db.verifications.find((v) => v.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Verification submission not found.' });
  const { decision, reviewNotes } = req.body || {};
  const prev = item.status;
  if (decision !== 'verified' && decision !== 'rejected') {
    return res.status(422).json({ error: 'Decision must be verified or rejected.' });
  }
  item.status = decision;
  item.reviewNotes = reviewNotes ? String(reviewNotes).trim() : undefined;
  item.reviewedAt = new Date().toISOString();
  item.reviewedBy = req.user!.fullName;

  const user = db.users.find((u) => u.id === item.userId);
  if (user) {
    user.verificationStatus = decision;
    if (decision === 'verified') {
      user.idVerified = true;
      if (user.organisation) {
        user.organisation.verified = true;
        user.organisation.verificationLevel =
          user.organisation.type === 'breeder'
            ? 'verified_breeder'
            : user.organisation.type === 'shelter'
              ? 'verified_shelter'
              : 'verified_provider';
      }
      db.services.forEach((s) => {
        if (s.userId === user.id) s.verified = true;
      });
    }
  }
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'REVIEW_VERIFICATION', 'verification', item.id, `status: ${prev}`, `status: ${decision}`);
  saveDb(db);
  return res.json({ item });
});

app.get('/api/admin/users', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.users.map(stripPrivateUser) });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const before = `suspended=${target.suspended}, banned=${target.banned}, autoPublish=${target.trustedAutoPublish}`;
  const { suspended, banned, trustedAutoPublish, roles } = req.body || {};
  if (suspended !== undefined) target.suspended = Boolean(suspended);
  if (banned !== undefined) target.banned = Boolean(banned);
  if (trustedAutoPublish !== undefined) target.trustedAutoPublish = Boolean(trustedAutoPublish);
  if (Array.isArray(roles)) target.roles = roles;
  const after = `suspended=${target.suspended}, banned=${target.banned}, autoPublish=${target.trustedAutoPublish}`;
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'UPDATE_USER', 'user', target.id, before, after);
  saveDb(db);
  return res.json({ user: stripPrivateUser(target) });
});

app.get('/api/admin/reports', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.reports });
});

app.patch('/api/admin/reports/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const rep = db.reports.find((r) => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: 'Report not found.' });
  const prev = `${rep.status}/${rep.priority}`;
  const { status, priority, assignedTo, resolutionNotes } = req.body || {};
  if (status) rep.status = status;
  if (priority) rep.priority = priority;
  if (assignedTo !== undefined) rep.assignedTo = assignedTo;
  if (resolutionNotes !== undefined) rep.resolutionNotes = resolutionNotes;
  rep.updatedAt = new Date().toISOString();
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'UPDATE_REPORT', 'report', rep.id, prev, `${rep.status}/${rep.priority}`);
  saveDb(db);
  return res.json({ report: rep });
});

app.get('/api/admin/messages', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  const messages = db.threads.flatMap((t) =>
    t.messages.map((m) => ({
      ...m,
      listingName: t.listingName,
      otherPartyName: t.otherPartyName,
    }))
  );
  return res.json({ items: messages });
});

app.get('/api/admin/payments', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.payments.map((p) => stripPaymentSecrets(p)) });
});

app.get('/api/admin/plans', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.plans });
});

app.patch('/api/admin/plans/:code', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const plan = db.plans.find((p) => p.code === req.params.code);
  if (!plan) return res.status(404).json({ error: 'Plan not found.' });
  const prev = `$${plan.priceUsd} (mvp=${plan.mvpAvailable})`;
  const { priceUsd, billingLabel, mvpAvailable } = req.body || {};
  if (priceUsd !== undefined && !Number.isNaN(Number(priceUsd))) plan.priceUsd = Number(priceUsd);
  if (billingLabel) plan.billingLabel = String(billingLabel);
  if (mvpAvailable !== undefined) plan.mvpAvailable = Boolean(mvpAvailable);
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'UPDATE_PLAN', 'plan', plan.code, prev, `$${plan.priceUsd} (mvp=${plan.mvpAvailable})`);
  saveDb(db);
  return res.json({ plan });
});

app.get('/api/admin/promos', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.promos });
});

app.post('/api/admin/promos', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const { code, description, discountPercent = 100, monthsFree = 1, maxUses = 50 } = req.body || {};
  if (!code) return res.status(422).json({ error: 'Promo code is required.' });
  const promo = {
    id: `prm_${Date.now()}`,
    code: String(code).toUpperCase().trim(),
    description: String(description || 'Promotional campaign').trim(),
    discountPercent: Number(discountPercent),
    monthsFree: Number(monthsFree),
    maxUses: Number(maxUses),
    usedCount: 0,
    active: true,
  };
  db.promos.unshift(promo);
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'CREATE_PROMO', 'promo', promo.code, undefined, promo.description);
  saveDb(db);
  return res.status(201).json({ promo });
});

app.get('/api/admin/content', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.cmsPages });
});

app.patch('/api/admin/content/:slug', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const page = db.cmsPages.find((p) => p.slug === req.params.slug);
  if (!page) return res.status(404).json({ error: 'CMS page not found.' });
  const { title, subtitle, approvalStatus, sections } = req.body || {};
  if (title) page.title = String(title);
  if (subtitle) page.subtitle = String(subtitle);
  if (approvalStatus === 'approved' || approvalStatus === 'pending_petnest_legal_signoff') page.approvalStatus = approvalStatus;
  if (Array.isArray(sections)) page.sections = sections;
  page.lastUpdated = new Date().toISOString().slice(0, 10);
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'UPDATE_CMS', 'cms', page.slug, undefined, `approval=${page.approvalStatus}`);
  saveDb(db);
  return res.json({ page });
});

app.get('/api/admin/catalogues', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ species: db.speciesCatalogues, serviceCategories: db.serviceCategories });
});

app.put('/api/admin/catalogues/species/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const sp = db.speciesCatalogues.find((s) => s.id === req.params.id);
  if (!sp) return res.status(404).json({ error: 'Species not found.' });
  const { minAgeWeeksForSaleAdoption, breeds } = req.body || {};
  const prev = `minAge=${sp.minAgeWeeksForSaleAdoption}w, breeds=${sp.breeds.length}`;
  if (minAgeWeeksForSaleAdoption !== undefined) sp.minAgeWeeksForSaleAdoption = Math.max(1, Number(minAgeWeeksForSaleAdoption));
  if (Array.isArray(breeds)) sp.breeds = breeds.map((b: string) => String(b).trim()).filter(Boolean);
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'UPDATE_CATALOGUE', 'species', sp.id, prev, `minAge=${sp.minAgeWeeksForSaleAdoption}w, breeds=${sp.breeds.length}`);
  saveDb(db);
  return res.json({ species: sp });
});

app.get('/api/admin/notifications', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.notificationTemplates });
});

app.patch('/api/admin/notifications/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const tpl = db.notificationTemplates.find((t) => t.id === req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found.' });
  const { subject, body, enabled } = req.body || {};
  if (subject) tpl.subject = String(subject);
  if (body) tpl.body = String(body);
  if (enabled !== undefined) tpl.enabled = Boolean(enabled);
  saveDb(db);
  return res.json({ template: tpl });
});

app.get('/api/admin/settings', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ settings: db.settings });
});

app.patch('/api/admin/settings', requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const prev = JSON.stringify(db.settings);
  const b = req.body || {};
  if (b.listingExpiryDays !== undefined) {
    const days = Math.max(7, Math.min(365, Number(b.listingExpiryDays) || 60));
    db.settings.listingExpiryDays = days;
  }
  if (b.gracePeriodDays !== undefined) {
    const days = Math.max(1, Math.min(60, Number(b.gracePeriodDays) || 7));
    db.settings.gracePeriodDays = days;
  }
  if (b.trustedAutoPublishEnabled !== undefined) db.settings.trustedAutoPublishEnabled = Boolean(b.trustedAutoPublishEnabled);
  if (b.requireHealthInfoBeforeSubmit !== undefined) db.settings.requireHealthInfoBeforeSubmit = Boolean(b.requireHealthInfoBeforeSubmit);
  if (b.welfareSlaHours !== undefined) {
    const hrs = Math.max(1, Math.min(72, Number(b.welfareSlaHours) || 4));
    db.settings.welfareSlaHours = hrs;
  }
  if (typeof b.supportEmail === 'string' && b.supportEmail.includes('@') && b.supportEmail.length <= 120) {
    db.settings.supportEmail = b.supportEmail.trim();
  }
  if (typeof b.supportWhatsapp === 'string' && b.supportWhatsapp.trim().length <= 40) {
    db.settings.supportWhatsapp = b.supportWhatsapp.trim();
  }
  if (b.defaultCurrency === 'USD' || b.defaultCurrency === 'ZWG') {
    db.settings.defaultCurrency = b.defaultCurrency;
  }
  if (typeof b.smsSenderId === 'string' && b.smsSenderId.trim().length <= 20) {
    db.settings.smsSenderId = b.smsSenderId.trim();
  }
  if (typeof b.emailFromName === 'string' && b.emailFromName.trim().length <= 80) {
    db.settings.emailFromName = b.emailFromName.trim();
  }
  if (typeof b.emailFromAddress === 'string' && b.emailFromAddress.includes('@') && b.emailFromAddress.length <= 120) {
    db.settings.emailFromAddress = b.emailFromAddress.trim();
  }
  if (b.paymentProvider === 'paynow_zw' || b.paymentProvider === 'ecocash_direct' || b.paymentProvider === 'stripe') {
    db.settings.paymentProvider = b.paymentProvider;
  }
  if (b.paymentMode === 'sandbox' || b.paymentMode === 'live') {
    db.settings.paymentMode = b.paymentMode;
  }
  if (typeof b.merchantDisplayName === 'string' && b.merchantDisplayName.trim().length <= 100) {
    db.settings.merchantDisplayName = b.merchantDisplayName.trim();
  }
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'UPDATE_SETTINGS', 'settings', 'platform', prev, JSON.stringify(db.settings));
  saveDb(db);
  return res.json({ settings: db.settings });
});

app.post('/api/admin/password', requireAdmin, rateLimit('admin_pw_change', 10, 60_000), (req: AuthedRequest, res: Response) => {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return res.status(409).json({
      error: 'Administrator password is managed by the ADMIN_PASSCODE secret in Settings -> Secrets.',
      code: 'ENV_MANAGED',
    });
  }
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(422).json({ error: 'Current password and new password are required.', code: 'VALIDATION_ERROR' });
  }
  if (String(newPassword).trim().length < 8) {
    return res.status(422).json({ error: 'New administrator password must be at least 8 characters.', code: 'VALIDATION_ERROR' });
  }
  const db = getDb();
  if (!db.adminPasswordHash || !verifyPassword(String(currentPassword), db.adminPasswordHash)) {
    return res.status(401).json({ error: 'Current administrator password is incorrect.', code: 'INVALID_CREDENTIALS' });
  }
  db.adminPasswordHash = hashPassword(String(newPassword).trim());
  appendAudit(db, { id: req.userId!, name: req.user!.fullName }, 'ROTATE_ADMIN_PASSWORD', 'auth', req.userId!, 'previous_hash', 'updated_hash');
  saveDb(db);
  return res.json({ ok: true, message: 'Administrator password updated.' });
});

app.get('/api/admin/audit', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  return res.json({ items: db.auditLogs });
});

// ============================================================================
// SEO: ROBOTS.TXT & SITEMAP.XML
// ============================================================================

app.get('/robots.txt', (_req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || 'https://petnest.co.zw').replace(/\/$/, '');
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /admin\nDisallow: /api\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (_req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || 'https://petnest.co.zw').replace(/\/$/, '');
  const db = getDb();
  const staticPaths = [
    '/',
    '/pets',
    '/breeders',
    '/shelters',
    '/services',
    '/pricing',
    '/how-it-works',
    '/safety',
    '/about',
    '/contact',
    '/faq',
    '/report',
    '/legal/terms',
    '/legal/privacy',
    '/legal/animal-welfare',
    '/legal/breeder-code',
    '/legal/refunds',
  ];
  const dynamicPaths = [
    ...db.listings.filter((l) => l.status === 'live').map((l) => `/pets/${l.slug}`),
    ...buildBreeders(db).map((b) => `/breeders/${b.slug}`),
    ...buildShelters(db).map((s) => `/shelters/${s.slug}`),
    ...db.serviceCategories.map((c) => `/services/${c.slug}`),
    ...db.services.map((s) => `/services/${s.category}/${s.slug}`),
  ];
  const urls = [...staticPaths, ...dynamicPaths]
    .map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>daily</changefreq></url>`)
    .join('\n');
  res
    .type('application/xml')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
});

// Centralized API 404 & Error Handler
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('PetNest server error:', err.message);
  res.status(500).json({ error: 'An unexpected server error occurred. Please try again.', code: 'INTERNAL_ERROR' });
});

// ============================================================================
// SERVER-RENDERED SEO META INJECTION + VITE / STATIC SERVING
// ============================================================================

function injectRouteMeta(html: string, reqPath: string): string {
  let title = 'PetNest Zimbabwe — Where Pets Find Their Home';
  let description =
    'Discover, adopt, buy, rehome, and temporarily foster pets across Zimbabwe with verified breeders, shelters, and pet care providers.';

  try {
    const db = getDb();
    if (reqPath.startsWith('/pets/')) {
      const slug = reqPath.replace('/pets/', '').split('/')[0];
      const pet = db.listings.find((l) => l.slug === slug && l.status === 'live');
      if (pet) {
        title = `${pet.name} (${pet.breed}) in ${pet.suburb}, ${pet.city} | PetNest`;
        description = pet.summary;
      }
    } else if (reqPath === '/pets') {
      title = 'Browse Pets in Zimbabwe — Adopt, Buy & Rehome | PetNest';
    } else if (reqPath.startsWith('/holiday-care')) {
      title = 'Holiday Pet Care & Verified Home Sitters in Zimbabwe | PetNest';
      description =
        'Leave your dog or cat safely with a verified Zimbabwean pet host while you travel for a few days, 1–2 weeks, or a full month.';
    } else if (reqPath.startsWith('/breeders')) {
      title = 'Verified Breeders Directory in Zimbabwe | PetNest';
    } else if (reqPath.startsWith('/shelters')) {
      title = 'Animal Shelters & Rescues in Zimbabwe | PetNest';
    } else if (reqPath.startsWith('/services')) {
      title = 'Veterinarians, Grooming & Pet Services in Zimbabwe | PetNest';
    } else if (reqPath === '/pricing') {
      title = 'Transparent Pricing & Founding Member Offer | PetNest';
    }
  } catch (err) {
    console.warn('Route meta lookup fallback:', err);
  }

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return html
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${esc(description)}" />`)
    .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${esc(description)}" />`);
}

function isStaticAssetRequest(cleanPath: string): boolean {
  if (
    cleanPath.startsWith('/src/') ||
    cleanPath.startsWith('/node_modules/') ||
    cleanPath.startsWith('/assets/') ||
    cleanPath.startsWith('/@')
  ) {
    return true;
  }
  return /\.(?:js|mjs|cjs|ts|tsx|jsx|css|map|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|json|webmanifest|xml|txt)$/i.test(
    cleanPath
  );
}

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const cleanPath = req.originalUrl.split('?')[0];
        if (isStaticAssetRequest(cleanPath)) {
          return res.status(404).type('text/plain').send('Asset not found');
        }
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, injectRouteMeta(rawHtml, cleanPath));
        res
          .status(200)
          .set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
          .end(transformed);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const cleanPath = req.originalUrl.split('?')[0];
      if (isStaticAssetRequest(cleanPath)) {
        return res.status(404).type('text/plain').send('Asset not found');
      }
      const rawHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
      res
        .status(200)
        .set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' })
        .end(injectRouteMeta(rawHtml, cleanPath));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PetNest server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
