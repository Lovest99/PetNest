import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Bird,
  CalendarDays,
  Car,
  Cat,
  CheckCircle2,
  Clock,
  Dog,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home as HomeIcon,
  MapPin,
  PawPrint,
  Rabbit,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Tag,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import { CountryFlag, ZimbabweLocationView } from '@/src/components/marketplace/LocationView';
import {
  AnimalCard,
  BreederCard,
  SafetyBanner,
  ShelterCard,
} from '@/src/components/marketplace/MarketplaceCards';
import { Button } from '@/src/components/ui/button';
import { Select } from '@/src/components/ui/select';
import {
  Card,
  ErrorState,
  ImageWithFallback,
  Skeleton,
} from '@/src/components/ui/primitives';
import { dashboardApi, marketplaceApi } from '@/src/lib/api';
import { cn, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

export function HomePage() {
  usePageMeta(
    'PetNest Zimbabwe — Where Pets Find Their Home',
    'Discover, adopt, buy, rehome, and temporarily foster pets across Zimbabwe with verified breeders, animal shelters, and trusted pet care providers.'
  );

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);

  const [purpose, setPurpose] = useState<'adoption' | 'sale'>('adoption');
  const [species, setSpecies] = useState('');
  const [breed, setBreed] = useState('');
  const [location, setLocation] = useState('');

  const { data: home, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: () => marketplaceApi.getHome(),
  });

  const { data: catalogues, refetch: refetchCatalogues } = useQuery({
    queryKey: ['catalogues'],
    queryFn: () => marketplaceApi.getCatalogues(),
  });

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

  const availableBreeds = useMemo(() => {
    if (!catalogues) return [];
    if (!species) return catalogues.species.flatMap((s) => s.breeds);
    const match = catalogues.species.find((s) => s.name === species);
    return match ? match.breeds : [];
  }, [catalogues, species]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('purpose', purpose);
    if (species) params.set('species', species);
    if (breed) params.set('breed', breed);
    if (location) {
      if (catalogues?.cities.some((c) => c.name === location)) {
        params.set('city', location);
      } else {
        params.set('q', location);
      }
    }
    navigate(`/pets?${params.toString()}`);
  };

  const handleToggleFavourite = (id: string) => {
    if (!user) {
      toast.info('Log in to save pets to your favourites.');
      navigate('/login');
      return;
    }
    toggleFav.mutate(id);
  };

  const savedIds = favData?.ids || [];

  return (
    <div>
      {/* Editorial Hero Section harmonized with Official PetNest Petrol Teal & Sunset Orange */}
      <section className="relative overflow-hidden border-b border-[var(--petnest-border)] bg-gradient-to-br from-[#032330] via-[#05384B] to-[#084D66] text-[#FAF9F6]">
        {/* Subtle warm sunset ambient glow echoing the orange wave & heart in the PetNest logo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#F97316]/15 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#FFD599]">
                <CountryFlag code="ZW" size="sm" />
                <span>Zimbabwe’s Trusted Pet Marketplace</span>
              </div>
              <h1 className="mt-3.5 font-display text-[clamp(2.25rem,4vw,3.65rem)] font-semibold leading-[1.08] tracking-tight text-white">
                Where Pets <span className="text-gradient-hero">Find Their Home.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#C6DCE4]">
                Discover, adopt, buy, responsibly rehome, and arrange short-term foster care across Harare, Bulawayo,
                Mutare, and nationwide — backed by identity verification, transparent vaccination timelines, and
                real welfare moderation.
              </p>

              {/* Prominent Interactive Search Box */}
              <form
                onSubmit={handleSearch}
                className="mt-7 rounded-xl border border-white/10 bg-white p-4 sm:p-5 text-[#0B2532] shadow-lg"
                aria-label="Search pets"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
                  <div className="inline-flex rounded-lg bg-[#F1F4F5] p-1" role="group" aria-label="Choose purpose">
                    <button
                      type="button"
                      onClick={() => setPurpose('adoption')}
                      className={cn(
                        'min-h-[38px] inline-flex items-center gap-1.5 rounded-md px-4 text-sm font-medium transition-colors cursor-pointer',
                        purpose === 'adoption' ? 'bg-[#05384B] text-white' : 'text-[#4F6572] hover:text-[#05384B]'
                      )}
                    >
                      <Heart className={cn('h-3.5 w-3.5', purpose === 'adoption' && 'text-[#FFA826]')} />
                      Adopt
                    </button>
                    <button
                      type="button"
                      onClick={() => setPurpose('sale')}
                      className={cn(
                        'min-h-[38px] inline-flex items-center gap-1.5 rounded-md px-4 text-sm font-medium transition-colors cursor-pointer',
                        purpose === 'sale' ? 'bg-[#05384B] text-white' : 'text-[#4F6572] hover:text-[#05384B]'
                      )}
                    >
                      <ShoppingBag className={cn('h-3.5 w-3.5', purpose === 'sale' && 'text-[#FFA826]')} />
                      Buy
                    </button>
                  </div>
                  <Link
                    to="/holiday-care"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C84A08] hover:underline whitespace-nowrap"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Going on holiday? Book a pet sitter
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="hero-species" className="block text-xs font-medium text-[#4F6572] mb-1">
                      Species
                    </label>
                    <Select
                      id="hero-species"
                      leadingIcon={<PawPrint className="h-4 w-4 text-[#EA580C]" />}
                      value={species}
                      onChange={(e) => {
                        setSpecies(e.target.value);
                        setBreed('');
                      }}
                    >
                      <option value="">All species</option>
                      {catalogues?.species.map((sp) => (
                        <option key={sp.id} value={sp.name}>
                          {sp.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label htmlFor="hero-breed" className="block text-xs font-medium text-[#4F6572] mb-1">
                      Breed
                    </label>
                    <Select
                      id="hero-breed"
                      leadingIcon={<Tag className="h-4 w-4 text-[#0A5C75]" />}
                      value={breed}
                      onChange={(e) => setBreed(e.target.value)}
                    >
                      <option value="">Any breed</option>
                      {availableBreeds.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label htmlFor="hero-location" className="block text-xs font-medium text-[#4F6572] mb-1">
                      City or suburb
                    </label>
                    <Select
                      id="hero-location"
                      leadingIcon={<MapPin className="h-4 w-4 text-[#EA580C]" />}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    >
                      <option value="">All Zimbabwe</option>
                      {catalogues?.cities.map((c) => (
                        <optgroup key={c.name} label={c.name}>
                          <option value={c.name}>{c.name} (All suburbs)</option>
                          {c.suburbs.map((sub) => (
                            <option key={`${c.name}-${sub}`} value={sub}>
                              {sub}, {c.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#4F6572]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0A5C75]" />
                    Suburb-level locations only · Minimum 8-week age enforced
                  </p>
                  <Button type="submit" variant="brand" size="lg" className="w-full sm:w-auto" leftIcon={<Search className="h-4 w-4" />}>
                    Search pets
                  </Button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] lg:min-h-[420px] overflow-hidden rounded-xl border border-white/15 bg-[#084D66] shadow-xl">
                <ImageWithFallback
                  src={home?.heroImage || '/src/assets/images/hero_petnest_home_1795529313454.jpg'}
                  alt="Rhodesian Ridgeback resting calmly on a sunlit Zimbabwean timber veranda"
                  loading="eager"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16 py-12 lg:py-16">
        {error && !home && !isFetching && (
          <ErrorState
            message={
              error instanceof Error && error.message
                ? error.message
                : 'We could not reach the PetNest catalogue right now. Please retry.'
            }
            onRetry={() => {
              refetch();
              refetchCatalogues();
            }}
          />
        )}

        {/* Popular Pet Categories */}
        {home?.speciesCounts && home.speciesCounts.length > 0 && (
          <section aria-labelledby="cat-heading">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 id="cat-heading" className="font-display text-2xl sm:text-3xl font-semibold text-[#05384B]">
                  Browse by species
                </h2>
                <p className="mt-1 text-sm text-[#4F6572]">
                  Explore approved listings currently open across Zimbabwe.
                </p>
              </div>
              <Link to="/pets" className="text-sm font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline inline-flex items-center gap-1 whitespace-nowrap">
                All pets <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {home.speciesCounts.map((sp) => {
                const SpeciesIcon =
                  sp.name === 'Dog'
                    ? Dog
                    : sp.name === 'Cat'
                      ? Cat
                      : sp.name === 'Rabbit'
                        ? Rabbit
                        : sp.name === 'Bird'
                          ? Bird
                          : PawPrint;
                return (
                  <Link
                    key={sp.id}
                    to={`/pets?species=${encodeURIComponent(sp.name)}`}
                    className="group rounded-xl border border-[var(--petnest-border)] bg-white p-5 transition-all duration-150 hover:border-[#EA580C] hover:shadow-xs flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-display text-xl font-semibold text-[#05384B] group-hover:text-[#EA580C] transition-colors">
                        {sp.name}s
                      </p>
                      <p className="mt-1 text-xs text-[#4F6572] tabular-nums">
                        {sp.count} live listing{sp.count === 1 ? '' : 's'}
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF4F7] text-[#05384B] group-hover:bg-[#EA580C] group-hover:text-white transition-colors">
                      <SpeciesIcon className="h-5 w-5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Recently Listed Pets */}
        {(isLoading || (isFetching && !home) || (home?.recentPets && home.recentPets.length > 0)) && (
          <section aria-labelledby="recent-heading">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 id="recent-heading" className="font-display text-2xl sm:text-3xl font-semibold text-[#05384B]">
                  Recently listed pets
                </h2>
                <p className="mt-1 text-sm text-[#4F6572]">
                  Every live listing includes transparent health disclosures and suburb-level location.
                </p>
              </div>
              <Link to="/pets" className="text-sm font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline inline-flex items-center gap-1 whitespace-nowrap">
                View full search <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {isLoading || (isFetching && !home) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="space-y-3">
                    <Skeleton className="aspect-[4/3] w-full" />
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ))}
              </div>
            ) : (
              home?.recentPets &&
              home.recentPets.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {home.recentPets.map((pet) => (
                    <AnimalCard
                      key={pet.id}
                      listing={pet}
                      isSaved={savedIds.includes(pet.id)}
                      onToggleSave={handleToggleFavourite}
                    />
                  ))}
                </div>
              )
            )}
          </section>
        )}

        {/* Graphical Zimbabwe Location & City Hub View */}
        <section aria-label="Explore pets by Zimbabwean city">
          <ZimbabweLocationView mode="explore" activeCity="Harare" />
        </section>

        {/* Holiday Pet Care Spotlight — Leave Your Pet Safely While You Travel */}
        <section
          aria-labelledby="holiday-care-heading"
          className="rounded-2xl border border-[var(--petnest-border)] bg-white p-6 sm:p-8 lg:p-10 shadow-xs"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#EA580C]">
                <CalendarDays className="h-4 w-4" />
                <span>Holiday Pet Care · Days, Weeks, or Full Months</span>
              </div>
              <h2
                id="holiday-care-heading"
                className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#05384B]"
              >
                Going on holiday? Leave your pet with a{' '}
                <span className="text-gradient-brand">verified home sitter.</span>
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#4F6572]">
                Whether your family is travelling for a long weekend, 1 to 2 weeks, or an entire month, PetNest
                connects you with trusted Zimbabwean pet hosts. Simply drop off your dog or cat with their usual
                food and care notes, pay the sitter transparently in USD, receive daily check-in updates, and pick
                your companion up happy when you return.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#05384B]">
                    <Utensils className="h-4 w-4 text-[#EA580C] shrink-0" />
                    <span>Bring their usual food</span>
                  </div>
                  <p className="mt-1 text-xs text-[#4F6572] leading-relaxed">
                    Supply your pet’s familiar kibble or meals, or agree on a local food allowance with the host.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#05384B]">
                    <Clock className="h-4 w-4 text-[#0A5C75] shrink-0" />
                    <span>Flexible timeframes</span>
                  </div>
                  <p className="mt-1 text-xs text-[#4F6572] leading-relaxed">
                    Clear daily, weekly, and monthly USD rates — automatic savings on 7+ day and 28+ day stays.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#05384B]">
                    <ShieldCheck className="h-4 w-4 text-[#0A5C75] shrink-0" />
                    <span>Daily peace of mind</span>
                  </div>
                  <p className="mt-1 text-xs text-[#4F6572] leading-relaxed">
                    Printable handover sheet, vet contact on file, daily updates, and safe return confirmation.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild variant="brand" size="lg">
                  <Link to="/holiday-care">
                    Find a Holiday Sitter
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/dashboard/holiday-care?tab=host-profile">
                    Become a Verified Sitter
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-[var(--petnest-border)] bg-[#05384B] text-[#FAF9F6] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#FFB347]">
                    How a holiday stay works
                  </p>
                  <CountryFlag code="ZW" size="xs" />
                </div>
                <ol className="space-y-3.5 text-sm">
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EA580C] font-mono-tabular text-xs font-bold text-white">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-white">Pick your dates & verified host</p>
                      <p className="text-xs text-[#C6DCE4] mt-0.5">
                        Choose a 3-day trip, 1 week, 2 weeks, or 1+ month in Harare, Bulawayo, Mutare & more.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EA580C] font-mono-tabular text-xs font-bold text-white">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-white">Drop off pet + food & pay sitter</p>
                      <p className="text-xs text-[#C6DCE4] mt-0.5">
                        Hand over food, feeding instructions, and emergency vet contact, and settle the USD stay fee.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EA580C] font-mono-tabular text-xs font-bold text-white">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-white">Receive updates & collect on return</p>
                      <p className="text-xs text-[#C6DCE4] mt-0.5">
                        Track daily meal/walk check-ins in your dashboard and confirm safe pickup when you get back.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* Shelters with Urgent Adoption Needs */}
        {home?.urgentShelters && home.urgentShelters.length > 0 && (
          <section aria-labelledby="shelters-heading" className="rounded-2xl border border-[var(--petnest-border)] bg-white p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#EA580C]">Animal Welfare Partners</p>
                <h2 id="shelters-heading" className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#05384B]">
                  Shelters with urgent adoption needs
                </h2>
                <p className="mt-1 text-sm text-[#4F6572]">
                  Verified Zimbabwean rescues receive PetNest completely free. Apply online and schedule a sanctuary meet.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/shelters">Explore all shelters</Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {home.urgentShelters.map((s) => (
                <ShelterCard key={s.slug} shelter={s} />
              ))}
            </div>
          </section>
        )}

        {/* Featured Verified Breeders */}
        {home?.featuredBreeders && home.featuredBreeders.length > 0 && (
          <section aria-labelledby="breeders-heading">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 id="breeders-heading" className="font-display text-2xl sm:text-3xl font-semibold text-[#05384B]">
                  Verified Zimbabwean breeders
                </h2>
                <p className="mt-1 text-sm text-[#4F6572]">
                  Identity-checked kennels committed to in-person viewings, minimum 8-week weaning, and full vet records.
                </p>
              </div>
              <Link to="/breeders" className="text-sm font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline inline-flex items-center gap-1 whitespace-nowrap">
                Breeder directory <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {home.featuredBreeders.map((b) => (
                <BreederCard key={b.slug} breeder={b} />
              ))}
            </div>
          </section>
        )}

        {/* Pet Services Directory Categories */}
        {home?.serviceCategories && home.serviceCategories.length > 0 && (
          <section aria-labelledby="services-heading">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 id="services-heading" className="font-display text-2xl sm:text-3xl font-semibold text-[#05384B]">
                  Trusted local <span className="text-gradient-brand">pet services</span>
                </h2>
                <p className="mt-1 text-sm text-[#4F6572]">
                  Find council-registered vets, mobile clinics, groomers, boarding kennels, trainers, and safe pet transport.
                </p>
              </div>
              <Link to="/services" className="text-sm font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline inline-flex items-center gap-1 whitespace-nowrap">
                All services <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {home.serviceCategories.slice(0, 8).map((cat) => {
                const SvcIcon =
                  cat.slug.includes('vet')
                    ? Stethoscope
                    : cat.slug.includes('groom')
                      ? Scissors
                      : cat.slug.includes('board') || cat.slug.includes('sit')
                        ? HomeIcon
                        : cat.slug.includes('train')
                          ? GraduationCap
                          : cat.slug.includes('transport')
                            ? Car
                            : cat.slug.includes('food') || cat.slug.includes('suppl')
                              ? Utensils
                              : ShieldCheck;
                return (
                  <Link
                    key={cat.slug}
                    to={`/services/${cat.slug}`}
                    className="group rounded-xl border border-[var(--petnest-border)] bg-white p-4 transition-colors hover:border-[#EA580C] flex items-start gap-3"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF4F7] border border-[var(--petnest-border)] text-[#05384B] group-hover:bg-[#FFF3E8] group-hover:text-[#EA580C] group-hover:border-[#EA580C]/30 transition-colors">
                      <SvcIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#05384B] group-hover:text-[#EA580C] transition-colors">{cat.name}</p>
                      <p className="mt-1 text-xs text-[#4F6572] leading-relaxed">{cat.shortDescription}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Why PetNest is Safer & How It Works */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8" aria-labelledby="safety-heading">
          <Card className="p-6 sm:p-8">
            <ShieldCheck className="h-6 w-6 text-[#0A5C75]" />
            <h2 id="safety-heading" className="mt-3 font-display text-2xl font-semibold text-[#05384B]">
              Why PetNest is safer than informal classifieds
            </h2>
            <ul className="mt-5 space-y-3.5 text-sm text-[#244251]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                <span>
                  <strong className="text-[#05384B]">Manual identity & kennel checks:</strong> Verified breeders,
                  shelters, vets, and adopters undergo private document verification.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                <span>
                  <strong className="text-[#05384B]">Minimum 8-week age enforcement:</strong> Our listing wizard blocks
                  underage puppies and kittens from sale or adoption.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                <span>
                  <strong className="text-[#05384B]">Required health disclosures:</strong> Vaccination, deworming, and
                  known medical conditions must be declared before moderation review.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                <span>
                  <strong className="text-[#05384B]">Privacy & anti-scam guardrails:</strong> Suburb-only public
                  addresses and persistent warnings against upfront deposits.
                </span>
              </li>
            </ul>
            <div className="mt-6">
              <Button asChild variant="outline" size="sm">
                <Link to="/safety">Read our full safety guide</Link>
              </Button>
            </div>
          </Card>

          <Card className="p-6 sm:p-8">
            <HeartHandshake className="h-6 w-6 text-[#EA580C]" />
            <h2 className="mt-3 font-display text-2xl font-semibold text-[#05384B]">
              How PetNest works
            </h2>
            <ol className="mt-5 space-y-4 text-sm text-[#244251]">
              <li>
                <p className="font-semibold text-[#05384B]">01. Search with real health & suburb filters</p>
                <p className="mt-0.5 text-[#4F6572]">
                  Filter by adoption, sale, rehoming, or temporary care across Zimbabwean cities with vaccination filters.
                </p>
              </li>
              <li>
                <p className="font-semibold text-[#05384B]">02. Message safely inside PetNest</p>
                <p className="mt-0.5 text-[#4F6572]">
                  Ask questions, review veterinary timelines, or submit a structured adoption application directly online.
                </p>
              </li>
              <li>
                <p className="font-semibold text-[#05384B]">03. Meet in person & inspect records</p>
                <p className="mt-0.5 text-[#4F6572]">
                  Arrange an in-person viewing in daylight, inspect the original vet booklet, and welcome your companion home.
                </p>
              </li>
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="navy" size="sm">
                <Link to="/how-it-works">Learn more</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/report">Report a welfare or scam concern</Link>
              </Button>
            </div>
          </Card>
        </section>

        <SafetyBanner />

        {/* Responsible Ownership & Breeder/Provider Founding CTA */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#032635] via-[#05384B] to-[#084D66] text-[#FAF9F6] p-7 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-[#F97316]/20 blur-3xl"
          />
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFB347]">
                <Award className="h-3.5 w-3.5" />
                Founding Member Programme · Zimbabwe
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-white">
                Are you a responsible <span className="text-gradient-hero">breeder, vet clinic, or care provider?</span>
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#C6DCE4] max-w-2xl">
                The first 100 eligible Zimbabwean breeders and pet service providers receive 3 months of Pro membership
                free and a permanent Founding Member badge upon verification.
                {typeof home?.foundingSlotsRemaining === 'number' && (
                  <span className="font-medium font-mono-tabular text-white">
                    {' '}
                    ({home.foundingSlotsRemaining} of 100 founding places currently open.)
                  </span>
                )}
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
              <Button asChild variant="brand" size="lg" className="w-full">
                <Link to="/register">Join as Breeder or Provider</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full bg-transparent border-white/25 text-white hover:bg-white/10 hover:text-white"
              >
                <Link to="/pricing">View transparent pricing</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
