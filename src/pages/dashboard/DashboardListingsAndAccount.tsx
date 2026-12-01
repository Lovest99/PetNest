import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, ExternalLink, Printer, RefreshCw, ShieldCheck, Trash2, TrendingUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { AnimalCard, ListingStatusTimeline, PricingCard } from '@/src/components/marketplace/MarketplaceCards';
import { PaynowCheckoutDialog } from '@/src/components/payments/PaynowCheckoutDialog';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  DialogContent,
  EmptyState,
  FormField,
  ImageWithFallback,
  Input,
  Select,
  Skeleton,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import { dashboardApi, paynowApi } from '@/src/lib/api';
import { formatDateShort, formatListingStatus, formatPurposeLabel, formatUsd, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { PetListing, PricingPlan } from '@/src/types/petnest';

// ============================================================================
// MY LISTINGS (/dashboard/listings)
// ============================================================================
export function DashboardListingsPage() {
  usePageMeta('My Listings | PetNest Dashboard');
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<PetListing | null>(null);
  const [timelineTarget, setTimelineTarget] = useState<PetListing | null>(null);
  const [boostTarget, setBoostTarget] = useState<PetListing | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['my-listings'],
    queryFn: () => dashboardApi.getMyListings(),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => dashboardApi.deleteListing(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-listings'] });
      toast.success('Listing deleted.');
      setDeleteTarget(null);
    },
  });

  const items = (data?.items || []).filter((l) => (statusFilter === 'all' ? true : l.status === statusFilter));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#05384B]">My Listings</h1>
          <p className="text-sm text-[#4F6572]">Track moderation review status, boost live listings, or edit details.</p>
        </div>
        <Button asChild variant="brand"><Link to="/dashboard/listings/new">New listing</Link></Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'live', 'pending_review', 'draft', 'changes_requested', 'reserved'].map((st) => (
          <Button
            key={st}
            size="sm"
            variant={statusFilter === st ? 'navy' : 'outline'}
            onClick={() => setStatusFilter(st)}
            className="capitalize"
          >
            {st.replace('_', ' ')}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : items.length === 0 ? (
        <EmptyState
          title="No listings in this view"
          description="Create a listing using our 10-step welfare wizard to connect with adopters or buyers."
          action={<Button asChild variant="brand"><Link to="/dashboard/listings/new">List a pet</Link></Button>}
        />
      ) : (
        <div className="space-y-4">
          {items.map((l) => {
            const st = formatListingStatus(l.status);
            return (
              <Card key={l.id} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start">
                <div className="w-full sm:w-36 aspect-[4/3] sm:aspect-auto sm:h-24 rounded-lg overflow-hidden bg-[#F1F4F5] shrink-0">
                  <ImageWithFallback src={l.photos[0]} alt={l.name} className="h-full w-full" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusText tone={st.tone}>{st.label}</StatusText>
                    <span className="text-xs text-[#4F6572]">{formatPurposeLabel(l.purpose)}</span>
                    {l.featured && <StatusText tone="orange">Featured</StatusText>}
                  </div>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#05384B]">
                    {l.name} — {l.breed}
                  </h2>
                  <p className="text-xs text-[#4F6572] mt-0.5 font-mono-tabular">
                    {l.suburb}, {l.city} · {l.viewsCount} views · Updated {formatDateShort(l.updatedAt)}
                  </p>
                  {l.moderationNotes && (
                    <p className="mt-2 text-xs text-[#92400E] bg-[#FEF3C7]/60 rounded-md px-2.5 py-1.5">
                      Moderator note: {l.moderationNotes}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0 w-full sm:w-auto">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/pets/${l.slug}`}>View</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/dashboard/listings/${l.id}/edit`}>Edit</Link>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setTimelineTarget(l)}>
                    Timeline
                  </Button>
                  {l.status === 'live' && !l.featured && (
                    <Button size="sm" variant="warm" onClick={() => setBoostTarget(l)}>
                      <TrendingUp className="h-3.5 w-3.5" />
                      Boost $3
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${l.name}`}
                    className="text-[#B91C1C]"
                    onClick={() => setDeleteTarget(l)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name}?`}
        description="This permanently removes the listing from PetNest."
        confirmLabel="Delete listing"
        destructive
        loading={deleteMut.isPending}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />

      <Dialog open={Boolean(timelineTarget)} onOpenChange={(o) => !o && setTimelineTarget(null)}>
        <DialogContent title={`Status timeline — ${timelineTarget?.name}`}>
          {timelineTarget && <ListingStatusTimeline items={timelineTarget.statusTimeline} />}
        </DialogContent>
      </Dialog>

      <PaynowCheckoutDialog
        target={
          boostTarget
            ? {
                targetType: 'listing_boost',
                targetId: boostTarget.id,
                title: `7-Day Listing Boost — ${boostTarget.name}`,
                subtitle: `${boostTarget.breed} · Priority placement across PetNest Zimbabwe search`,
                amountUsd: 3,
              }
            : null
        }
        onClose={() => setBoostTarget(null)}
        onPaid={() => {
          setBoostTarget(null);
          queryClient.invalidateQueries({ queryKey: ['my-listings'] });
        }}
      />
    </div>
  );
}

// ============================================================================
// PROFILE (/dashboard/profile) & ORGANISATION (/dashboard/organisation)
// ============================================================================
export function DashboardProfilePage() {
  usePageMeta('Profile Settings | PetNest');
  const { user, setUser } = useAppStore();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    city: user?.city || 'Harare',
    suburb: user?.suburb || '',
    countryCode: user?.countryCode || '+263',
    phone: user?.phone || '',
  });

  const mut = useMutation({
    mutationFn: () => dashboardApi.updateProfile(form),
    onSuccess: (res) => {
      setUser(res.user);
      toast.success('Profile updated.');
    },
    onError: (err: any) => toast.error(err?.message || 'Update failed.'),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Personal Profile</h1>
      <Card className="p-6">
        <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
          <FormField label="Full name" required>
            <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="City" required>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </FormField>
            <FormField label="Suburb (publicly displayed only at suburb level)">
              <Input value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })} />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Code">
              <Input value={form.countryCode} onChange={(e) => setForm({ ...form, countryCode: e.target.value })} />
            </FormField>
            <div className="col-span-2">
              <FormField label="Mobile number">
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </FormField>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving...' : 'Save profile'}</Button>
            {!user?.phoneVerified && <Button asChild variant="outline" size="sm"><Link to="/verify-phone">Verify phone</Link></Button>}
            {!user?.emailVerified && <Button asChild variant="outline" size="sm"><Link to="/verify-email">Verify email</Link></Button>}
          </div>
        </form>
      </Card>
    </div>
  );
}

export function DashboardOrganisationPage() {
  usePageMeta('Organisation Profile | PetNest');
  const { user, setUser } = useAppStore();
  const org = user?.organisation;
  const [form, setForm] = useState({
    type: org?.type || (user?.roles.includes('shelter') ? 'shelter' : user?.roles.includes('provider') ? 'provider' : 'breeder'),
    name: org?.name || '',
    tagline: org?.tagline || '',
    bio: org?.bio || '',
    city: org?.city || user?.city || 'Harare',
    suburb: org?.suburb || user?.suburb || '',
    registrationNumber: org?.registrationNumber || '',
    breedsInput: (org?.breedsKept || []).join(', '),
    adoptionInstructions: org?.adoptionInstructions || '',
    urgentNeeds: org?.urgentNeeds || '',
    whatsappNumber: org?.whatsappNumber || `${user?.countryCode || '+263'}${user?.phone || ''}`,
  });

  const mut = useMutation({
    mutationFn: () =>
      dashboardApi.updateOrganisation({
        ...form,
        breedsKept: form.breedsInput.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    onSuccess: (res) => {
      setUser(res.user);
      toast.success('Organisation profile saved.');
    },
    onError: (err: any) => toast.error(err?.message || 'Could not update organisation.'),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Organisation Profile</h1>
        <p className="text-sm text-[#4F6572]">Manage your public breeder kennel, animal shelter, or service provider directory page.</p>
      </div>
      <Card className="p-6">
        <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
          <FormField label="Organisation type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as any })}>
              <option value="breeder">Responsible Breeder / Kennel</option>
              <option value="shelter">Animal Shelter / Sanctuary</option>
              <option value="provider">Pet Service Provider</option>
            </Select>
          </FormField>
          <FormField label="Organisation name" required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </FormField>
          <FormField label="Tagline">
            <Input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></FormField>
            <FormField label="Suburb"><Input value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })} /></FormField>
          </div>
          <FormField label="Registration number (ZKC / PVO / CVSZ)">
            <Input value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} />
          </FormField>
          {form.type === 'breeder' && (
            <FormField label="Breeds kept (comma-separated)">
              <Input value={form.breedsInput} onChange={(e) => setForm({ ...form, breedsInput: e.target.value })} />
            </FormField>
          )}
          {form.type === 'shelter' && (
            <>
              <FormField label="Adoption instructions">
                <Textarea value={form.adoptionInstructions} onChange={(e) => setForm({ ...form, adoptionInstructions: e.target.value })} />
              </FormField>
              <FormField label="Current urgent needs">
                <Textarea value={form.urgentNeeds} onChange={(e) => setForm({ ...form, urgentNeeds: e.target.value })} />
              </FormField>
            </>
          )}
          <FormField label="WhatsApp / Public enquiry number">
            <Input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} />
          </FormField>
          <FormField label="Biography">
            <Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </FormField>
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving...' : 'Save organisation'}</Button>
        </form>
      </Card>
    </div>
  );
}

// ============================================================================
// VERIFICATION (/dashboard/verification)
// ============================================================================
export function DashboardVerificationPage() {
  usePageMeta('Account Verification | PetNest');
  const queryClient = useQueryClient();
  const { setUser } = useAppStore();
  const [type, setType] = useState('adopter_id');
  const [documentType, setDocumentType] = useState('Zimbabwe National ID');
  const [fileName, setFileName] = useState('');
  const [notes, setNotes] = useState('');

  const { data } = useQuery({
    queryKey: ['my-verifications'],
    queryFn: () => dashboardApi.getVerifications(),
  });

  const mut = useMutation({
    mutationFn: () => dashboardApi.submitVerification({ type, documentType, documentFileName: fileName, notes }),
    onSuccess: (res) => {
      setUser(res.user);
      queryClient.invalidateQueries({ queryKey: ['my-verifications'] });
      toast.success('Verification documents submitted to private Trust & Safety queue.');
      setFileName('');
      setNotes('');
    },
    onError: (err: any) => toast.error(err?.message || 'Submission failed.'),
  });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Identity & Organisation Verification</h1>
        <p className="mt-1 text-sm text-[#4F6572]">
          Uploaded files are stored in restricted verification storage and are never published to public URLs.
        </p>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-semibold text-[#05384B]">Submit verification document</h2>
          <StatusText tone={data?.status === 'verified' ? 'emerald' : data?.status === 'pending' ? 'amber' : 'muted'}>
            Current status: {data?.status || 'unverified'}
          </StatusText>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Verification badge requested">
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="adopter_id">ID Verified Adopter / Temporary Caregiver</option>
                <option value="breeder">Verified Breeder</option>
                <option value="shelter">Verified Animal Shelter</option>
                <option value="provider">Verified Pet Service Provider</option>
              </Select>
            </FormField>
            <FormField label="Document type">
              <Select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                <option>Zimbabwe National ID</option>
                <option>Passport</option>
                <option>ZKC Kennel Certificate</option>
                <option>PVO Charity Registration</option>
                <option>CVSZ Veterinary Council Registration</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Select document file" required>
            <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--petnest-border-strong)] bg-[#FAF9F6] px-4 py-6 text-sm text-[#05384B] cursor-pointer transition-colors hover:border-[#EA580C] hover:bg-[#FFF3E8]/50">
              <Upload className="h-4 w-4 text-[#EA580C]" />
              <span>{fileName || 'Choose PDF, JPG, or PNG file'}</span>
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => setFileName(e.target.files?.[0]?.name || '')}
              />
            </label>
          </FormField>

          <FormField label="Notes for reviewers (optional)">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any helpful registration context..." />
          </FormField>

          <Button type="submit" disabled={mut.isPending || !fileName}>
            <ShieldCheck className="h-4 w-4" />
            {mut.isPending ? 'Uploading...' : 'Submit for review'}
          </Button>
        </form>
      </Card>

      {data && data.items.length > 0 && (
        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#05384B] mb-3">Submission history</h2>
          <div className="divide-y divide-[#E6ECEE]">
            {data.items.map((v) => (
              <div key={v.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium text-[#05384B]">{v.documentType}</p>
                  <p className="font-mono-tabular text-xs text-[#4F6572]">
                    Vault ref: {v.documentReferenceId} · Submitted {formatDateShort(v.submittedAt)}
                  </p>
                  {v.reviewNotes && <p className="text-xs text-[#4F6572] mt-1">Reviewer: {v.reviewNotes}</p>}
                </div>
                <StatusText tone={v.status === 'verified' ? 'emerald' : v.status === 'rejected' ? 'crimson' : 'amber'}>
                  {v.status}
                </StatusText>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

// ============================================================================
// FAVOURITES (/dashboard/favourites) & SAVED SEARCHES (/dashboard/saved-searches)
// ============================================================================
export function DashboardFavouritesPage() {
  usePageMeta('Saved Favourites | PetNest');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['favourites'], queryFn: () => dashboardApi.getFavourites() });
  const toggleMut = useMutation({
    mutationFn: (id: string) => dashboardApi.toggleFavourite(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favourites'] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Saved Favourites</h1>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No saved pets yet"
          description="Tap the heart icon on any pet listing to compare and revisit later."
          action={<Button asChild variant="brand"><Link to="/pets">Browse pets</Link></Button>}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.items.map((pet) => (
            <AnimalCard key={pet.id} listing={pet} isSaved onToggleSave={(id) => toggleMut.mutate(id)} />
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardSavedSearchesPage() {
  usePageMeta('Saved Searches | PetNest');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['saved-searches'], queryFn: () => dashboardApi.getSavedSearches() });
  const delMut = useMutation({
    mutationFn: (id: string) => dashboardApi.deleteSavedSearch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-searches'] });
      toast.success('Saved search removed.');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Saved Searches</h1>
        <Button asChild variant="outline" size="sm"><Link to="/pets">Create from Search</Link></Button>
      </div>
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No saved searches" description="Save any filter combination on /pets to receive alerts when matching animals are listed." />
      ) : (
        <div className="space-y-3">
          {data.items.map((s) => (
            <Card key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-[#05384B]">{s.label}</p>
                <p className="text-xs text-[#4F6572] mt-0.5">
                  Alerts: {s.alertFrequency} · Saved {formatDateShort(s.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link to={`/pets?${s.queryString}`}>
                    Run search <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete saved search ${s.label}`}
                  className="text-[#B91C1C]"
                  onClick={() => delMut.mutate(s.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUBSCRIPTION, PAYMENTS, RECEIPTS, SETTINGS, NOTIFICATIONS
// ============================================================================
export function DashboardSubscriptionPage() {
  usePageMeta('Subscription & Plans | PetNest');
  const queryClient = useQueryClient();
  const [promoCode, setPromoCode] = useState('');
  const [checkoutPlan, setCheckoutPlan] = useState<PricingPlan | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ['subscriptions'], queryFn: () => dashboardApi.getSubscriptions() });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Subscription & Plans</h1>
        <p className="text-sm text-[#4F6572]">
          Current plan: <strong className="text-[#05384B]">{data?.currentPlan.name}</strong>
          {data?.foundingMember && ' · Permanent Founding Member badge active'}
        </p>
      </div>
      <Card className="p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <FormField label="Promo / Founding Member code" hint="Use FOUNDING100 on Breeder Pro or Provider Pro for 3 months free.">
            <Input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="FOUNDING100" />
          </FormField>
        </div>
      </Card>
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data?.plans.map((p) => (
            <PricingCard
              key={p.code}
              plan={p}
              currentPlanCode={data.currentPlan.code}
              onSelect={(plan) => setCheckoutPlan(plan)}
            />
          ))}
        </div>
      )}

      <PaynowCheckoutDialog
        target={
          checkoutPlan
            ? {
                targetType: 'subscription',
                targetId: checkoutPlan.code,
                title: checkoutPlan.name,
                subtitle: `${checkoutPlan.billingLabel} · ${checkoutPlan.validityNote}`,
                amountUsd: checkoutPlan.priceUsd,
                allowPromoCode: checkoutPlan.priceUsd > 0,
                initialPromoCode: promoCode,
              }
            : null
        }
        onClose={() => setCheckoutPlan(null)}
        onPaid={() => {
          setCheckoutPlan(null);
          queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
        }}
      />
    </div>
  );
}

export function DashboardPaymentsPage({ mode = 'payments' }: { mode?: 'payments' | 'receipts' }) {
  usePageMeta(mode === 'receipts' ? 'Receipts | PetNest' : 'Payments | PetNest');
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { setUser } = useAppStore();
  const { data, isLoading } = useQuery({ queryKey: ['payments'], queryFn: () => dashboardApi.getPayments() });
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const checkStatusMut = useMutation({
    mutationFn: (idOrRef: string) => {
      setVerifyingId(idOrRef);
      return paynowApi.checkStatus(idOrRef);
    },
    onSuccess: (res) => {
      if (res.user) setUser(res.user);
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['holiday-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['my-listings'] });
      if (res.paid) {
        toast.success(`Paynow payment confirmed · Receipt ${res.payment.receiptNumber}`);
      } else {
        toast.info(`Paynow status: ${res.gatewayStatus || res.payment.status}`);
      }
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to verify Paynow status right now.'),
    onSettled: () => setVerifyingId(null),
  });

  // Automatically verify when redirected back from Paynow Web Checkout (?paynow_ref=...)
  useEffect(() => {
    const paynowRef = searchParams.get('paynow_ref');
    if (paynowRef) {
      checkStatusMut.mutate(paynowRef);
      const next = new URLSearchParams(searchParams);
      next.delete('paynow_ref');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#05384B]">
            {mode === 'receipts' ? 'Official Receipts' : 'Payment History'}
          </h1>
          <p className="text-sm text-[#4F6572]">
            All USD Paynow Zimbabwe billing records for plans, holiday pet care stays, and listing boosts.
          </p>
        </div>
        {mode === 'receipts' && (
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print receipts
          </Button>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No payment records yet" description="Your Paynow receipts will appear here whenever you activate a paid plan, holiday stay, or listing boost." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
              <tr>
                <th className="px-4 py-3 font-medium">Receipt #</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium text-right">Amount</th>
                <th className="px-4 py-3 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECEE]">
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-mono-tabular text-xs font-medium text-[#05384B]">{p.receiptNumber}</p>
                    {p.paynowReference && (
                      <p className="font-mono-tabular text-[11px] text-[#6B818E]">Paynow: {p.paynowReference}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#0B2532]">{p.description}</td>
                  <td className="px-4 py-3 text-[#4F6572] whitespace-nowrap">{p.method}</td>
                  <td className="px-4 py-3 font-mono-tabular text-xs text-[#4F6572] whitespace-nowrap">{formatDateShort(p.createdAt)}</td>
                  <td className="px-4 py-3 font-mono-tabular font-semibold text-right text-[#05384B] whitespace-nowrap">{formatUsd(p.amountUsd, '$0')}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <StatusText tone={p.status === 'paid' ? 'emerald' : p.status === 'failed' || p.status === 'cancelled' ? 'crimson' : 'amber'}>
                        {p.status}
                      </StatusText>
                      {p.status === 'pending' && p.gateway === 'paynow' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={verifyingId === p.id}
                          onClick={() => checkStatusMut.mutate(p.id)}
                        >
                          <RefreshCw className={`h-3 w-3 ${verifyingId === p.id ? 'animate-spin' : ''}`} />
                          Check
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

export function DashboardSettingsPage() {
  usePageMeta('Account Settings | PetNest');
  const { user, setUser } = useAppStore();
  const [prefs, setPrefs] = useState(
    user?.notificationPrefs || { emailMessages: true, smsAlerts: true, savedSearchAlerts: true, tempCareReminders: true }
  );

  const mut = useMutation({
    mutationFn: () => dashboardApi.updateSettings({ notificationPrefs: prefs }),
    onSuccess: (res) => {
      setUser(res.user);
      toast.success('Notification settings saved.');
    },
  });

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Account & Notification Settings</h1>
      <Card className="p-6 space-y-4">
        {[
          { key: 'emailMessages', label: 'Email notifications for new inbox messages' },
          { key: 'smsAlerts', label: 'SMS alerts for urgent enquiries and verification updates' },
          { key: 'savedSearchAlerts', label: 'Saved search match alerts' },
          { key: 'tempCareReminders', label: 'Temporary Care halfway & 2-day return reminders' },
        ].map((item) => (
          <label key={item.key} className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E6ECEE] last:border-0 cursor-pointer">
            <span className="text-sm text-[#0B2532]">{item.label}</span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#EA580C] shrink-0"
              checked={(prefs as any)[item.key]}
              onChange={(e) => setPrefs({ ...prefs, [item.key]: e.target.checked })}
            />
          </label>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/onboarding/roles">Manage account roles</Link>
          </Button>
          <Button onClick={() => mut.mutate()} disabled={mut.isPending}>
            {mut.isPending ? 'Saving...' : 'Save preferences'}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function DashboardNotificationsPage() {
  usePageMeta('Notifications | PetNest');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['notifications'], queryFn: () => dashboardApi.getNotifications() });
  const readAll = useMutation({
    mutationFn: () => dashboardApi.markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All notifications marked as read.');
    },
  });

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Notifications</h1>
        <Button variant="outline" size="sm" onClick={() => readAll.mutate()} disabled={readAll.isPending}>
          <CheckCheck className="h-4 w-4" /> Mark all read
        </Button>
      </div>
      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="You’re all caught up" description="Updates about messages, listings, applications, and temporary care appear here." />
      ) : (
        <Card className="divide-y divide-[#E6ECEE]">
          {data.items.map((n) => (
            <div key={n.id} className="p-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <Bell className={n.read ? 'h-4 w-4 text-[#8396A2] mt-1 shrink-0' : 'h-4 w-4 text-[#EA580C] mt-1 shrink-0'} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#05384B]">{n.title}</p>
                  <p className="text-xs text-[#4F6572] mt-0.5">{n.body}</p>
                  <p className="font-mono-tabular text-[11px] text-[#6B818E] mt-1">{formatDateShort(n.createdAt)}</p>
                </div>
              </div>
              {n.link && (
                <Button asChild size="sm" variant="ghost" className="shrink-0">
                  <Link to={n.link}>Open</Link>
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
