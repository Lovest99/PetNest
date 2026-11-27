import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Home as HomeIcon,
  MapPin,
  MessageSquare,
  PawPrint,
  Phone,
  ShieldCheck,
  Star,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import { CountryFlag } from '@/src/components/marketplace/LocationView';
import { ImageGallery, SafetyBanner, VerificationBadge } from '@/src/components/marketplace/MarketplaceCards';
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Select,
  Skeleton,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import { dashboardApi, holidayCareApi, marketplaceApi } from '@/src/lib/api';
import { buildWhatsappUrl, cn, formatDateShort, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { HolidayCareMode, HolidayFoodArrangement, HolidayHost, PetSize } from '@/src/types/petnest';

const DURATION_PRESETS = [
  { label: '3 Days', days: 3 },
  { label: '1 Week', days: 7 },
  { label: '2 Weeks', days: 14 },
  { label: '1 Month', days: 30 },
  { label: '6 Weeks', days: 42 },
];

export function calculateStayQuote(
  host: Pick<HolidayHost, 'dailyRateUsd' | 'weeklyRateUsd' | 'monthlyRateUsd'>,
  durationDays: number
): { pricingTierApplied: 'daily' | 'weekly' | 'monthly'; totalUsd: number; tierLabel: string } {
  const days = Math.max(1, Math.min(180, Math.round(durationDays)));
  if (days >= 28) {
    return {
      pricingTierApplied: 'monthly',
      totalUsd: Math.max(1, Math.round((host.monthlyRateUsd / 30) * days)),
      tierLabel: 'Monthly rate applied',
    };
  }
  if (days >= 7) {
    return {
      pricingTierApplied: 'weekly',
      totalUsd: Math.max(1, Math.round((host.weeklyRateUsd / 7) * days)),
      tierLabel: 'Weekly rate applied',
    };
  }
  return {
    pricingTierApplied: 'daily',
    totalUsd: Math.max(1, Math.round(host.dailyRateUsd * days)),
    tierLabel: 'Daily rate applied',
  };
}

function addDaysIso(baseDate: string, days: number): string {
  const parsed = new Date(`${baseDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return baseDate;
  parsed.setDate(parsed.getDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function formatFoodPolicyLabel(policy: HolidayHost['foodPolicy']): string {
  if (policy === 'owner_provides_food') return 'Family provides pet food';
  if (policy === 'host_can_supply_extra') return 'Host can supply food (extra)';
  return 'Family brings food or arranges budget';
}

// ============================================================================
// PUBLIC HOLIDAY PET CARE DIRECTORY (/holiday-care)
// ============================================================================
export function HolidayCareDirectoryPage() {
  usePageMeta('Holiday Pet Care & Trusted Home Boarding in Zimbabwe | PetNest');
  const [params, setParams] = useSearchParams();
  const user = useAppStore((s) => s.user);
  const selectedDays = Number(params.get('days') || '14');

  const { data: catalogues } = useQuery({
    queryKey: ['catalogues'],
    queryFn: () => marketplaceApi.getCatalogues(),
  });

  const apiParams = useMemo(() => {
    const next = new URLSearchParams();
    if (params.get('q')) next.set('q', params.get('q')!);
    if (params.get('city')) next.set('city', params.get('city')!);
    if (params.get('species')) next.set('species', params.get('species')!);
    if (params.get('careMode')) next.set('careMode', params.get('careMode')!);
    if (params.get('verifiedOnly')) next.set('verifiedOnly', params.get('verifiedOnly')!);
    if (selectedDays > 0) next.set('durationDays', String(selectedDays));
    return next;
  }, [params, selectedDays]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['holiday-care-hosts', apiParams.toString()],
    queryFn: () => holidayCareApi.getHosts(apiParams),
  });

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next);
  };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[var(--petnest-border)] bg-gradient-to-br from-[#032330] via-[#05384B] to-[#084D66] text-[#FAF9F6]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#F97316]/15 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#FFD599]">
              <CountryFlag code="ZW" size="sm" />
              <span>Holiday Pet Care · Home Boarding &amp; Sitting</span>
            </div>
            <h1 className="mt-3 font-display text-[clamp(2rem,3.8vw,3.25rem)] font-semibold leading-[1.1] text-white">
              Going on holiday? Leave your pet with a <span className="text-gradient-hero">trusted home sitter.</span>
            </h1>
            <p className="mt-3.5 text-base leading-relaxed text-[#C6DCE4]">
              Travelling for a few days, a week, two weeks, or a month? Simply buy your dog or cat’s usual food, pay a
              verified local host transparently in USD, receive daily check-ins, and collect your pet when you return.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button asChild variant="brand" size="lg">
                <a href="#sitters-directory">Browse verified sitters</a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:border-white/50"
              >
                <Link to={user ? '/dashboard/holiday-care?tab=host-profile' : '/register?next=/dashboard/holiday-care?tab=host-profile'}>
                  Become a Holiday Pet Host
                </Link>
              </Button>
              {user && (
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="text-[#FFD599] hover:bg-white/10 hover:text-white"
                >
                  <Link to="/dashboard/holiday-care">View my holiday bookings →</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        {/* How Holiday Pet Care Works — 3 Clear Steps */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              num: '01',
              title: 'Choose dates & a verified host',
              desc: 'Pick any timeframe—from a 3-day weekend to 1 week, 2 weeks, or a full month—with automatic weekly & monthly savings.',
            },
            {
              num: '02',
              title: 'Drop off with their food & routine',
              desc: 'Supply your pet’s usual kibble, bowls, vaccination card, and feeding times so their diet stays completely familiar.',
            },
            {
              num: '03',
              title: 'Daily updates & safe return',
              desc: 'Pay the sitter transparently via EcoCash USD or card, get daily meal & walk check-ins, and collect your pet when you get back.',
            },
          ].map((step) => (
            <Card key={step.num} className="p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF4F7] font-mono-tabular text-xs font-semibold text-[#05384B]">
                  {step.num}
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#05384B]">{step.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#4F6572]">{step.desc}</p>
                </div>
              </div>
            </Card>
          ))}
        </section>

        {/* Interactive Trip Duration & Sitter Filters */}
        <Card id="sitters-directory" className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0A5C75]">Estimate your stay</p>
              <h2 className="font-display text-xl font-semibold text-[#05384B]">How long will you be away?</h2>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Holiday duration presets">
              {DURATION_PRESETS.map((preset) => {
                const active = selectedDays === preset.days;
                return (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => setFilter('days', String(preset.days))}
                    className={cn(
                      'min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#05384B] text-white'
                        : 'border border-[var(--petnest-border)] bg-[#FAF9F6] text-[#244251] hover:border-[#EA580C] hover:text-[#C84A08]'
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end pt-3 border-t border-[#E6ECEE]">
            <FormField label="Search suburb or host">
              <Input
                value={params.get('q') || ''}
                onChange={(e) => setFilter('q', e.target.value)}
                placeholder="Borrowdale, Avondale, vet..."
              />
            </FormField>
            <FormField label="City">
              <Select value={params.get('city') || ''} onChange={(e) => setFilter('city', e.target.value)}>
                <option value="">All Zimbabwe</option>
                {catalogues?.cities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Pet type">
              <Select value={params.get('species') || ''} onChange={(e) => setFilter('species', e.target.value)}>
                <option value="">Dogs, Cats &amp; More</option>
                <option value="Dog">Dog</option>
                <option value="Cat">Cat</option>
                <option value="Rabbit">Rabbit</option>
                <option value="Bird">Bird</option>
                <option value="Small Pet">Small Pet</option>
              </Select>
            </FormField>
            <FormField label="Where pet stays">
              <Select value={params.get('careMode') || ''} onChange={(e) => setFilter('careMode', e.target.value)}>
                <option value="">Any arrangement</option>
                <option value="host_home">At sitter’s home</option>
                <option value="owner_home">Sitter stays at my home</option>
              </Select>
            </FormField>
            <label className="flex items-center gap-2 text-sm text-[#0B2532] min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#EA580C]"
                checked={params.get('verifiedOnly') === 'true'}
                onChange={(e) => setFilter('verifiedOnly', e.target.checked ? 'true' : '')}
              />
              ID-verified hosts only
            </label>
          </div>
        </Card>

        {/* Results Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#05384B]">
              Trusted Holiday Sitters{data ? ` (${data.total})` : ''}
            </h2>
            <p className="text-xs text-[#4F6572]">
              Showing live stay totals for <strong className="text-[#05384B]">{selectedDays} days</strong> · Pet food supplied by family unless arranged otherwise.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/pets?purpose=temporary_care">View family foster requests →</Link>
          </Button>
        </div>

        {/* Host Cards Grid */}
        {error ? (
          <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
        ) : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-96 w-full" />
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No holiday sitters match those filters"
            description="Try selecting a different city, pet type, or clearing your search."
            action={
              <Button variant="outline" onClick={() => setParams(new URLSearchParams())}>
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data?.items.map((host) => {
              const quote = calculateStayQuote(host, selectedDays);
              return (
                <Card
                  key={host.id}
                  className="overflow-hidden flex flex-col hover:border-[#0A5C75]/50 hover:shadow-sm transition-all"
                >
                  <Link to={`/holiday-care/${host.slug}`} className="block relative aspect-[4/3] bg-[#F1F4F5] overflow-hidden">
                    <img
                      src={host.coverImage}
                      alt={host.hostName}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                    <div className="absolute bottom-2.5 left-2.5 rounded-md bg-[#032635]/90 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                      <span className="font-mono-tabular font-semibold">${host.dailyRateUsd}</span>/day ·{' '}
                      <span className="font-mono-tabular">${host.weeklyRateUsd}</span>/wk
                    </div>
                  </Link>

                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <VerificationBadge
                        verified={host.verified}
                        label={host.verified ? 'ID Verified Sitter' : 'Registered Host'}
                        foundingMember={host.foundingMember}
                      />
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#05384B] font-mono-tabular">
                        <Star className="h-3.5 w-3.5 fill-[#EA580C] text-[#EA580C]" />
                        {host.rating.toFixed(1)}
                        <span className="font-normal text-[#6B818E]">({host.completedStays})</span>
                      </span>
                    </div>

                    <div>
                      <Link
                        to={`/holiday-care/${host.slug}`}
                        className="font-display text-xl font-semibold text-[#05384B] hover:text-[#EA580C] transition-colors"
                      >
                        {host.hostName}
                      </Link>
                      <p className="mt-1 text-xs text-[#4F6572] inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#0A5C75] shrink-0" />
                        {host.suburb}, {host.city}
                      </p>
                      <p className="mt-2 text-sm text-[#244251] line-clamp-2 leading-relaxed">{host.headline}</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px] text-[#244251]">
                      <span className="rounded-md bg-[#F1F4F5] px-2 py-0.5 font-medium">
                        {host.acceptedSpecies.join(' · ')}
                      </span>
                      {host.homeFeatures.fencedYard && (
                        <span className="rounded-md bg-[#EAF4F7] px-2 py-0.5 text-[#05384B]">Walled yard</span>
                      )}
                      {host.homeFeatures.indoorSleeping && (
                        <span className="rounded-md bg-[#EAF4F7] px-2 py-0.5 text-[#05384B]">Indoor sleeping</span>
                      )}
                      {host.careModes.includes('owner_home') && (
                        <span className="rounded-md bg-[#FFF3E8] px-2 py-0.5 text-[#C84A08]">House-sitting</span>
                      )}
                    </div>

                    <div className="mt-auto pt-3 border-t border-[#E6ECEE] space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-[#4F6572]">
                            Est. for <span className="font-mono-tabular font-semibold text-[#05384B]">{selectedDays} days</span>
                          </p>
                          <p className="text-[11px] text-[#157347]">{quote.tierLabel}</p>
                        </div>
                        <p className="font-mono-tabular text-xl font-semibold text-[#05384B]">
                          ${quote.totalUsd} <span className="text-xs font-normal text-[#4F6572]">USD</span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#4F6572]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Utensils className="h-3.5 w-3.5 text-[#EA580C] shrink-0" />
                          <span className="truncate">{formatFoodPolicyLabel(host.foodPolicy)}</span>
                        </span>
                        <span className="shrink-0 font-mono-tabular">Up to {host.maxDays}d</span>
                      </div>

                      <Button asChild variant="brand" className="w-full">
                        <Link to={`/holiday-care/${host.slug}?days=${selectedDays}`}>View sitter &amp; book stay</Link>
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <SafetyBanner />

        {/* Become a Host CTA */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#032635] via-[#05384B] to-[#084D66] p-7 sm:p-9 text-[#FAF9F6]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFB347]">
                <HomeIcon className="h-3.5 w-3.5" />
                Earn while caring for pets in Zimbabwe
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-white">
                Have a safe yard and love dogs or cats? <span className="text-gradient-hero">Host pets while families travel.</span>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C6DCE4] max-w-2xl">
                Set your own daily, weekly, and monthly USD rates. Families supply their pet’s food and clear feeding
                instructions—you provide loving care and daily check-ins until they come back.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5">
              <Button asChild variant="brand" size="lg">
                <Link to={user ? '/dashboard/holiday-care?tab=host-profile' : '/register?next=/dashboard/holiday-care?tab=host-profile'}>
                  Create your Sitter Profile
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                <Link to="/safety">Read Holiday Care safety rules</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// ============================================================================
// HOLIDAY HOST DETAIL & INTERACTIVE BOOKING (/holiday-care/:slug)
// ============================================================================
export function HolidayHostDetailPage() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);

  const initialDays = Math.max(1, Math.min(90, Number(params.get('days') || '14')));
  const defaultCheckIn = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  }, []);

  const [checkInDate, setCheckInDate] = useState(defaultCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(() => addDaysIso(defaultCheckIn, initialDays));
  const [careMode, setCareMode] = useState<HolidayCareMode>('host_home');
  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState('Dog');
  const [petBreed, setPetBreed] = useState('');
  const [petAgeLabel, setPetAgeLabel] = useState('');
  const [petSize, setPetSize] = useState<PetSize>('medium');
  const [vaccinatedConfirmed, setVaccinatedConfirmed] = useState(true);
  const [foodArrangement, setFoodArrangement] = useState<HolidayFoodArrangement>('owner_supplies_all');
  const [foodDetails, setFoodDetails] = useState('');
  const [feedingSchedule, setFeedingSchedule] = useState('Morning (07:00) and evening (17:30) with fresh water');
  const [careInstructions, setCareInstructions] = useState('');
  const [vetClinicName, setVetClinicName] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

  const [msgOpen, setMsgOpen] = useState(false);
  const [msgBody, setMsgBody] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['holiday-care-host', slug],
    queryFn: () => holidayCareApi.getHost(slug),
  });

  const bookMut = useMutation({
    mutationFn: () =>
      holidayCareApi.createBooking({
        hostId: data!.host.id,
        careMode,
        petName,
        petSpecies,
        petBreed,
        petAgeLabel: petAgeLabel || 'Adult',
        petSize,
        vaccinatedConfirmed,
        checkInDate,
        checkOutDate,
        foodArrangement,
        foodDetails,
        feedingSchedule,
        careInstructions,
        vetClinicName: vetClinicName || 'Owner’s regular vet clinic',
        emergencyContactName,
        emergencyContactPhone,
      }),
    onSuccess: (res) => {
      toast.success(`Holiday stay requested! Ref: ${res.booking.bookingRef}`);
      navigate('/dashboard/holiday-care');
    },
    onError: (err: any) => toast.error(err?.message || 'Could not submit holiday booking.'),
  });

  const msgMut = useMutation({
    mutationFn: () => dashboardApi.startThread({ recipientId: data!.host.userId, body: msgBody }),
    onSuccess: (res) => {
      toast.success('Message sent to sitter.');
      setMsgOpen(false);
      navigate(`/dashboard/inbox/${res.thread.id}`);
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to message sitter.'),
  });

  usePageMeta(data?.host ? `${data.host.hostName} — Holiday Pet Care | PetNest` : 'Holiday Pet Sitter | PetNest');

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <ErrorState message="Holiday pet sitter not found." onRetry={() => refetch()} />
      </div>
    );
  }

  const { host, reviews } = data;
  const startMs = Date.parse(checkInDate);
  const endMs = Date.parse(checkOutDate);
  const durationDays = !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs
    ? Math.round((endMs - startMs) / (24 * 60 * 60 * 1000))
    : 0;
  const quote = durationDays > 0 ? calculateStayQuote(host, durationDays) : null;
  const waUrl = buildWhatsappUrl(
    host.whatsappNumber,
    `Hi ${host.hostName}, I saw your Holiday Pet Care profile on PetNest Zimbabwe and would like to ask about dates for my pet.`
  );

  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/holiday-care/${host.slug}`)}`);
      return;
    }
    if (durationDays < host.minDays || durationDays > host.maxDays) {
      toast.error(`Please select a stay between ${host.minDays} and ${host.maxDays} days.`);
      return;
    }
    bookMut.mutate();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4F6572]">
        <Link to="/holiday-care" className="hover:text-[#05384B]">Holiday Pet Care</Link>
        <span>/</span>
        <Link to={`/holiday-care?city=${encodeURIComponent(host.city)}`} className="hover:text-[#05384B]">
          {host.city}
        </Link>
        <span>/</span>
        <span className="text-[#05384B] font-medium">{host.hostName}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Sitter Profile, Home Environment, Rates & Reviews */}
        <div className="lg:col-span-7 space-y-6">
          <ImageGallery images={host.galleryImages} alt={host.hostName} />

          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <VerificationBadge
                verified={host.verified}
                label={host.verified ? 'ID Verified Sitter' : 'Registered Host'}
                foundingMember={host.foundingMember}
              />
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#05384B] font-mono-tabular">
                <Star className="h-4 w-4 fill-[#EA580C] text-[#EA580C]" />
                {host.rating.toFixed(1)} · {host.completedStays} completed stays
              </span>
            </div>

            <div>
              <h1 className="font-display text-3xl font-semibold text-[#05384B]">{host.hostName}</h1>
              <p className="mt-1 text-sm text-[#4F6572] inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-[#0A5C75] shrink-0" />
                  {host.suburb}, {host.city}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-4 w-4 text-[#0A5C75] shrink-0" />
                  {host.responseTimeLabel}
                </span>
              </p>
            </div>

            <p className="text-sm leading-relaxed text-[#244251]">{host.bio}</p>

            {/* Transparent Rate Tiers */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { label: 'Daily (1–6d)', rate: `$${host.dailyRateUsd}`, sub: 'per day' },
                { label: 'Weekly (7–27d)', rate: `$${host.weeklyRateUsd}`, sub: 'per week' },
                { label: 'Monthly (28d+)', rate: `$${host.monthlyRateUsd}`, sub: 'per month' },
              ].map((tier) => (
                <div key={tier.label} className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5 text-center">
                  <p className="text-[11px] font-medium text-[#4F6572]">{tier.label}</p>
                  <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#05384B]">{tier.rate}</p>
                  <p className="text-[11px] text-[#6B818E]">{tier.sub}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  if (!user) return navigate(`/login?next=${encodeURIComponent(`/holiday-care/${host.slug}`)}`);
                  setMsgOpen(true);
                }}
              >
                <MessageSquare className="h-4 w-4" />
                Ask sitter a question
              </Button>
              {waUrl && (
                <Button asChild variant="ghost">
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <Phone className="h-4 w-4" />
                    WhatsApp enquiry
                  </a>
                </Button>
              )}
            </div>
          </Card>

          {/* Home & Care Environment */}
          <Card className="p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">Home environment &amp; care standards</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#244251]">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#05384B]">Accepted pets:</strong> {host.acceptedSpecies.join(', ')} ({host.acceptedSizes.join(', ')})
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#05384B]">Stay duration:</strong>{' '}
                  <span className="font-mono-tabular">{host.minDays} to {host.maxDays} days</span>
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#05384B]">Food policy:</strong> {formatFoodPolicyLabel(host.foodPolicy)}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#05384B]">Capacity:</strong> Max {host.homeFeatures.maxPetsAtOnce} guest pets at once
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#05384B]">Garden &amp; sleeping:</strong>{' '}
                  {host.homeFeatures.fencedYard ? 'Secure walled yard' : 'Supervised walks'} ·{' '}
                  {host.homeFeatures.indoorSleeping ? 'Sleeps indoors' : 'Covered kennel'}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#05384B]">Resident pets:</strong> {host.homeFeatures.ownPetsSummary}
                </span>
              </div>
            </div>
          </Card>

          {/* Verified Family Reviews */}
          <Card className="p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">
              Family reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#4F6572]">
                Verified reviews appear here once families confirm safe pickup after their holiday stay.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="border-b border-[#E6ECEE] pb-4 last:border-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#05384B]">
                        {rev.ownerName} · {rev.petName} ({rev.durationDays}d stay)
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[#EA580C]">
                        <Star className="h-3.5 w-3.5 fill-[#EA580C]" />
                        {rev.rating}.0 · {formatDateShort(rev.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#244251]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Sticky Holiday Booking Form */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          <Card className="p-6 border-t-2 border-t-[#EA580C] space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#EA580C] inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                Book Holiday Pet Care
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#05384B]">
                Reserve dates with {host.hostName.split(' ')[0]}
              </h2>
            </div>

            <form onSubmit={handleBookSubmit} className="space-y-4">
              {/* Quick Duration Helpers */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#4F6572]">Quick trip length</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '3 days', d: 3 },
                    { label: '1 week', d: 7 },
                    { label: '2 weeks', d: 14 },
                    { label: '1 month', d: 30 },
                  ].map((item) => (
                    <button
                      key={item.d}
                      type="button"
                      onClick={() => setCheckOutDate(addDaysIso(checkInDate, item.d))}
                      className={cn(
                        'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                        durationDays === item.d
                          ? 'border-[#EA580C] bg-[#FFF3E8] text-[#C84A08]'
                          : 'border-[var(--petnest-border)] bg-white text-[#244251] hover:border-[#0A5C75]'
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Drop-off date" required>
                  <Input
                    type="date"
                    value={checkInDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCheckInDate(val);
                      if (Date.parse(checkOutDate) <= Date.parse(val)) {
                        setCheckOutDate(addDaysIso(val, 7));
                      }
                    }}
                    required
                  />
                </FormField>
                <FormField label="Pick-up (return) date" required>
                  <Input
                    type="date"
                    min={addDaysIso(checkInDate, 1)}
                    value={checkOutDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    required
                  />
                </FormField>
              </div>

              {/* Live Price Breakdown */}
              {quote && (
                <div className="rounded-xl border border-[#BCE0EC] bg-[#EAF4F7]/70 p-4 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[#05384B]">
                      {durationDays} {durationDays === 1 ? 'day' : 'days'} holiday care
                    </span>
                    <span className="font-mono-tabular text-2xl font-semibold text-[#05384B]">
                      ${quote.totalUsd} USD
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#244251]">
                    <StatusText tone="emerald">{quote.tierLabel}</StatusText>
                    <span>Pet food supplied by your family</span>
                  </div>
                </div>
              )}

              {host.careModes.length > 1 && (
                <FormField label="Care arrangement" required>
                  <Select value={careMode} onChange={(e) => setCareMode(e.target.value as HolidayCareMode)}>
                    <option value="host_home">Drop off at sitter’s home ({host.suburb})</option>
                    <option value="owner_home">Sitter stays at our home while we travel</option>
                  </Select>
                </FormField>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Pet’s name" required>
                  <Input value={petName} onChange={(e) => setPetName(e.target.value)} placeholder="e.g. Simba" required />
                </FormField>
                <FormField label="Species" required>
                  <Select value={petSpecies} onChange={(e) => setPetSpecies(e.target.value)}>
                    {host.acceptedSpecies.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Breed" required>
                  <Input value={petBreed} onChange={(e) => setPetBreed(e.target.value)} placeholder="e.g. Boerboel / Ginger Cat" required />
                </FormField>
                <FormField label="Size" required>
                  <Select value={petSize} onChange={(e) => setPetSize(e.target.value as PetSize)}>
                    {host.acceptedSizes.map((sz) => (
                      <option key={sz} value={sz} className="capitalize">
                        {sz}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField label="Pet age">
                <Input value={petAgeLabel} onChange={(e) => setPetAgeLabel(e.target.value)} placeholder="e.g. 2 years" />
              </FormField>

              <FormField label="Pet food arrangement" required>
                <Select
                  value={foodArrangement}
                  onChange={(e) => setFoodArrangement(e.target.value as HolidayFoodArrangement)}
                >
                  <option value="owner_supplies_all">We will buy &amp; drop off all pet food</option>
                  <option value="owner_buys_budget">We will provide a local food budget</option>
                  <option value="host_supplies_billed">Sitter buys food &amp; bills receipt</option>
                </Select>
              </FormField>

              <FormField label="Food brand &amp; quantity you are supplying" required>
                <Input
                  value={foodDetails}
                  onChange={(e) => setFoodDetails(e.target.value)}
                  placeholder="e.g. 8kg Montego Classic + treats &amp; bowls"
                  required
                />
              </FormField>

              <FormField label="Feeding schedule &amp; routine" required>
                <Input value={feedingSchedule} onChange={(e) => setFeedingSchedule(e.target.value)} required />
              </FormField>

              <FormField label="Care notes, walks, or medication (optional)">
                <Textarea
                  rows={2}
                  value={careInstructions}
                  onChange={(e) => setCareInstructions(e.target.value)}
                  placeholder="Sleeping spot, favourite toys, nervous around storms, or daily meds..."
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Regular vet clinic">
                  <Input value={vetClinicName} onChange={(e) => setVetClinicName(e.target.value)} placeholder="e.g. Avondale Vet" />
                </FormField>
                <FormField label="Local emergency contact" required>
                  <Input
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="Relative / friend name"
                    required
                  />
                </FormField>
              </div>

              <FormField label="Emergency contact phone (+263)" required>
                <Input
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="+263 77 000 0000"
                  required
                />
              </FormField>

              <label className="flex items-start gap-2.5 text-xs text-[#244251] cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[#EA580C] shrink-0"
                  checked={vaccinatedConfirmed}
                  onChange={(e) => setVaccinatedConfirmed(e.target.checked)}
                  required
                />
                <span>
                  I confirm my pet’s vaccinations &amp; tick/flea preventives are up to date and I will bring their vet card at drop-off.
                </span>
              </label>

              <Button type="submit" variant="brand" size="lg" className="w-full" disabled={bookMut.isPending}>
                <PawPrint className="h-4 w-4" />
                {bookMut.isPending
                  ? 'Sending booking request...'
                  : user
                    ? `Request Holiday Stay${quote ? ` · $${quote.totalUsd} USD` : ''}`
                    : 'Log in to request Holiday Stay'}
              </Button>
              <p className="text-[11px] text-center text-[#4F6572]">
                <ShieldCheck className="inline h-3.5 w-3.5 text-[#157347] mr-1" />
                No charge until {host.hostName.split(' ')[0]} confirms your dates. Meet in person before drop-off.
              </p>
            </form>
          </Card>
        </div>
      </div>

      <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
        <DialogContent title={`Message ${host.hostName}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              msgMut.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Your question" required>
              <Textarea
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                required
                placeholder="Ask about availability for your holiday dates, meet-and-greet visit, or your pet’s routine..."
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setMsgOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand" disabled={msgMut.isPending}>
                Send message
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
