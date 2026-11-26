import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Clock, MapPin, MessageSquare, Phone } from 'lucide-react';
import { toast } from 'sonner';
import {
  AnimalCard,
  BreederCard,
  ImageGallery,
  ProviderCard,
  SafetyBanner,
  ShelterCard,
  VerificationBadge,
} from '@/src/components/marketplace/MarketplaceCards';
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
import { dashboardApi, marketplaceApi } from '@/src/lib/api';
import { buildWhatsappUrl, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

// ============================================================================
// BREEDERS DIRECTORY (/breeders) & PROFILE (/breeders/:slug)
// ============================================================================
export function BreedersDirectoryPage() {
  usePageMeta('Verified Breeders Directory in Zimbabwe | PetNest');
  const [params, setParams] = useSearchParams();

  const { data: catalogues } = useQuery({ queryKey: ['catalogues'], queryFn: () => marketplaceApi.getCatalogues() });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['breeders', params.toString()],
    queryFn: () => marketplaceApi.getBreeders(params),
  });

  const setFilter = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k);
    else next.set(k, v);
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="border-b border-[var(--petnest-border)] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
          Responsible Breeders in <span className="text-gradient-editorial">Zimbabwe</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4F6572]">
          Browse breeders who uphold PetNest’s Breeder Code — transparent health testing, minimum 8-week weaning, and
          in-person family viewings.
        </p>
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <FormField label="Search kennel or breed">
          <Input
            value={params.get('q') || ''}
            onChange={(e) => setFilter('q', e.target.value)}
            placeholder="e.g. Ridgeback, Borrowdale"
          />
        </FormField>
        <FormField label="City">
          <Select value={params.get('city') || ''} onChange={(e) => setFilter('city', e.target.value)}>
            <option value="">All Zimbabwe</option>
            {catalogues?.cities.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </Select>
        </FormField>
        <label className="flex items-center gap-2 text-sm min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C]"
            checked={params.get('verifiedOnly') === 'true'}
            onChange={(e) => setFilter('verifiedOnly', e.target.checked ? 'true' : '')}
          />
          Verified breeders only
        </label>
        <Button asChild variant="outline">
          <Link to="/register">Register your kennel</Link>
        </Button>
      </Card>

      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => <Skeleton key={n} className="h-72 w-full" />)}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No breeders found" description="Try clearing your city or keyword filters." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.items.map((b) => <BreederCard key={b.slug} breeder={b} />)}
        </div>
      )}
    </div>
  );
}

export function BreederProfilePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const [msgOpen, setMsgOpen] = useState(false);
  const [msgBody, setMsgBody] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['breeder', slug],
    queryFn: () => marketplaceApi.getBreeder(slug),
  });

  const sendMsg = useMutation({
    mutationFn: () => dashboardApi.startThread({ recipientId: data!.breeder.userId, body: msgBody }),
    onSuccess: (res) => {
      toast.success('Message sent to breeder.');
      setMsgOpen(false);
      navigate(`/dashboard/inbox/${res.thread.id}`);
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to send message.'),
  });

  usePageMeta(data?.breeder ? `${data.breeder.name} — Verified Breeder | PetNest` : 'Breeder Profile | PetNest');

  if (isLoading) return <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-72 w-full" /></div>;
  if (error || !data) return <div className="mx-auto max-w-3xl p-8"><ErrorState message="Breeder not found." onRetry={() => refetch()} /></div>;

  const { breeder, listings } = data;
  const waUrl = buildWhatsappUrl(breeder.whatsappNumber, `Hi ${breeder.name}, I found your kennel on PetNest Zimbabwe.`);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <ImageGallery images={breeder.galleryImages} alt={breeder.name} />
        </div>
        <div className="lg:col-span-5 space-y-5">
          <Card className="p-6 border-t-2 border-t-[#EA580C]">
            <VerificationBadge
              verified={breeder.verified}
              label={breeder.verified ? 'Verified Breeder' : 'Breeder'}
              foundingMember={breeder.foundingMember}
            />
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#05384B]">{breeder.name}</h1>
            <p className="mt-1.5 text-sm text-[#4F6572]">{breeder.tagline}</p>
            <div className="mt-4 space-y-2 text-sm text-[#244251] border-y border-[#E6ECEE] py-4">
              <p className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#0A5C75] shrink-0" />
                {breeder.suburb}, {breeder.city}
              </p>
              <p>
                <strong className="text-[#05384B]">Breeds kept:</strong> {breeder.breedsKept.join(', ')}
              </p>
              {breeder.registrationNumber && (
                <p className="font-mono-tabular text-xs text-[#4F6572]">Registry: {breeder.registrationNumber}</p>
              )}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#244251]">{breeder.bio}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <Button
                variant="brand"
                onClick={() => {
                  if (!user) return navigate(`/login?next=${encodeURIComponent(`/breeders/${breeder.slug}`)}`);
                  setMsgOpen(true);
                }}
              >
                <MessageSquare className="h-4 w-4" />
                Enquire on PetNest
              </Button>
              {waUrl && (
                <Button asChild variant="outline">
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <Phone className="h-4 w-4" />
                    Contact via WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </Card>
          <SafetyBanner />
        </div>
      </div>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[#05384B] mb-5">
          Available litters & active listings (<span className="font-mono-tabular">{listings.length}</span>)
        </h2>
        {listings.length === 0 ? (
          <EmptyState title="No active litters right now" description="Send an enquiry to ask about upcoming planned litters." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((pet) => <AnimalCard key={pet.id} listing={pet} />)}
          </div>
        )}
      </section>

      <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
        <DialogContent title={`Message ${breeder.name}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMsg.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Your enquiry" required>
              <Textarea value={msgBody} onChange={(e) => setMsgBody(e.target.value)} required placeholder="Ask about available litters, parent health records, or viewing times..." />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setMsgOpen(false)}>Cancel</Button>
              <Button type="submit" variant="brand" disabled={sendMsg.isPending}>Send enquiry</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================================
// SHELTERS DIRECTORY (/shelters) & PROFILE (/shelters/:slug)
// ============================================================================
export function SheltersDirectoryPage() {
  usePageMeta('Animal Shelters & Rescues in Zimbabwe | PetNest');
  const [params, setParams] = useSearchParams();
  const { data: catalogues } = useQuery({ queryKey: ['catalogues'], queryFn: () => marketplaceApi.getCatalogues() });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['shelters', params.toString()],
    queryFn: () => marketplaceApi.getShelters(params),
  });

  const setFilter = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k);
    else next.set(k, v);
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="border-b border-[var(--petnest-border)] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
          Animal Shelters & <span className="text-gradient-editorial">Sanctuaries</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4F6572]">
          Adopt from verified Zimbabwean non-profit rescues. Every registered shelter uses PetNest free of charge.
        </p>
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <FormField label="Search shelter">
          <Input value={params.get('q') || ''} onChange={(e) => setFilter('q', e.target.value)} placeholder="Harare Paws, Bulawayo..." />
        </FormField>
        <FormField label="City">
          <Select value={params.get('city') || ''} onChange={(e) => setFilter('city', e.target.value)}>
            <option value="">All cities</option>
            {catalogues?.cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </Select>
        </FormField>
        <label className="flex items-center gap-2 text-sm min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C]"
            checked={params.get('urgentOnly') === 'true'}
            onChange={(e) => setFilter('urgentOnly', e.target.checked ? 'true' : '')}
          />
          Urgent adoption needs only
        </label>
      </Card>

      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => <Skeleton key={n} className="h-72 w-full" />)}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No shelters match your filter" description="Clear filters to see all verified sanctuaries." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.items.map((s) => <ShelterCard key={s.slug} shelter={s} />)}
        </div>
      )}
    </div>
  );
}

export function ShelterProfilePage() {
  const { slug = '' } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['shelter', slug],
    queryFn: () => marketplaceApi.getShelter(slug),
  });

  usePageMeta(data?.shelter ? `${data.shelter.name} — Animal Shelter | PetNest` : 'Shelter Profile | PetNest');

  if (isLoading) return <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-72 w-full" /></div>;
  if (error || !data) return <div className="mx-auto max-w-3xl p-8"><ErrorState message="Shelter not found." onRetry={() => refetch()} /></div>;

  const { shelter, listings } = data;
  const urgentPets = listings.filter((l) => l.urgentAdoption);
  const waUrl = buildWhatsappUrl(shelter.whatsappNumber, `Hello ${shelter.name}, I would like to enquire about adopting through PetNest.`);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <Card className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6">
          <ImageGallery images={shelter.galleryImages} alt={shelter.name} />
        </div>
        <div className="lg:col-span-6 space-y-4">
          <VerificationBadge verified={shelter.verified} label="Verified Shelter" />
          <h1 className="font-display text-3xl font-semibold text-[#05384B]">{shelter.name}</h1>
          <p className="text-sm text-[#4F6572] inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#0A5C75] shrink-0" />
            {shelter.suburb}, {shelter.city}
            {shelter.registrationNumber && ` · PVO Ref: ${shelter.registrationNumber}`}
          </p>
          <p className="text-sm leading-relaxed text-[#244251]">{shelter.bio}</p>

          {shelter.urgentNeeds && (
            <div className="rounded-xl border border-[#F5CBA7] bg-[#FFF8F1] p-4 text-sm text-[#4A2508]">
              <p className="font-semibold text-[#05384B]">Urgent shelter needs</p>
              <p className="mt-1">{shelter.urgentNeeds}</p>
            </div>
          )}

          <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-4 text-sm">
            <p className="font-semibold text-[#05384B]">How to adopt from {shelter.name}</p>
            <p className="mt-1 text-[#4F6572] leading-relaxed">{shelter.adoptionInstructions}</p>
          </div>

          {waUrl && (
            <Button asChild variant="brand">
              <a href={waUrl} target="_blank" rel="noopener noreferrer">
                <Phone className="h-4 w-4" />
                Contact shelter on WhatsApp
              </a>
            </Button>
          )}
        </div>
      </Card>

      {urgentPets.length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-semibold text-[#05384B] mb-4">Urgent adoptions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {urgentPets.map((pet) => <AnimalCard key={pet.id} listing={pet} />)}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-display text-2xl font-semibold text-[#05384B] mb-4">
          All animals waiting for homes (<span className="font-mono-tabular">{listings.length}</span>)
        </h2>
        {listings.length === 0 ? (
          <EmptyState title="No pets currently listed" description="Check back soon or contact the sanctuary directly." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((pet) => <AnimalCard key={pet.id} listing={pet} />)}
          </div>
        )}
      </section>
    </div>
  );
}

// ============================================================================
// PET SERVICES DIRECTORY (/services, /services/:category, /services/:category/:slug)
// ============================================================================
export function ServicesDirectoryPage() {
  const { category = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const mergedParams = new URLSearchParams(params);
  if (category) mergedParams.set('category', category);

  const { data: catalogues } = useQuery({ queryKey: ['catalogues'], queryFn: () => marketplaceApi.getCatalogues() });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['services', mergedParams.toString()],
    queryFn: () => marketplaceApi.getServices(mergedParams),
  });

  const activeCategory = data?.categories.find((c) => c.slug === category);
  usePageMeta(
    activeCategory ? `${activeCategory.name} in Zimbabwe | PetNest Services` : 'Pet Services Directory in Zimbabwe | PetNest'
  );

  const setFilter = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k);
    else next.set(k, v);
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="border-b border-[var(--petnest-border)] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
          {activeCategory ? activeCategory.name : <>Pet Services <span className="text-gradient-editorial">Directory</span></>}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4F6572]">
          {activeCategory
            ? activeCategory.shortDescription
            : 'Discover veterinarians, mobile vets, groomers, boarding kennels, trainers, walkers, pet transport, and nutrition stores across Zimbabwe.'}
        </p>
      </div>

      {/* Category Filter Row */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={!category ? 'navy' : 'outline'}
          onClick={() => navigate('/services')}
        >
          All categories
        </Button>
        {data?.categories.map((cat) => (
          <Button
            key={cat.slug}
            size="sm"
            variant={category === cat.slug ? 'navy' : 'outline'}
            onClick={() => navigate(`/services/${cat.slug}`)}
          >
            {cat.name}
          </Button>
        ))}
      </div>

      {/* Location & Open-Now Filter Bar */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <FormField label="Search provider or suburb">
          <Input value={params.get('q') || ''} onChange={(e) => setFilter('q', e.target.value)} placeholder="Avondale vet, grooming..." />
        </FormField>
        <FormField label="City">
          <Select value={params.get('city') || ''} onChange={(e) => setFilter('city', e.target.value)}>
            <option value="">All cities</option>
            {catalogues?.cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </Select>
        </FormField>
        <label className="flex items-center gap-2 text-sm min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C]"
            checked={params.get('openNow') === 'true'}
            onChange={(e) => setFilter('openNow', e.target.checked ? 'true' : '')}
          />
          Open now
        </label>
      </Card>

      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => <Skeleton key={n} className="h-72 w-full" />)}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="No service providers match these filters"
          description="Try switching category or clearing the open-now and city filters."
          action={<Button variant="outline" onClick={() => navigate('/services')}>View all services</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.items.map((p) => <ProviderCard key={p.id} provider={p} />)}
        </div>
      )}
    </div>
  );
}

export function ServiceProviderProfilePage() {
  const { category = '', slug = '' } = useParams();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [msgBody, setMsgBody] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['service-provider', category, slug],
    queryFn: () => marketplaceApi.getServiceProvider(category, slug),
  });

  const sendEnquiry = useMutation({
    mutationFn: () => dashboardApi.startThread({ recipientId: data!.provider.userId, body: msgBody }),
    onSuccess: (res) => {
      toast.success('Enquiry sent to service provider.');
      setEnquiryOpen(false);
      navigate(`/dashboard/inbox/${res.thread.id}`);
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to send enquiry.'),
  });

  usePageMeta(data?.provider ? `${data.provider.name} | PetNest Services` : 'Service Provider | PetNest');

  if (isLoading) return <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-72 w-full" /></div>;
  if (error || !data) return <div className="mx-auto max-w-3xl p-8"><ErrorState message="Service provider not found." onRetry={() => refetch()} /></div>;

  const { provider } = data;
  const waUrl = buildWhatsappUrl(provider.whatsappNumber, `Hi ${provider.name}, I found your clinic/service on PetNest Zimbabwe.`);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4F6572]">
        <Link to="/services" className="hover:text-[#05384B]">Services</Link>
        <span>/</span>
        <Link to={`/services/${category}`} className="hover:text-[#05384B] capitalize">{category.replace('-', ' ')}</Link>
        <span>/</span>
        <span className="text-[#05384B] font-medium">{provider.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <ImageGallery images={provider.galleryImages} alt={provider.name} />
          <Card className="p-6">
            <h2 className="font-display text-2xl font-semibold text-[#05384B]">About {provider.name}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#244251]">{provider.bio}</p>
          </Card>
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold text-[#05384B] mb-4">Indicative price guide</h2>
            <div className="divide-y divide-[#E6ECEE]">
              {provider.priceGuides.map((item) => (
                <div key={item.service} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#0B2532]">{item.service}</span>
                  <span className="font-mono-tabular font-semibold text-[#05384B] shrink-0">{item.guide}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <Card className="p-6 space-y-4 border-t-2 border-t-[#EA580C]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <VerificationBadge
                verified={provider.verified}
                label={provider.verified ? 'Verified Provider' : 'Listed Provider'}
                foundingMember={provider.foundingMember}
              />
              <StatusText tone={provider.openNow ? 'emerald' : 'muted'}>
                {provider.openNow ? 'Open now' : 'Closed'}
              </StatusText>
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#05384B]">{provider.name}</h1>
            <p className="text-sm text-[#4F6572] inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#0A5C75] shrink-0" />
              {provider.suburb}, {provider.city}
            </p>

            <div className="border-y border-[#E6ECEE] py-4 space-y-2">
              <p className="text-xs font-semibold text-[#05384B] inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#0A5C75]" />
                Operating hours
              </p>
              {Object.entries(provider.operatingHours).map(([day, hrs]) => (
                <div key={day} className="flex justify-between gap-3 text-sm">
                  <span className="text-[#4F6572]">{day}</span>
                  <span className="font-mono-tabular text-[#05384B] shrink-0">{hrs}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2.5">
              <Button
                variant="brand"
                onClick={() => {
                  if (!user) return navigate(`/login?next=${encodeURIComponent(`/services/${category}/${slug}`)}`);
                  setEnquiryOpen(true);
                }}
              >
                <MessageSquare className="h-4 w-4" />
                Send enquiry
              </Button>
              {waUrl && (
                <Button asChild variant="outline">
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    WhatsApp provider
                  </a>
                </Button>
              )}
              {provider.phoneNumber && (
                <Button asChild variant="ghost">
                  <a href={`tel:${provider.phoneNumber}`}>
                    <Phone className="h-4 w-4" />
                    Call {provider.phoneNumber}
                  </a>
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={enquiryOpen} onOpenChange={setEnquiryOpen}>
        <DialogContent title={`Enquire with ${provider.name}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendEnquiry.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="How can they help your pet?" required>
              <Textarea value={msgBody} onChange={(e) => setMsgBody(e.target.value)} required placeholder="Share your pet species, age, and preferred appointment dates..." />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEnquiryOpen(false)}>Cancel</Button>
              <Button type="submit" variant="brand" disabled={sendEnquiry.isPending}>Send enquiry</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
