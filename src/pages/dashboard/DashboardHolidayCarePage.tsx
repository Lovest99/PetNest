import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  Home as HomeIcon,
  MessageSquare,
  PawPrint,
  Phone,
  Plus,
  Star,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  EmptyState,
  FormField,
  Input,
  Select,
  Skeleton,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import { dashboardApi, holidayCareApi, marketplaceApi } from '@/src/lib/api';
import { cn, formatDateShort, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { HolidayBooking, HolidayBookingStatus, HolidayCareMode, PetSize } from '@/src/types/petnest';

function formatBookingStatus(status: HolidayBookingStatus): {
  label: string;
  tone: 'emerald' | 'amber' | 'crimson' | 'navy' | 'muted';
} {
  switch (status) {
    case 'pending_host':
      return { label: 'Awaiting Sitter Approval', tone: 'amber' };
    case 'accepted':
      return { label: 'Confirmed · Ready for Drop-off', tone: 'navy' };
    case 'active_stay':
      return { label: 'Active Holiday Stay', tone: 'emerald' };
    case 'returned':
      return { label: 'Safely Returned Home', tone: 'emerald' };
    case 'declined':
      return { label: 'Declined', tone: 'crimson' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'muted' };
  }
}

function downloadHandoverAgreement(b: HolidayBooking) {
  const lines = [
    'PETNEST ZIMBABWE — HOLIDAY PET CARE HANDOVER AGREEMENT',
    `Booking Reference: ${b.bookingRef}`,
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    '',
    '1. PARTIES',
    `   Pet Family (Owner): ${b.ownerName} (${b.ownerPhone})`,
    `   Holiday Pet Sitter: ${b.hostName} — ${b.hostSuburb}, ${b.hostCity}${b.hostPhone ? ` (${b.hostPhone})` : ''}`,
    `   Care Arrangement: ${b.careMode === 'owner_home' ? 'Sitter stays at family home' : 'Pet stays at sitter’s home'}`,
    '',
    '2. PET DETAILS',
    `   Name: ${b.petName} | Species: ${b.petSpecies} | Breed: ${b.petBreed} (${b.petAgeLabel}, ${b.petSize})`,
    `   Vaccinations Confirmed: ${b.vaccinatedConfirmed ? 'Yes — vet booklet presented at drop-off' : 'Pending'}`,
    '',
    '3. STAY DATES & AGREED FEE',
    `   Drop-off: ${b.checkInDate}`,
    `   Return Pick-up: ${b.checkOutDate} (${b.durationDays} days)`,
    `   Agreed Sitter Fee: $${b.agreedTotalUsd} USD (${b.pricingTierApplied} rate) · Payment: ${b.paymentStatus.toUpperCase()}`,
    '',
    '4. PET FOOD & DAILY ROUTINE',
    `   Food Supply: ${b.foodDetails}`,
    `   Feeding Schedule: ${b.feedingSchedule}`,
    `   Special Instructions: ${b.careInstructions || 'None noted'}`,
    '',
    '5. VETERINARY & EMERGENCY CONTACTS',
    `   Preferred Vet Clinic: ${b.vetClinicName}`,
    `   Local Emergency Contact: ${b.emergencyContactName} (${b.emergencyContactPhone})`,
    '',
    'Both parties confirm safe drop-off inspection, handover of pet food and vet card, daily care check-ins,',
    'and safe return of the pet to the family on the agreed return date.',
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PetNest-HolidayCare-${b.bookingRef}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DashboardHolidayCarePage() {
  usePageMeta('Holiday Pet Care & Hosting | PetNest Dashboard');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);

  const activeTab = (params.get('tab') as 'owner' | 'host-requests' | 'host-profile') || 'owner';
  const setTab = (tab: 'owner' | 'host-requests' | 'host-profile') => {
    const next = new URLSearchParams(params);
    next.set('tab', tab);
    setParams(next);
  };

  const { data: bookingsData, isLoading: bookingsLoading } = useQuery({
    queryKey: ['holiday-bookings'],
    queryFn: () => holidayCareApi.getMyBookings(),
  });

  const { data: myHostData, isLoading: hostLoading } = useQuery({
    queryKey: ['my-holiday-host'],
    queryFn: () => holidayCareApi.getMyHostProfile(),
  });

  const { data: catalogues } = useQuery({
    queryKey: ['catalogues'],
    queryFn: () => marketplaceApi.getCatalogues(),
  });

  // Payment modal state
  const [payBooking, setPayBooking] = useState<HolidayBooking | null>(null);
  const [payMethod, setPayMethod] = useState('EcoCash USD');

  // Return & Review modal state
  const [returnBooking, setReturnBooking] = useState<HolidayBooking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Daily update modal state
  const [updateBooking, setUpdateBooking] = useState<HolidayBooking | null>(null);
  const [updateMood, setUpdateMood] = useState<'happy' | 'settled' | 'playful' | 'resting'>('happy');
  const [updateAteWell, setUpdateAteWell] = useState(true);
  const [updateWalked, setUpdateWalked] = useState(true);
  const [updateNote, setUpdateNote] = useState('');

  // Host Profile form state
  const [hostForm, setHostForm] = useState({
    hostName: user?.fullName || '',
    headline: '',
    bio: '',
    city: user?.city || 'Harare',
    suburb: user?.suburb || '',
    acceptedSpecies: ['Dog', 'Cat'] as string[],
    acceptedSizes: ['small', 'medium', 'large'] as PetSize[],
    careModes: ['host_home'] as HolidayCareMode[],
    dailyRateUsd: 12,
    weeklyRateUsd: 75,
    monthlyRateUsd: 260,
    foodPolicy: 'owner_provides_food' as 'owner_provides_food' | 'host_can_supply_extra' | 'both',
    fencedYard: true,
    indoorSleeping: true,
    noOtherPets: false,
    worksFromHome: true,
    ownPetsSummary: 'No resident pets',
    maxPetsAtOnce: 2,
    minDays: 1,
    maxDays: 60,
    availableNow: true,
    yearsExperience: 3,
  });

  useEffect(() => {
    if (myHostData?.host) {
      const h = myHostData.host;
      setHostForm({
        hostName: h.hostName,
        headline: h.headline,
        bio: h.bio,
        city: h.city,
        suburb: h.suburb,
        acceptedSpecies: h.acceptedSpecies,
        acceptedSizes: h.acceptedSizes,
        careModes: h.careModes,
        dailyRateUsd: h.dailyRateUsd,
        weeklyRateUsd: h.weeklyRateUsd,
        monthlyRateUsd: h.monthlyRateUsd,
        foodPolicy: h.foodPolicy,
        fencedYard: h.homeFeatures.fencedYard,
        indoorSleeping: h.homeFeatures.indoorSleeping,
        noOtherPets: h.homeFeatures.noOtherPets,
        worksFromHome: h.homeFeatures.worksFromHome,
        ownPetsSummary: h.homeFeatures.ownPetsSummary,
        maxPetsAtOnce: h.homeFeatures.maxPetsAtOnce,
        minDays: h.minDays,
        maxDays: h.maxDays,
        availableNow: h.availableNow,
        yearsExperience: h.yearsExperience,
      });
    }
  }, [myHostData]);

  const statusMut = useMutation({
    mutationFn: ({
      id,
      action,
      rating,
      reviewComment: comment,
    }: {
      id: string;
      action: 'accept' | 'decline' | 'check_in' | 'confirm_return' | 'cancel';
      rating?: number;
      reviewComment?: string;
    }) => holidayCareApi.updateBookingStatus(id, { action, rating, reviewComment: comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['holiday-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['holiday-care-hosts'] });
      setReturnBooking(null);
      setReviewComment('');
      toast.success('Holiday stay status updated.');
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to update booking.'),
  });

  const payMut = useMutation({
    mutationFn: ({ id, method }: { id: string; method: string }) => holidayCareApi.payBooking(id, method),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['holiday-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setPayBooking(null);
      toast.success(`Payment confirmed! Receipt ${res.receipt.receiptNumber} saved to Receipts.`);
    },
    onError: (err: any) => toast.error(err?.message || 'Payment could not be completed.'),
  });

  const dailyUpdateMut = useMutation({
    mutationFn: () =>
      holidayCareApi.addDailyUpdate(updateBooking!.id, {
        mood: updateMood,
        ateWell: updateAteWell,
        walked: updateWalked,
        note: updateNote,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['holiday-bookings'] });
      setUpdateBooking(null);
      setUpdateNote('');
      toast.success('Daily care update shared with family.');
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to post care update.'),
  });

  const saveHostMut = useMutation({
    mutationFn: () => holidayCareApi.saveHostProfile(hostForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-holiday-host'] });
      queryClient.invalidateQueries({ queryKey: ['holiday-care-hosts'] });
      toast.success('Your Holiday Pet Host profile is now live!');
    },
    onError: (err: any) => toast.error(err?.message || 'Could not save host profile.'),
  });

  const messageParty = async (recipientId: string, petName: string, bookingRef: string) => {
    try {
      const res = await dashboardApi.startThread({
        recipientId,
        body: `Hi, following up regarding Holiday Pet Care booking ${bookingRef} for ${petName}.`,
      });
      navigate(`/dashboard/inbox/${res.thread.id}`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not open conversation.');
    }
  };

  const toggleArrayItem = <T,>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const asOwner = bookingsData?.asOwner || [];
  const asHost = bookingsData?.asHost || [];

  const renderBookingCard = (b: HolidayBooking, perspective: 'owner' | 'host') => {
    const st = formatBookingStatus(b.status);
    return (
      <Card key={b.id} className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <img
              src={b.hostPhoto}
              alt={b.petName}
              className="h-16 w-16 rounded-xl object-cover shrink-0 bg-[#F1F4F5]"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <StatusText tone={st.tone}>{st.label}</StatusText>
                <span className="font-mono-tabular text-[#6B818E]">{b.bookingRef}</span>
                <StatusText tone={b.paymentStatus === 'paid' ? 'emerald' : 'amber'}>
                  {b.paymentStatus === 'paid' ? `Paid ($${b.agreedTotalUsd})` : `Unpaid ($${b.agreedTotalUsd})`}
                </StatusText>
              </div>
              <h3 className="mt-1 font-display text-xl font-semibold text-[#05384B]">
                {b.petName} ({b.petBreed}) — {b.durationDays} days
              </h3>
              <p className="text-xs text-[#4F6572]">
                {perspective === 'owner' ? (
                  <>
                    Staying with <strong className="text-[#05384B]">{b.hostName}</strong> · {b.hostSuburb}, {b.hostCity}
                  </>
                ) : (
                  <>
                    Pet family: <strong className="text-[#05384B]">{b.ownerName}</strong> ({b.ownerPhone})
                  </>
                )}{' '}
                · {b.careMode === 'owner_home' ? 'At family home' : 'At sitter’s home'}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs text-[#4F6572] inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-[#0A5C75]" />
              <span className="font-mono-tabular">
                {b.checkInDate} → {b.checkOutDate}
              </span>
            </p>
            <p className="mt-0.5 font-mono-tabular text-lg font-semibold text-[#05384B]">
              ${b.agreedTotalUsd} USD{' '}
              <span className="text-[11px] font-normal text-[#4F6572]">({b.pricingTierApplied} rate)</span>
            </p>
          </div>
        </div>

        {/* Food & Care Checklist */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5 text-xs text-[#244251]">
          <div className="space-y-1">
            <p className="font-semibold text-[#05384B] inline-flex items-center gap-1.5">
              <Utensils className="h-3.5 w-3.5 text-[#EA580C]" />
              Pet Food &amp; Feeding
            </p>
            <p>{b.foodDetails}</p>
            <p className="text-[#4F6572]">Schedule: {b.feedingSchedule}</p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-[#05384B] inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-[#0A5C75]" />
              Vet &amp; Emergency Contact
            </p>
            <p>Vet: {b.vetClinicName}</p>
            <p className="text-[#4F6572]">
              Emergency: {b.emergencyContactName} ({b.emergencyContactPhone})
            </p>
            {perspective === 'owner' && ['accepted', 'active_stay', 'returned'].includes(b.status) && b.hostPhone && (
              <p className="text-[#0A5C75] font-medium">Sitter phone: {b.hostPhone}</p>
            )}
          </div>
        </div>

        {/* Daily Care Updates Feed */}
        {b.dailyUpdates.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#05384B]">Daily care check-ins ({b.dailyUpdates.length})</p>
            <div className="space-y-2">
              {b.dailyUpdates.slice(0, 3).map((upd) => (
                <div key={upd.id} className="rounded-lg border border-[#E6ECEE] bg-white p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#05384B]">{upd.authorName}</span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded bg-[#EAF4F7] px-1.5 py-0.5 text-[#05384B] capitalize">Mood: {upd.mood}</span>
                      {upd.ateWell && <span className="text-[#157347]">Ate well</span>}
                      {upd.walked && <span className="text-[#0A5C75]">Walked / played</span>}
                      <span className="font-mono-tabular text-[#6B818E]">{formatDateShort(upd.date)}</span>
                    </div>
                  </div>
                  <p className="mt-1 text-[#244251]">{upd.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E6ECEE]">
          {perspective === 'owner' && b.paymentStatus === 'unpaid' && ['pending_host', 'accepted', 'active_stay'].includes(b.status) && (
            <Button size="sm" variant="brand" onClick={() => setPayBooking(b)}>
              <CreditCard className="h-3.5 w-3.5" />
              Pay ${b.agreedTotalUsd} USD
            </Button>
          )}

          {perspective === 'host' && b.status === 'pending_host' && (
            <>
              <Button size="sm" variant="brand" onClick={() => statusMut.mutate({ id: b.id, action: 'accept' })}>
                Accept stay
              </Button>
              <Button size="sm" variant="destructive" onClick={() => statusMut.mutate({ id: b.id, action: 'decline' })}>
                Decline
              </Button>
            </>
          )}

          {b.status === 'accepted' && (
            <Button size="sm" variant="primary" onClick={() => statusMut.mutate({ id: b.id, action: 'check_in' })}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm Drop-off &amp; Start Stay
            </Button>
          )}

          {b.status === 'active_stay' && (
            <Button size="sm" variant="subtle" onClick={() => setUpdateBooking(b)}>
              <Plus className="h-3.5 w-3.5" />
              Post Daily Check-in
            </Button>
          )}

          {perspective === 'owner' && b.status === 'active_stay' && (
            <Button size="sm" variant="brand" onClick={() => setReturnBooking(b)}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm Pet Returned Home
            </Button>
          )}

          <Button size="sm" variant="outline" onClick={() => downloadHandoverAgreement(b)}>
            <Download className="h-3.5 w-3.5" />
            Handover Sheet
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              messageParty(perspective === 'owner' ? b.hostUserId : b.ownerId, b.petName, b.bookingRef)
            }
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Message
          </Button>

          {perspective === 'owner' && ['pending_host', 'accepted'].includes(b.status) && (
            <Button
              size="sm"
              variant="ghost"
              className="text-[#B91C1C]"
              onClick={() => statusMut.mutate({ id: b.id, action: 'cancel' })}
            >
              Cancel
            </Button>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#05384B]">Holiday Pet Care</h1>
          <p className="text-sm text-[#4F6572]">
            Manage your pet’s holiday stays, daily sitter check-ins, payments, or host other families’ pets.
          </p>
        </div>
        <Button asChild variant="brand" size="sm">
          <Link to="/holiday-care">
            <PawPrint className="h-4 w-4" />
            Find a Holiday Sitter
          </Link>
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--petnest-border)] pb-3">
        <Button
          size="sm"
          variant={activeTab === 'owner' ? 'navy' : 'outline'}
          onClick={() => setTab('owner')}
        >
          My Holiday Bookings ({asOwner.length})
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'host-requests' ? 'navy' : 'outline'}
          onClick={() => setTab('host-requests')}
        >
          Hosting Requests ({asHost.length})
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'host-profile' ? 'navy' : 'outline'}
          onClick={() => setTab('host-profile')}
        >
          <HomeIcon className="h-3.5 w-3.5" />
          {myHostData?.host ? 'My Sitter Profile (Live)' : 'Become a Pet Sitter'}
        </Button>
      </div>

      {/* TAB 1: AS PET OWNER */}
      {activeTab === 'owner' && (
        <div className="space-y-4">
          {bookingsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : asOwner.length === 0 ? (
            <EmptyState
              title="No holiday pet stays booked yet"
              description="Going away for a few days, a week, or a month? Book an ID-verified sitter in your city and bring along your pet’s food."
              action={
                <Button asChild variant="brand">
                  <Link to="/holiday-care">Browse Holiday Sitters</Link>
                </Button>
              }
            />
          ) : (
            asOwner.map((b) => renderBookingCard(b, 'owner'))
          )}
        </div>
      )}

      {/* TAB 2: HOSTING REQUESTS */}
      {activeTab === 'host-requests' && (
        <div className="space-y-4">
          {bookingsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : asHost.length === 0 ? (
            <EmptyState
              title="No incoming hosting requests yet"
              description="Publish your Sitter Profile so families travelling from your city can book your home for their dog or cat."
              action={
                <Button variant="brand" onClick={() => setTab('host-profile')}>
                  Set up my Sitter Profile
                </Button>
              }
            />
          ) : (
            asHost.map((b) => renderBookingCard(b, 'host'))
          )}
        </div>
      )}

      {/* TAB 3: SITTER PROFILE FORM */}
      {activeTab === 'host-profile' && (
        <Card className="p-6 max-w-3xl space-y-5">
          {hostLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveHostMut.mutate();
              }}
              className="space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#05384B]">
                    {myHostData?.host ? 'Manage your Holiday Pet Host profile' : 'Become a Holiday Pet Host'}
                  </h2>
                  <p className="text-xs text-[#4F6572]">
                    Earn income caring for dogs and cats while their families travel. Families supply their pet’s food.
                  </p>
                </div>
                {myHostData?.host && (
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/holiday-care/${myHostData.host.slug}`}>View public listing →</Link>
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Host / Family display name" required>
                  <Input
                    value={hostForm.hostName}
                    onChange={(e) => setHostForm({ ...hostForm, hostName: e.target.value })}
                    placeholder="e.g. Tatenda & Rudo Home Pet Stay"
                    required
                  />
                </FormField>
                <FormField label="Years caring for pets">
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={hostForm.yearsExperience}
                    onChange={(e) => setHostForm({ ...hostForm, yearsExperience: Number(e.target.value) })}
                  />
                </FormField>
                <FormField label="City" required>
                  <Select value={hostForm.city} onChange={(e) => setHostForm({ ...hostForm, city: e.target.value })}>
                    {(catalogues?.cities || [{ name: 'Harare' }, { name: 'Bulawayo' }, { name: 'Mutare' }]).map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Suburb (never exact street address)" required>
                  <Input
                    value={hostForm.suburb}
                    onChange={(e) => setHostForm({ ...hostForm, suburb: e.target.value })}
                    placeholder="e.g. Greendale"
                    required
                  />
                </FormField>
              </div>

              <FormField label="Short headline" required>
                <Input
                  value={hostForm.headline}
                  onChange={(e) => setHostForm({ ...hostForm, headline: e.target.value })}
                  placeholder="e.g. Walled garden & loving indoor home stay for dogs and cats"
                  required
                />
              </FormField>

              <FormField label="About your home &amp; care routine" required>
                <Textarea
                  rows={4}
                  value={hostForm.bio}
                  onChange={(e) => setHostForm({ ...hostForm, bio: e.target.value })}
                  placeholder="Tell travelling families about your yard, daily walk routine, sleeping setup, and experience..."
                  required
                />
              </FormField>

              {/* USD Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E6ECEE]">
                <FormField label="Daily rate (USD · 1–6d)" required>
                  <Input
                    type="number"
                    min={3}
                    max={150}
                    value={hostForm.dailyRateUsd}
                    onChange={(e) => setHostForm({ ...hostForm, dailyRateUsd: Number(e.target.value) })}
                    required
                  />
                </FormField>
                <FormField label="Weekly rate (USD · 7–27d)" required>
                  <Input
                    type="number"
                    min={15}
                    max={900}
                    value={hostForm.weeklyRateUsd}
                    onChange={(e) => setHostForm({ ...hostForm, weeklyRateUsd: Number(e.target.value) })}
                    required
                  />
                </FormField>
                <FormField label="Monthly rate (USD · 28d+)" required>
                  <Input
                    type="number"
                    min={50}
                    max={3000}
                    value={hostForm.monthlyRateUsd}
                    onChange={(e) => setHostForm({ ...hostForm, monthlyRateUsd: Number(e.target.value) })}
                    required
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Min stay (days)">
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={hostForm.minDays}
                    onChange={(e) => setHostForm({ ...hostForm, minDays: Number(e.target.value) })}
                  />
                </FormField>
                <FormField label="Max stay (days)">
                  <Input
                    type="number"
                    min={1}
                    max={180}
                    value={hostForm.maxDays}
                    onChange={(e) => setHostForm({ ...hostForm, maxDays: Number(e.target.value) })}
                  />
                </FormField>
                <FormField label="Max guest pets at once">
                  <Input
                    type="number"
                    min={1}
                    max={6}
                    value={hostForm.maxPetsAtOnce}
                    onChange={(e) => setHostForm({ ...hostForm, maxPetsAtOnce: Number(e.target.value) })}
                  />
                </FormField>
              </div>

              {/* Accepted Species */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#05384B]">Pets you welcome</p>
                <div className="flex flex-wrap gap-2">
                  {['Dog', 'Cat', 'Rabbit', 'Bird', 'Small Pet'].map((sp) => {
                    const active = hostForm.acceptedSpecies.includes(sp);
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() =>
                          setHostForm({ ...hostForm, acceptedSpecies: toggleArrayItem(hostForm.acceptedSpecies, sp) })
                        }
                        className={cn(
                          'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                          active
                            ? 'border-[#EA580C] bg-[#FFF3E8] text-[#C84A08]'
                            : 'border-[var(--petnest-border)] bg-white text-[#244251]'
                        )}
                      >
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Care Modes */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#05384B]">Care styles offered</p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'host_home' as HolidayCareMode, label: 'Pet stays at my home (Home Boarding)' },
                      { id: 'owner_home' as HolidayCareMode, label: 'I stay at the family’s home (House Sitting)' },
                    ] as const
                  ).map((mode) => {
                    const active = hostForm.careModes.includes(mode.id);
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          setHostForm({ ...hostForm, careModes: toggleArrayItem(hostForm.careModes, mode.id) })
                        }
                        className={cn(
                          'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                          active
                            ? 'border-[#0A5C75] bg-[#EAF4F7] text-[#05384B]'
                            : 'border-[var(--petnest-border)] bg-white text-[#244251]'
                        )}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Pet food policy">
                  <Select
                    value={hostForm.foodPolicy}
                    onChange={(e) => setHostForm({ ...hostForm, foodPolicy: e.target.value as any })}
                  >
                    <option value="owner_provides_food">Family supplies their pet’s food</option>
                    <option value="both">Family brings food or sends food budget</option>
                    <option value="host_can_supply_extra">I can supply food at extra cost</option>
                  </Select>
                </FormField>
                <FormField label="Your own pets at home">
                  <Input
                    value={hostForm.ownPetsSummary}
                    onChange={(e) => setHostForm({ ...hostForm, ownPetsSummary: e.target.value })}
                    placeholder="e.g. No resident pets, or 1 friendly dog"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#0B2532]">
                {[
                  { key: 'fencedYard', label: 'Securely walled / fenced yard' },
                  { key: 'indoorSleeping', label: 'Pets sleep indoors at night' },
                  { key: 'worksFromHome', label: 'Home most of the day' },
                  { key: 'availableNow', label: 'Currently accepting holiday bookings' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#EA580C]"
                      checked={Boolean((hostForm as any)[item.key])}
                      onChange={(e) => setHostForm({ ...hostForm, [item.key]: e.target.checked })}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <Button type="submit" variant="brand" disabled={saveHostMut.isPending}>
                {saveHostMut.isPending ? 'Saving profile...' : myHostData?.host ? 'Update Sitter Profile' : 'Publish Sitter Profile'}
              </Button>
            </form>
          )}
        </Card>
      )}

      {/* PAYMENT DIALOG */}
      <Dialog open={Boolean(payBooking)} onOpenChange={(o) => !o && setPayBooking(null)}>
        <DialogContent
          title={payBooking ? `Pay for ${payBooking.petName}’s Holiday Stay` : 'Pay for Holiday Stay'}
          description="Transparent USD payment recorded directly to your PetNest Receipts."
        >
          {payBooking && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#BCE0EC] bg-[#EAF4F7]/70 p-4 text-sm space-y-1">
                <p className="font-semibold text-[#05384B]">
                  {payBooking.durationDays} days with {payBooking.hostName}
                </p>
                <p className="text-xs text-[#4F6572]">
                  {payBooking.checkInDate} → {payBooking.checkOutDate} · Ref {payBooking.bookingRef}
                </p>
                <p className="pt-1 font-mono-tabular text-xl font-semibold text-[#05384B]">
                  ${payBooking.agreedTotalUsd} USD
                </p>
              </div>
              <FormField label="Payment method">
                <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="EcoCash USD">EcoCash USD</option>
                  <option value="Paynow Zimbabwe">Paynow Zimbabwe</option>
                  <option value="InnBucks USD">InnBucks USD</option>
                  <option value="Visa / Mastercard">Visa / Mastercard</option>
                </Select>
              </FormField>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPayBooking(null)}>
                  Cancel
                </Button>
                <Button
                  variant="brand"
                  disabled={payMut.isPending}
                  onClick={() => payMut.mutate({ id: payBooking.id, method: payMethod })}
                >
                  {payMut.isPending ? 'Processing...' : `Confirm $${payBooking.agreedTotalUsd} USD Payment`}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* DAILY CARE CHECK-IN DIALOG */}
      <Dialog open={Boolean(updateBooking)} onOpenChange={(o) => !o && setUpdateBooking(null)}>
        <DialogContent
          title={updateBooking ? `Daily check-in for ${updateBooking.petName}` : 'Daily check-in'}
          description="Keep the travelling family updated on meals, walks, and mood."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              dailyUpdateMut.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Pet’s mood today">
              <Select value={updateMood} onChange={(e) => setUpdateMood(e.target.value as any)}>
                <option value="happy">Happy &amp; energetic</option>
                <option value="settled">Calm &amp; settled</option>
                <option value="playful">Playful</option>
                <option value="resting">Relaxing / resting</option>
              </Select>
            </FormField>
            <div className="flex flex-wrap gap-4 text-sm text-[#0B2532]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#EA580C]"
                  checked={updateAteWell}
                  onChange={(e) => setUpdateAteWell(e.target.checked)}
                />
                Ate meals well
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#EA580C]"
                  checked={updateWalked}
                  onChange={(e) => setUpdateWalked(e.target.checked)}
                />
                Walked / garden play
              </label>
            </div>
            <FormField label="Update message" required>
              <Textarea
                rows={3}
                value={updateNote}
                onChange={(e) => setUpdateNote(e.target.value)}
                placeholder="e.g. Finished morning kibble, enjoyed a shaded afternoon nap, and is super friendly!"
                required
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setUpdateBooking(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand" disabled={dailyUpdateMut.isPending}>
                Post update
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* CONFIRM SAFE RETURN & REVIEW DIALOG */}
      <Dialog open={Boolean(returnBooking)} onOpenChange={(o) => !o && setReturnBooking(null)}>
        <DialogContent
          title={returnBooking ? `Confirm ${returnBooking.petName} is safely home` : 'Confirm safe return'}
          description="Complete your holiday stay and leave a rating for the sitter."
        >
          {returnBooking && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                statusMut.mutate({
                  id: returnBooking.id,
                  action: 'confirm_return',
                  rating: reviewRating,
                  reviewComment,
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#05384B]">Rate {returnBooking.hostName}</p>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={cn(
                          'h-6 w-6 transition-colors',
                          star <= reviewRating ? 'fill-[#EA580C] text-[#EA580C]' : 'text-[#C5D1D7]'
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <FormField label="Share your experience (optional)">
                <Textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How was the handover, communication, and care while you were away?"
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setReturnBooking(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="brand" disabled={statusMut.isPending}>
                  Confirm safe return
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
