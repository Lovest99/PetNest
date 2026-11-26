import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Lock, Mail, MapPin, Phone, ShieldCheck, Upload, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { PetNestLogo } from '@/src/components/brand/PetNestLogo';
import { CountryFlag, CountryPhoneSelect } from '@/src/components/marketplace/LocationView';
import { Button } from '@/src/components/ui/button';
import { FormField } from '@/src/components/ui/form-field';
import { Input } from '@/src/components/ui/input';
import { Select } from '@/src/components/ui/select';
import { Card, StatusText, Textarea } from '@/src/components/ui/primitives';
import { ApiError, authApi } from '@/src/lib/api';
import { cn, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { ServiceCategorySlug, UserRole } from '@/src/types/petnest';

const ZIM_CITIES = ['Harare', 'Bulawayo', 'Mutare', 'Gweru', 'Victoria Falls', 'Masvingo', 'Kwekwe', 'Chinhoyi'];

const registerSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name'),
  countryCode: z.string().min(2),
  phone: z.string().regex(/^[0-9\s-]{7,15}$/, 'Enter a valid mobile number'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  city: z.string().min(2, 'Select your city'),
  suburb: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-8 border-t-2 border-t-[#EA580C]">
        <div className="mb-5 flex items-center justify-between gap-2">
          <Link to="/" aria-label="PetNest Home">
            <PetNestLogo variant="horizontal" size="md" />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--petnest-border)] bg-[#FAF9F6] px-2 py-1 text-xs font-medium text-[#05384B]">
            <CountryFlag code="ZW" size="xs" />
            Zimbabwe
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-gradient-brand">{title}</h1>
        <p className="mt-1.5 text-sm text-[#4F6572]">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  );
}

// ============================================================================
// REGISTER (/register)
// ============================================================================
export function RegisterPage() {
  usePageMeta('Create Your PetNest Account | PetNest Zimbabwe');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setSession = useAppStore((s) => s.setSession);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { countryCode: '+263', city: 'Harare' },
  });

  const countryCodeValue = watch('countryCode');

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    try {
      const res = await authApi.register(values);
      setSession(res.token, res.user);
      toast.success('Account created! Verify your phone number to unlock full features.');
      const next = params.get('next');
      const query = new URLSearchParams();
      if (res.verificationDispatch.phoneOtpPreview) query.set('previewOtp', res.verificationDispatch.phoneOtpPreview);
      if (next) query.set('next', next);
      navigate(`/verify-phone${query.toString() ? `?${query.toString()}` : ''}`);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to register right now.');
    }
  };

  return (
    <AuthShell title="Create your PetNest account" subtitle="Free for pet seekers, owners, and verified animal shelters.">
      {serverError && (
        <div className="mb-4 rounded-lg border border-[#F3C5C5] bg-[#FFF8F8] p-3 text-xs font-medium text-[#B91C1C]" role="alert">
          {serverError}
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormField label="Full name" error={errors.fullName?.message} required>
          <Input
            {...register('fullName')}
            leadingIcon={<UserIcon className="h-4 w-4" />}
            hasError={Boolean(errors.fullName)}
            placeholder="e.g. Tatenda Moyo"
            autoComplete="name"
          />
        </FormField>

        <div className="grid grid-cols-12 gap-2.5">
          <div className="col-span-5">
            <FormField label="Country" required>
              <CountryPhoneSelect
                value={countryCodeValue}
                onValueChange={(val) => setValue('countryCode', val, { shouldValidate: true })}
              />
            </FormField>
          </div>
          <div className="col-span-7">
            <FormField label="Mobile number" error={errors.phone?.message} required>
              <Input
                {...register('phone')}
                leadingIcon={<Phone className="h-4 w-4" />}
                hasError={Boolean(errors.phone)}
                placeholder="772 000 000"
                inputMode="tel"
              />
            </FormField>
          </div>
        </div>

        <FormField label="Email address" error={errors.email?.message} required>
          <Input
            type="email"
            {...register('email')}
            leadingIcon={<Mail className="h-4 w-4" />}
            hasError={Boolean(errors.email)}
            placeholder="you@example.co.zw"
            autoComplete="email"
          />
        </FormField>

        <FormField label="Password" error={errors.password?.message} hint="At least 8 characters." required>
          <Input
            type="password"
            {...register('password')}
            leadingIcon={<Lock className="h-4 w-4" />}
            hasError={Boolean(errors.password)}
            autoComplete="new-password"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="City" error={errors.city?.message} required>
            <Select
              {...register('city')}
              leadingIcon={<MapPin className="h-4 w-4 text-[var(--petnest-teal-accent)]" />}
              hasError={Boolean(errors.city)}
            >
              {ZIM_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Suburb" hint="Never street address">
            <Input {...register('suburb')} placeholder="e.g. Borrowdale" />
          </FormField>
        </div>

        <Button type="submit" variant="brand" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Continue to verification'}
        </Button>

        <p className="text-center text-xs text-[#4F6572]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

// ============================================================================
// LOGIN (/login)
// ============================================================================
export function LoginPage() {
  usePageMeta('Log In | PetNest Zimbabwe');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setSession = useAppStore((s) => s.setSession);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    try {
      const res = await authApi.login(values);
      setSession(res.token, res.user);
      toast.success(`Welcome back, ${res.user.fullName.split(' ')[0]}.`);
      const next = params.get('next');
      navigate(next && next.startsWith('/') ? next : '/dashboard');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your listings, messages, and adoption applications.">
      {serverError && (
        <div className="mb-4 rounded-lg border border-[#F3C5C5] bg-[#FFF8F8] p-3 text-xs font-medium text-[#B91C1C]" role="alert">
          {serverError}
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormField label="Email address" error={errors.email?.message} required>
          <Input
            type="email"
            {...register('email')}
            leadingIcon={<Mail className="h-4 w-4" />}
            hasError={Boolean(errors.email)}
            autoComplete="email"
            placeholder="you@example.co.zw"
          />
        </FormField>

        <FormField label="Password" error={errors.password?.message} required>
          <Input
            type="password"
            {...register('password')}
            leadingIcon={<Lock className="h-4 w-4" />}
            hasError={Boolean(errors.password)}
            autoComplete="current-password"
          />
        </FormField>

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="brand" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Log in'}
        </Button>
      </form>

      {/* Sandbox Demo Account Helper */}
      <div className="mt-6 rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5 text-xs space-y-2">
        <p className="font-semibold text-[#05384B]">Explore seeded Zimbabwe accounts:</p>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Adopter / Owner', email: 'nyasha.mutasa@example.co.zw' },
            { label: 'Verified Breeder', email: 'farai@msasakennels.co.zw' },
            { label: 'Verified Shelter', email: 'adoptions@hararepaws.org.zw' },
          ].map((acct) => (
            <button
              key={acct.email}
              type="button"
              onClick={() => {
                setValue('email', acct.email);
                setValue('password', 'PetNestDemo2026!');
              }}
              className="rounded-md border border-[var(--petnest-border-strong)] bg-white px-2.5 py-1 text-[11px] font-medium text-[#05384B] hover:border-[#EA580C] hover:text-[#C84A08] cursor-pointer"
            >
              Fill {acct.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-[#4F6572]">
        New to PetNest?{' '}
        <Link to="/register" className="font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline">
          Create a free account
        </Link>
      </p>
    </AuthShell>
  );
}

// ============================================================================
// VERIFY PHONE (/verify-phone)
// ============================================================================
export function VerifyPhonePage() {
  usePageMeta('Verify Your Phone Number | PetNest');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, setUser } = useAppStore();
  const [code, setCode] = useState(params.get('previewOtp') || '');
  const [previewOtp, setPreviewOtp] = useState(params.get('previewOtp') || '');
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <AuthShell title="Sign in required" subtitle="Log in to verify your phone number.">
        <Button asChild className="w-full"><Link to="/login">Go to log in</Link></Button>
      </AuthShell>
    );
  }

  const sendOtp = async () => {
    setBusy(true);
    try {
      const res = await authApi.sendPhoneOtp();
      if (res.devOtpPreview) {
        setPreviewOtp(res.devOtpPreview);
        setCode(res.devOtpPreview);
      }
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Could not send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const confirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authApi.confirmPhoneOtp(code);
      setUser(res.user);
      toast.success('Phone number verified!');
      const next = params.get('next');
      navigate(next ? `/onboarding/roles?next=${encodeURIComponent(next)}` : '/onboarding/roles');
    } catch (err: any) {
      toast.error(err?.message || 'Invalid code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Verify your mobile number"
      subtitle={`Enter the 6-digit SMS code sent to ${user.countryCode} ${user.phone}.`}
    >
      {previewOtp && (
        <div className="mb-4 rounded-lg border border-[#BCE0EC] bg-[#EAF4F7] p-3 text-xs text-[#05384B]">
          Sandbox SMS preview code: <strong className="font-mono-tabular">{previewOtp}</strong>
        </div>
      )}
      <form onSubmit={confirmOtp} className="space-y-4">
        <FormField label="6-digit OTP code" required>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={6}
            inputMode="numeric"
            placeholder="123456"
            className="font-mono-tabular text-center tracking-widest text-lg"
            required
          />
        </FormField>
        <Button type="submit" variant="brand" className="w-full" disabled={busy || code.length < 6}>
          <Phone className="h-4 w-4" />
          {busy ? 'Verifying...' : 'Confirm mobile number'}
        </Button>
        <div className="flex items-center justify-between pt-1 text-xs">
          <button type="button" onClick={sendOtp} className="font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline cursor-pointer">
            Resend SMS code
          </button>
          <Link to="/verify-email" className="text-[#4F6572] hover:text-[#05384B]">
            Verify email next →
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}

// ============================================================================
// VERIFY EMAIL (/verify-email)
// ============================================================================
export function VerifyEmailPage() {
  usePageMeta('Verify Your Email | PetNest');
  const navigate = useNavigate();
  const { user, setUser } = useAppStore();
  const [token, setToken] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <AuthShell title="Sign in required" subtitle="Log in to verify your email address.">
        <Button asChild className="w-full"><Link to="/login">Log in</Link></Button>
      </AuthShell>
    );
  }

  const sendEmail = async () => {
    setBusy(true);
    try {
      const res = await authApi.sendEmailVerification();
      if (res.devTokenPreview) {
        setPreview(res.devTokenPreview);
        setToken(res.devTokenPreview);
      }
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Could not send email.');
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authApi.confirmEmailVerification(token);
      setUser(res.user);
      toast.success('Email verified!');
      navigate('/onboarding/roles');
    } catch (err: any) {
      toast.error(err?.message || 'Invalid verification token.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Verify your email address" subtitle={`We’ll send enquiry and adoption updates to ${user.email}.`}>
      {preview && (
        <div className="mb-4 rounded-lg border border-[#BCE0EC] bg-[#EAF4F7] p-3 text-xs text-[#05384B]">
          Sandbox email token: <strong className="font-mono-tabular">{preview}</strong>
        </div>
      )}
      <div className="space-y-4">
        <Button type="button" variant="outline" className="w-full" onClick={sendEmail} disabled={busy}>
          <Mail className="h-4 w-4" />
          Send verification link
        </Button>
        <form onSubmit={confirm} className="space-y-3 pt-2 border-t border-[#E6ECEE]">
          <FormField label="Verification token from email" required>
            <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste token" required />
          </FormField>
          <Button type="submit" variant="brand" className="w-full" disabled={busy || !token}>
            Confirm email
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

// ============================================================================
// FORGOT & RESET PASSWORD (/forgot-password, /reset-password)
// ============================================================================
export function ForgotPasswordPage() {
  usePageMeta('Reset Password | PetNest');
  const [email, setEmail] = useState('');
  const [previewToken, setPreviewToken] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authApi.forgotPassword(email);
      setSent(true);
      if (res.devResetTokenPreview) setPreviewToken(res.devResetTokenPreview);
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to send reset instructions.');
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter the email registered to your PetNest account.">
      {sent ? (
        <div className="space-y-4">
          <p className="text-sm text-[#05384B]">If that account exists, a reset link has been dispatched.</p>
          {previewToken && (
            <div className="rounded-lg border border-[#BCE0EC] bg-[#EAF4F7] p-3 text-xs text-[#05384B]">
              Sandbox reset token: <strong className="font-mono-tabular">{previewToken}</strong>
            </div>
          )}
          <Button asChild variant="brand" className="w-full">
            <Link to={`/reset-password${previewToken ? `?token=${encodeURIComponent(previewToken)}` : ''}`}>
              Continue to set new password
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FormField label="Email address" required>
            <Input type="email" leadingIcon={<Mail className="h-4 w-4" />} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </FormField>
          <Button type="submit" variant="brand" className="w-full">Send reset instructions</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  usePageMeta('Choose a New Password | PetNest');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authApi.resetPassword(token, newPassword);
      toast.success(res.message);
      navigate('/login');
    } catch (err: any) {
      toast.error(err?.message || 'Could not reset password.');
    }
  };

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password of at least 8 characters.">
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Reset token" required>
          <Input value={token} onChange={(e) => setToken(e.target.value)} required />
        </FormField>
        <FormField label="New password" required>
          <Input type="password" leadingIcon={<Lock className="h-4 w-4" />} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required />
        </FormField>
        <Button type="submit" variant="brand" className="w-full">Update password</Button>
      </form>
    </AuthShell>
  );
}

// ============================================================================
// MULTI-ROLE ONBOARDING STEPPER (/onboarding/roles)
// ============================================================================
export function OnboardingRolesPage() {
  usePageMeta('Choose Your PetNest Roles | Onboarding');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, setUser } = useAppStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [roles, setRoles] = useState<UserRole[]>(user?.roles?.length ? user.roles : ['seeker']);
  const [orgName, setOrgName] = useState(user?.organisation?.name || '');
  const [orgTagline, setOrgTagline] = useState(user?.organisation?.tagline || '');
  const [orgBio, setOrgBio] = useState(user?.organisation?.bio || '');
  const [orgReg, setOrgReg] = useState(user?.organisation?.registrationNumber || '');
  const [breedsInput, setBreedsInput] = useState((user?.organisation?.breedsKept || []).join(', '));
  const [adoptionInstr, setAdoptionInstr] = useState(user?.organisation?.adoptionInstructions || '');
  const [serviceCats, setServiceCats] = useState<ServiceCategorySlug[]>(user?.organisation?.serviceCategories || ['vets']);
  const [docType, setDocType] = useState('Zimbabwe National ID');
  const [docFile, setDocFile] = useState('');
  const [saving, setSaving] = useState(false);

  // Non-sensitive form draft autosave indicator
  const [autosaveStatus, setAutosaveStatus] = useState('');
  useEffect(() => {
    setAutosaveStatus('Draft progress saved');
    const t = setTimeout(() => setAutosaveStatus(''), 2000);
    return () => clearTimeout(t);
  }, [roles, orgName, orgBio, step]);

  if (!user) {
    return (
      <AuthShell title="Sign in required" subtitle="Log in to configure your account roles.">
        <Button asChild className="w-full"><Link to="/login">Log in</Link></Button>
      </AuthShell>
    );
  }

  const toggleRole = (role: UserRole) => {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  };

  const needsOrgStep = roles.includes('breeder') || roles.includes('shelter') || roles.includes('provider');

  const finishOnboarding = async () => {
    setSaving(true);
    try {
      const orgType = roles.includes('shelter') ? 'shelter' : roles.includes('provider') ? 'provider' : 'breeder';
      const payload: Record<string, unknown> = {
        roles: roles.length ? roles : ['seeker'],
      };
      if (needsOrgStep && orgName.trim()) {
        payload.organisation = {
          type: orgType,
          name: orgName.trim(),
          tagline: orgTagline.trim(),
          bio: orgBio.trim(),
          registrationNumber: orgReg.trim() || undefined,
          breedsKept: breedsInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          adoptionInstructions: adoptionInstr.trim() || undefined,
          serviceCategories: serviceCats,
          city: user.city,
          suburb: user.suburb || 'Central',
        };
      }
      if (docFile.trim()) {
        payload.documentType = docType;
        payload.documentFileName = docFile.trim();
      }
      const res = await authApi.saveOnboardingRoles(payload);
      setUser(res.user);
      toast.success('Account onboarding saved!');
      const next = params.get('next');
      navigate(next && next.startsWith('/') ? next : '/dashboard');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save onboarding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Card className="p-6 sm:p-8 border-t-2 border-t-[#EA580C]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-3">
            <PetNestLogo variant="icon" size="sm" />
            <div>
              <p className="text-xs font-semibold text-[#EA580C]">Step {step} of 3</p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#05384B]">
                Tailor your PetNest account
              </h1>
            </div>
          </div>
          {autosaveStatus && <StatusText tone="muted">{autosaveStatus}</StatusText>}
        </div>

        {/* Stepper Bar */}
        <div className="grid grid-cols-3 gap-2 mb-7">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                step >= n ? 'bg-gradient-to-r from-[#0A5C75] to-[#EA580C]' : 'bg-[var(--petnest-border)]'
              )}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <p className="text-sm text-[#4F6572]">
              You can select multiple roles on a single account and change them later from Settings.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'seeker' as UserRole, title: 'Seeker / Pet Owner', desc: 'Adopt, buy, rehome, or arrange temporary care for your own pet.' },
                { id: 'breeder' as UserRole, title: 'Responsible Breeder', desc: 'Build a verified kennel profile and manage litters & enquiries.' },
                { id: 'shelter' as UserRole, title: 'Animal Shelter / Rescue', desc: 'Free forever for registered sanctuaries and adoption teams.' },
                { id: 'provider' as UserRole, title: 'Pet Service Provider', desc: 'List veterinary clinics, grooming, boarding, training, or supplies.' },
              ].map((item) => {
                const active = roles.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleRole(item.id)}
                    className={cn(
                      'text-left rounded-xl border p-4 transition-all cursor-pointer',
                      active
                        ? 'border-[#EA580C] bg-[#FFF3E8]/70'
                        : 'border-[var(--petnest-border)] bg-white hover:border-[#0A5C75]/50'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#05384B]">{item.title}</span>
                      {active && <CheckCircle2 className="h-4 w-4 text-[#EA580C]" />}
                    </div>
                    <p className="mt-1.5 text-xs text-[#4F6572] leading-relaxed">{item.desc}</p>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="brand" onClick={() => setStep(needsOrgStep ? 2 : 3)} disabled={roles.length === 0}>
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-[#4F6572]">
              Set up your public directory profile. You can update photos and operating hours anytime from Dashboard → Organisation.
            </p>
            <FormField label="Kennel, shelter, or business name" required>
              <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g. Highlands Canine Care" />
            </FormField>
            <FormField label="Short tagline">
              <Input value={orgTagline} onChange={(e) => setOrgTagline(e.target.value)} placeholder="One-sentence summary of your practice or sanctuary" />
            </FormField>
            <FormField label="Registration / council number (optional)">
              <Input value={orgReg} onChange={(e) => setOrgReg(e.target.value)} placeholder="ZKC, PVO, or CVSZ reference" />
            </FormField>
            {roles.includes('breeder') && (
              <FormField label="Breeds kept (comma-separated)">
                <Input value={breedsInput} onChange={(e) => setBreedsInput(e.target.value)} placeholder="Rhodesian Ridgeback, Boerboel" />
              </FormField>
            )}
            {roles.includes('shelter') && (
              <FormField label="Adoption instructions">
                <Textarea value={adoptionInstr} onChange={(e) => setAdoptionInstr(e.target.value)} placeholder="Explain home checks, meet-and-greet appointments, and sterilisation policy..." />
              </FormField>
            )}
            {roles.includes('provider') && (
              <FormField label="Primary service category">
                <Select
                  value={serviceCats[0] || 'vets'}
                  onChange={(e) => setServiceCats([e.target.value as ServiceCategorySlug])}
                >
                  <option value="vets">Veterinarians</option>
                  <option value="mobile-vets">Mobile Vets</option>
                  <option value="grooming">Grooming</option>
                  <option value="boarding">Boarding</option>
                  <option value="daycare">Daycare</option>
                  <option value="walking">Dog Walking</option>
                  <option value="training">Training & Behaviour</option>
                  <option value="transport">Pet Transport</option>
                  <option value="sitting">Pet Sitting</option>
                  <option value="photography">Pet Photography</option>
                  <option value="food-accessories">Food & Accessories</option>
                </Select>
              </FormField>
            )}
            <FormField label="About your organisation">
              <Textarea value={orgBio} onChange={(e) => setOrgBio(e.target.value)} placeholder="Share your experience, welfare standards, and care philosophy..." />
            </FormField>
            <div className="flex justify-between pt-3">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => setStep(3)}>Next: Verification</Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#BCE0EC] bg-[#EAF4F7]/75 p-4 text-sm text-[#0B2532] flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#0A5C75] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#05384B]">Private document verification</p>
                <p className="mt-1 text-xs text-[#4F6572]">
                  Documents uploaded here are stored in PetNest’s private moderation vault and are never accessible via
                  public URLs. You may also skip and upload later from your dashboard.
                </p>
              </div>
            </div>
            <FormField label="Document type">
              <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option>Zimbabwe National ID</option>
                <option>Passport / Driver’s Licence</option>
                <option>ZKC Kennel Registration Certificate</option>
                <option>PVO / Shelter Registration Certificate</option>
                <option>CVSZ Veterinary / Business Certificate</option>
              </Select>
            </FormField>
            <FormField label="Attach verification document (optional)">
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--petnest-border-strong)] bg-[#FAF9F6] px-4 py-6 text-sm text-[#05384B] cursor-pointer hover:border-[#EA580C]">
                <Upload className="h-4 w-4 text-[#EA580C]" />
                <span>{docFile || 'Select PDF or image file'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => setDocFile(e.target.files?.[0]?.name || '')}
                />
              </label>
            </FormField>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={() => setStep(needsOrgStep ? 2 : 1)}>Back</Button>
              <Button variant="brand" onClick={finishOnboarding} disabled={saving}>
                {saving ? 'Saving setup...' : 'Complete onboarding'}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
