import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar,
  Check,
  ExternalLink,
  FileText,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { ZimbabweLocationView } from '@/src/components/marketplace/LocationView';
import {
  AnimalCard,
  HealthTimeline,
  ImageGallery,
  SafetyBanner,
  VerificationBadge,
} from '@/src/components/marketplace/MarketplaceCards';
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  ErrorState,
  FormField,
  Input,
  Select,
  Skeleton,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import { ApiError, dashboardApi, marketplaceApi } from '@/src/lib/api';
import {
  formatAgeWeeks,
  formatDateShort,
  formatListingStatus,
  formatPurposeLabel,
  formatUsd,
  usePageMeta,
} from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

export function AnimalProfilePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);

  const [msgOpen, setMsgOpen] = useState(false);
  const [msgBody, setMsgBody] = useState('');
  const [applyOpen, setApplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [signedFileName, setSignedFileName] = useState('');

  const [appForm, setAppForm] = useState({
    homeType: 'Standalone house with garden',
    fencingDetails: '',
    existingPets: '',
    childrenInHome: '',
    hoursAloneDaily: '2–4 hours',
    petExperience: '',
    referenceName: '',
    referencePhone: '',
    additionalNotes: '',
  });

  const [reportForm, setReportForm] = useState({
    category: 'scam_deposit',
    details: '',
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['listing', slug],
    queryFn: () => marketplaceApi.getListing(slug),
    enabled: Boolean(slug),
  });

  const listing = data?.listing;
  const ownerSummary = data?.ownerSummary;

  usePageMeta(
    listing ? `${listing.name} (${listing.breed}) in ${listing.suburb}, ${listing.city} | PetNest` : 'Animal Profile | PetNest',
    listing?.summary
  );

  const { data: favData } = useQuery({
    queryKey: ['favourites'],
    queryFn: () => dashboardApi.getFavourites(),
    enabled: Boolean(user),
  });

  const toggleFav = useMutation({
    mutationFn: (id: string) => dashboardApi.toggleFavourite(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['favourites'] });
      toast.success(res.saved ? 'Saved to favourites' : 'Removed from favourites');
    },
  });

  const startThread = useMutation({
    mutationFn: () => dashboardApi.startThread({ listingId: listing!.id, body: msgBody }),
    onSuccess: (res) => {
      toast.success('Enquiry sent. Opening your PetNest inbox.');
      setMsgOpen(false);
      setMsgBody('');
      navigate(`/dashboard/inbox/${res.thread.id}`);
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to send message.'),
  });

  const submitApp = useMutation({
    mutationFn: () => dashboardApi.submitApplication({ listingId: listing!.id, ...appForm }),
    onSuccess: () => {
      toast.success('Adoption application submitted.');
      setApplyOpen(false);
      navigate('/dashboard/applications');
    },
    onError: (err: any) => toast.error(err?.message || 'Could not submit application.'),
  });

  const submitReport = useMutation({
    mutationFn: () =>
      marketplaceApi.submitReport({
        targetType: 'listing',
        targetId: listing!.id,
        targetLabel: `${listing!.name} (${listing!.breed})`,
        category: reportForm.category,
        details: reportForm.details,
      }),
    onSuccess: () => {
      toast.success('Report received by PetNest Trust & Safety.');
      setReportOpen(false);
      setReportForm({ category: 'scam_deposit', details: '' });
    },
    onError: (err: any) => toast.error(err?.message || 'Could not submit report.'),
  });

  const tempCareMut = useMutation({
    mutationFn: (payload: { action: string; signedDocumentRef?: string }) =>
      dashboardApi.tempCareAction(listing!.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['listing', slug] });
      toast.success('Temporary Care workflow updated.');
    },
    onError: (err: any) => toast.error(err instanceof ApiError ? err.message : 'Unable to update Temporary Care.'),
  });

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${listing?.name} on PetNest`, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Listing link copied to clipboard.');
    } catch {
      toast.info('Copy this page URL from your browser address bar to share.');
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <Skeleton className="aspect-[4/3] w-full" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="lg:col-span-5 space-y-4">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Listing unavailable"
          message={(error as Error)?.message || 'This animal profile could not be found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const statusInfo = formatListingStatus(listing.status);
  const isSaved = (favData?.ids || []).includes(listing.id);
  const priceLabel =
    listing.purpose === 'sale'
      ? formatUsd(listing.priceUsd)
      : listing.purpose === 'temporary_care'
        ? 'Temporary Care'
        : listing.adoptionFeeUsd
          ? `${formatUsd(listing.adoptionFeeUsd)} adoption fee`
          : 'Free adoption';

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 pb-24 lg:pb-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-[#4F6572]">
        <Link to="/" className="hover:text-[#05384B]">Home</Link>
        <span>/</span>
        <Link to="/pets" className="hover:text-[#05384B]">Pets</Link>
        <span>/</span>
        <span className="text-[#05384B] font-medium truncate">{listing.name}</span>
      </nav>

      {/* Persistent Safety Reminder */}
      <SafetyBanner className="mb-6" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Gallery, Story, Health, Compatibility, Temporary Care */}
        <div className="lg:col-span-7 space-y-6">
          <ImageGallery images={listing.photos} alt={`${listing.name} — ${listing.breed}`} />

          {listing.videoUrl && (
            <Card className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#05384B]">External video link</p>
                <p className="text-xs text-[#4F6572]">Opens on YouTube or TikTok to save your mobile data.</p>
              </div>
              <Button asChild variant="outline" size="sm">
                <a href={listing.videoUrl} target="_blank" rel="noopener noreferrer">
                  Watch video <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            </Card>
          )}

          {/* Description & Overview */}
          <Card className="p-6">
            <h2 className="font-display text-2xl font-semibold text-[#05384B]">About {listing.name}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#244251] whitespace-pre-line">
              {listing.description || listing.summary}
            </p>

            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#E6ECEE] pt-5 text-sm">
              <div>
                <dt className="text-xs text-[#4F6572]">Species</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">{listing.species}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Breed</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">{listing.breed}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Age</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">{formatAgeWeeks(listing.ageWeeks)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Sex & Size</dt>
                <dd className="mt-0.5 font-medium text-[#05384B] capitalize">
                  {listing.sex} · {listing.size}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Colour</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">{listing.colour}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Sterilised</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">{listing.health.sterilised ? 'Yes' : 'Not yet'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Microchipped</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">
                  {listing.health.microchipped ? listing.health.microchipNumber || 'Yes' : 'Not microchipped'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4F6572]">Suburb</dt>
                <dd className="mt-0.5 font-medium text-[#05384B]">
                  {listing.suburb}, {listing.city}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Graphical Zimbabwe Suburb Location View */}
          <ZimbabweLocationView
            mode="listing"
            activeCity={listing.city}
            activeSuburb={listing.suburb}
            distanceKm={listing.distanceKm}
          />

          {/* Temperament & Compatibility */}
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">Temperament & home suitability</h2>
            {listing.temperamentTags.length > 0 && (
              <p className="mt-2 text-sm text-[#244251]">
                <span className="text-[#4F6572]">Traits: </span>
                {listing.temperamentTags.join(' · ')}
              </p>
            )}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                { label: 'Good with children', ok: listing.compatibility.goodWithChildren },
                { label: 'Good with other dogs', ok: listing.compatibility.goodWithDogs },
                { label: 'Good with cats', ok: listing.compatibility.goodWithCats },
                { label: 'Apartment suitable', ok: listing.compatibility.apartmentSuitable },
                { label: 'Requires securely fenced yard', ok: listing.compatibility.requiresFencedYard },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-[#0B2532]">
                  {item.ok ? (
                    <Check className="h-4 w-4 text-[#157347] shrink-0" />
                  ) : (
                    <X className="h-4 w-4 text-[#8396A2] shrink-0" />
                  )}
                  <span className={item.ok ? '' : 'text-[#4F6572]'}>{item.label}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Health & Vaccination Timeline */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#05384B]">Health & vaccination timeline</h2>
              <StatusText tone={listing.health.vaccinated ? 'emerald' : 'amber'}>
                {listing.health.vaccinated ? 'Vaccinations recorded' : 'Verify with vet'}
              </StatusText>
            </div>
            <p className="mt-2.5 text-sm text-[#244251]">
              <strong className="font-medium text-[#05384B]">Known conditions / vet notes:</strong>{' '}
              {listing.health.knownConditions}
            </p>
            <div className="mt-5">
              <HealthTimeline records={listing.health.records} />
            </div>
          </Card>

          {/* Temporary Care MVP Workflow Panel */}
          {listing.purpose === 'temporary_care' && listing.tempCare && (
            <Card className="p-6 border-[#BCE0EC] bg-[#F5FAFC]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-[#05384B]">
                  Temporary Care Details (Basic MVP)
                </h2>
                <StatusText tone={listing.tempCare.agreementStatus === 'overdue' ? 'crimson' : 'emerald'}>
                  Status: {listing.tempCare.agreementStatus.replace('_', ' ')}
                </StatusText>
              </div>
              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#4F6572]">Care period</dt>
                  <dd className="mt-0.5 font-medium text-[#05384B] inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#0A5C75]" />
                    {listing.tempCare.startDate} to {listing.tempCare.returnDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4F6572]">Caregiver requirement</dt>
                  <dd className="mt-0.5 font-medium text-[#05384B]">
                    {listing.tempCare.requireIdVerifiedCaregiver ? 'ID-Verified Caregiver required' : 'Verified phone account'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4F6572]">Food & veterinary costs</dt>
                  <dd className="mt-0.5 text-[#0B2532] capitalize">
                    Food: {listing.tempCare.foodCostResponsibility} · Vet: {listing.tempCare.vetCostResponsibility}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4F6572]">Emergency contact</dt>
                  <dd className="mt-0.5 text-[#0B2532]">
                    {user ? `${listing.tempCare.emergencyContactName} (${listing.tempCare.emergencyContactPhone})` : 'Visible to signed-in ID-verified caregivers'}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-sm text-[#244251]">
                <strong className="font-medium text-[#05384B]">Care routine:</strong> {listing.tempCare.careNeeds}
              </p>

              {/* Agreement & Return Controls */}
              <div className="mt-5 pt-4 border-t border-[#D3E8EF] space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="navy"
                    onClick={() => {
                      if (!user) return navigate('/login');
                      tempCareMut.mutate({ action: 'generate' });
                    }}
                  >
                    <FileText className="h-4 w-4" />
                    Generate care agreement
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!user) return navigate('/login');
                      tempCareMut.mutate({ action: 'trigger_reminders' });
                    }}
                  >
                    Queue halfway & 2-day reminders
                  </Button>
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => {
                      if (!user) return navigate('/login');
                      tempCareMut.mutate({ action: 'confirm_return' });
                    }}
                  >
                    Confirm safe return
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-[#B91C1C]"
                    onClick={() => {
                      if (!user) return navigate('/login');
                      tempCareMut.mutate({ action: 'flag_overdue' });
                    }}
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Alert moderators (Overdue)
                  </Button>
                </div>

                {user && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={signedFileName}
                      onChange={(e) => setSignedFileName(e.target.value)}
                      placeholder="Upload signed agreement filename (e.g. koda-care-signed.pdf)"
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => tempCareMut.mutate({ action: 'upload_signed', signedDocumentRef: signedFileName })}
                      disabled={!signedFileName.trim()}
                    >
                      Record signed upload
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Right Column: Sticky Purchase/Adoption Module & Lister Profile */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          <Card className="p-6 border-t-2 border-t-[#EA580C]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0A5C75]">{formatPurposeLabel(listing.purpose)}</span>
              <StatusText tone={statusInfo.tone}>{statusInfo.label}</StatusText>
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold text-[#05384B]">{listing.name}</h1>
            <p className="text-base text-[#4F6572]">
              {listing.breed} · {formatAgeWeeks(listing.ageWeeks)} · <span className="capitalize">{listing.sex}</span>
            </p>

            <div className="mt-4 flex items-baseline justify-between border-y border-[#E6ECEE] py-4">
              <span className="font-mono-tabular text-2xl font-semibold text-[#05384B]">{priceLabel}</span>
              <span className="inline-flex items-center gap-1 text-xs text-[#4F6572]">
                <MapPin className="h-3.5 w-3.5 text-[#0A5C75]" />
                {listing.suburb}, {listing.city} (suburb only)
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              {(listing.purpose === 'adoption' || listing.purpose === 'rehoming') && (
                <Button
                  size="lg"
                  variant="brand"
                  className="w-full"
                  onClick={() => {
                    if (!user) {
                      toast.info('Log in or sign up to submit an adoption application.');
                      navigate(`/login?next=${encodeURIComponent(`/pets/${listing.slug}`)}`);
                      return;
                    }
                    setApplyOpen(true);
                  }}
                >
                  Apply to adopt {listing.name}
                </Button>
              )}

              <Button
                size="lg"
                variant={listing.purpose === 'sale' || listing.purpose === 'temporary_care' ? 'brand' : 'navy'}
                className="w-full"
                onClick={() => {
                  if (!user) {
                    toast.info('Log in to message the lister safely inside PetNest.');
                    navigate(`/login?next=${encodeURIComponent(`/pets/${listing.slug}`)}`);
                    return;
                  }
                  setMsgOpen(true);
                }}
              >
                <MessageSquare className="h-4 w-4" />
                Message {ownerSummary?.name || listing.ownerName}
              </Button>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!user) return navigate('/login');
                    toggleFav.mutate(listing.id);
                  }}
                >
                  <Heart className={isSaved ? 'h-4 w-4 fill-[#EA580C] text-[#EA580C]' : 'h-4 w-4'} />
                  {isSaved ? 'Saved' : 'Save'}
                </Button>
                <Button variant="outline" size="sm" onClick={handleShare}>
                  <Share2 className="h-4 w-4" />
                  Share
                </Button>
                <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
                  <Flag className="h-4 w-4" />
                  Report
                </Button>
              </div>
            </div>
          </Card>

          {/* Lister / Breeder / Shelter Profile Card */}
          {ownerSummary && (
            <Card className="p-5">
              <p className="text-xs font-medium text-[#4F6572] capitalize">Listed by {ownerSummary.type}</p>
              <div className="mt-1.5 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#05384B]">{ownerSummary.name}</h3>
                  <p className="text-xs text-[#4F6572] mt-0.5">
                    {ownerSummary.suburb}, {ownerSummary.city} · Member since {formatDateShort(ownerSummary.memberSince)}
                  </p>
                </div>
                <ShieldCheck className={ownerSummary.verified ? 'h-5 w-5 text-[#157347] shrink-0' : 'h-5 w-5 text-[#8396A2] shrink-0'} />
              </div>
              <div className="mt-3">
                <VerificationBadge
                  verified={ownerSummary.verified}
                  label={ownerSummary.verificationLabel}
                  foundingMember={ownerSummary.foundingMember}
                />
              </div>
              {ownerSummary.registrationNumber && (
                <p className="mt-2 font-mono-tabular text-xs text-[#4F6572]">
                  Reg ref: {ownerSummary.registrationNumber}
                </p>
              )}
              {ownerSummary.slug && (
                <div className="mt-4">
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link to={ownerSummary.type === 'shelter' ? `/shelters/${ownerSummary.slug}` : `/breeders/${ownerSummary.slug}`}>
                      View full {ownerSummary.type} profile
                    </Link>
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      {/* Similar Animals */}
      {data?.similar && data.similar.length > 0 && (
        <section className="mt-14 pt-8 border-t border-[var(--petnest-border)]">
          <h2 className="font-display text-2xl font-semibold text-[#05384B] mb-5">Similar pets in Zimbabwe</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.similar.map((pet) => (
              <AnimalCard key={pet.id} listing={pet} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Enquiry Bar (<= 64px height, respecting 15% cap) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[var(--petnest-border)] bg-white/95 backdrop-blur-sm px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(3,38,53,0.06)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono-tabular text-sm font-semibold text-[#05384B] truncate">{priceLabel}</p>
          <p className="text-[11px] text-[#4F6572] truncate">{listing.suburb}, {listing.city}</p>
        </div>
        <Button
          size="sm"
          variant="brand"
          className="shrink-0"
          onClick={() => {
            if (!user) return navigate(`/login?next=${encodeURIComponent(`/pets/${listing.slug}`)}`);
            setMsgOpen(true);
          }}
        >
          <MessageSquare className="h-4 w-4" />
          Enquire now
        </Button>
      </div>

      {/* Message Dialog */}
      <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
        <DialogContent title={`Message ${ownerSummary?.name || listing.ownerName}`} description={`Regarding ${listing.name} (${listing.breed})`}>
          <SafetyBanner className="mb-4" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startThread.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Your message" required>
              <Textarea
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Introduce your household and ask to arrange an in-person viewing..."
                required
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setMsgOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={startThread.isPending || msgBody.trim().length < 2}>
                {startThread.isPending ? 'Sending...' : 'Send message'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Adoption Application Dialog */}
      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent
          title={`Adoption Application — ${listing.name}`}
          description="Help the shelter or owner confirm a safe, lasting home match."
          className="max-w-xl"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitApp.mutate();
            }}
            className="space-y-3.5"
          >
            <FormField label="Home type" required>
              <Select value={appForm.homeType} onChange={(e) => setAppForm({ ...appForm, homeType: e.target.value })}>
                <option value="Standalone house with garden">Standalone house with garden</option>
                <option value="Cluster / townhouse with walled courtyard">Cluster / townhouse with walled courtyard</option>
                <option value="Apartment / flat">Apartment / flat</option>
                <option value="Smallholding / plot">Smallholding / plot</option>
              </Select>
            </FormField>
            <FormField label="Fencing / walling security" required>
              <Input
                value={appForm.fencingDetails}
                onChange={(e) => setAppForm({ ...appForm, fencingDetails: e.target.value })}
                placeholder="e.g. 2m durawall with lockable steel gate"
                required
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Existing pets">
                <Input
                  value={appForm.existingPets}
                  onChange={(e) => setAppForm({ ...appForm, existingPets: e.target.value })}
                  placeholder="Species, ages, sterilised?"
                />
              </FormField>
              <FormField label="Children in home">
                <Input
                  value={appForm.childrenInHome}
                  onChange={(e) => setAppForm({ ...appForm, childrenInHome: e.target.value })}
                  placeholder="Ages or None"
                />
              </FormField>
            </div>
            <FormField label="Typical hours pet will be alone daily" required>
              <Input
                value={appForm.hoursAloneDaily}
                onChange={(e) => setAppForm({ ...appForm, hoursAloneDaily: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Previous pet ownership experience">
              <Textarea
                value={appForm.petExperience}
                onChange={(e) => setAppForm({ ...appForm, petExperience: e.target.value })}
                placeholder="Share your experience caring for dogs, cats, or similar species."
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Veterinary or personal reference name" required>
                <Input
                  value={appForm.referenceName}
                  onChange={(e) => setAppForm({ ...appForm, referenceName: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Reference phone (+263)" required>
                <Input
                  value={appForm.referencePhone}
                  onChange={(e) => setAppForm({ ...appForm, referencePhone: e.target.value })}
                  placeholder="+263..."
                  required
                />
              </FormField>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitApp.isPending}>
                {submitApp.isPending ? 'Submitting...' : 'Submit application'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Report Listing Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent title="Report this listing" description="All animal welfare and scam reports are reviewed by PetNest Trust & Safety.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReport.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Reason" required>
              <Select
                value={reportForm.category}
                onChange={(e) => setReportForm({ ...reportForm, category: e.target.value })}
              >
                <option value="scam_deposit">Asked for upfront deposit before viewing</option>
                <option value="animal_welfare">Animal welfare concern</option>
                <option value="underage_pet">Animal appears younger than 8 weeks</option>
                <option value="misrepresentation">Suspected fake photos or wrong details</option>
              </Select>
            </FormField>
            <FormField label="Details" required>
              <Textarea
                value={reportForm.details}
                onChange={(e) => setReportForm({ ...reportForm, details: e.target.value })}
                placeholder="Describe what happened so moderators can act promptly..."
                required
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={submitReport.isPending}>
                {submitReport.isPending ? 'Submitting...' : 'Submit report'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
