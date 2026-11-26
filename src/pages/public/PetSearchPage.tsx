import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, LayoutGrid, List as ListIcon, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';
import { CountryFlag, ZimbabweLocationBadge } from '@/src/components/marketplace/LocationView';
import { AnimalCard, SafetyBanner } from '@/src/components/marketplace/MarketplaceCards';
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  DrawerSheet,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Pagination,
  Select,
  Skeleton,
} from '@/src/components/ui/primitives';
import { dashboardApi, marketplaceApi } from '@/src/lib/api';
import { cn, formatPurposeLabel, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';

export function PetSearchPage() {
  usePageMeta(
    'Browse Pets in Zimbabwe — Adopt, Buy, Rehome & Temporary Care | PetNest',
    'Filter verified pet listings across Harare, Bulawayo, Mutare, and Zimbabwe by species, breed, suburb, age, price, and vaccination status.'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);

  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [savedLabel, setSavedLabel] = useState('');
  const [alertFrequency, setAlertFrequency] = useState<'instant' | 'daily' | 'weekly'>('daily');

  const { data: catalogues } = useQuery({
    queryKey: ['catalogues'],
    queryFn: () => marketplaceApi.getCatalogues(),
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['listings', searchParams.toString()],
    queryFn: () => marketplaceApi.searchListings(searchParams),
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

  const saveSearchMut = useMutation({
    mutationFn: () =>
      dashboardApi.createSavedSearch({
        label: savedLabel.trim() || 'My PetNest Search',
        queryString: searchParams.toString(),
        alertFrequency,
      }),
    onSuccess: () => {
      toast.success('Search saved with alerts enabled.');
      setSaveDialogOpen(false);
      setSavedLabel('');
    },
    onError: (err: any) => toast.error(err?.message || 'Could not save search.'),
  });

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const selectedSpecies = searchParams.get('species') || '';
  const selectedCity = searchParams.get('city') || '';

  const breeds = useMemo(() => {
    if (!catalogues) return [];
    if (!selectedSpecies) return catalogues.species.flatMap((s) => s.breeds);
    return catalogues.species.find((s) => s.name === selectedSpecies)?.breeds || [];
  }, [catalogues, selectedSpecies]);

  const suburbs = useMemo(() => {
    if (!catalogues || !selectedCity) return [];
    return catalogues.cities.find((c) => c.name === selectedCity)?.suburbs || [];
  }, [catalogues, selectedCity]);

  const appliedChips = useMemo(() => {
    const list: { key: string; label: string }[] = [];
    const map: Record<string, string> = {
      q: 'Keyword',
      purpose: 'Purpose',
      species: 'Species',
      breed: 'Breed',
      city: 'City',
      suburb: 'Suburb',
      radiusKm: 'Radius',
      ageBand: 'Age',
      sex: 'Sex',
      minPrice: 'Min $',
      maxPrice: 'Max $',
      verifiedOnly: 'Verified only',
      vaccinatedOnly: 'Vaccinated',
    };
    Object.entries(map).forEach(([k, label]) => {
      const val = searchParams.get(k);
      if (val) {
        const displayVal =
          val === 'true'
            ? ''
            : k === 'purpose'
              ? formatPurposeLabel(val as any)
              : k === 'radiusKm'
                ? `${val} km`
                : val;
        list.push({ key: k, label: displayVal ? `${label}: ${displayVal}` : label });
      }
    });
    return list;
  }, [searchParams]);

  const filterForm = (
    <div className="space-y-4">
      <FormField label="Search keyword">
        <Input
          value={searchParams.get('q') || ''}
          onChange={(e) => updateParam('q', e.target.value)}
          placeholder="Name, breed, or suburb..."
        />
      </FormField>

      <FormField label="Purpose">
        <Select value={searchParams.get('purpose') || ''} onChange={(e) => updateParam('purpose', e.target.value)}>
          <option value="">All purposes</option>
          <option value="adoption">Adoption</option>
          <option value="sale">For Sale</option>
          <option value="rehoming">Rehoming</option>
          <option value="temporary_care">Temporary Care (MVP)</option>
        </Select>
      </FormField>

      <FormField label="Species">
        <Select
          value={selectedSpecies}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams);
            if (e.target.value) next.set('species', e.target.value);
            else next.delete('species');
            next.delete('breed');
            next.delete('page');
            setSearchParams(next);
          }}
        >
          <option value="">All species</option>
          {catalogues?.species.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField label="Breed">
        <Select value={searchParams.get('breed') || ''} onChange={(e) => updateParam('breed', e.target.value)}>
          <option value="">Any breed</option>
          {breeds.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </Select>
      </FormField>

      <div className="grid grid-cols-1 gap-3">
        <FormField label="City">
          <Select
            value={selectedCity}
            onChange={(e) => {
              const next = new URLSearchParams(searchParams);
              if (e.target.value) next.set('city', e.target.value);
              else next.delete('city');
              next.delete('suburb');
              next.delete('page');
              setSearchParams(next);
            }}
          >
            <option value="">All cities</option>
            {catalogues?.cities.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </Select>
        </FormField>

        {suburbs.length > 0 && (
          <FormField label="Suburb">
            <Select value={searchParams.get('suburb') || ''} onChange={(e) => updateParam('suburb', e.target.value)}>
              <option value="">All suburbs in {selectedCity}</option>
              {suburbs.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        <FormField label="Distance radius">
          <Select value={searchParams.get('radiusKm') || ''} onChange={(e) => updateParam('radiusKm', e.target.value)}>
            <option value="">Any distance</option>
            <option value="5">Within 5 km</option>
            <option value="15">Within 15 km</option>
            <option value="30">Within 30 km</option>
            <option value="100">Within 100 km</option>
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Age band">
          <Select value={searchParams.get('ageBand') || ''} onChange={(e) => updateParam('ageBand', e.target.value)}>
            <option value="">Any age</option>
            <option value="baby">Baby</option>
            <option value="young">Young</option>
            <option value="adult">Adult</option>
            <option value="senior">Senior</option>
          </Select>
        </FormField>

        <FormField label="Sex">
          <Select value={searchParams.get('sex') || ''} onChange={(e) => updateParam('sex', e.target.value)}>
            <option value="">Any</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Min USD">
          <Input
            type="number"
            min="0"
            placeholder="0"
            value={searchParams.get('minPrice') || ''}
            onChange={(e) => updateParam('minPrice', e.target.value)}
          />
        </FormField>
        <FormField label="Max USD">
          <Input
            type="number"
            min="0"
            placeholder="1000"
            value={searchParams.get('maxPrice') || ''}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
          />
        </FormField>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#E6ECEE]">
        <label className="flex items-center gap-2.5 text-sm text-[#0B2532] cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C]"
            checked={searchParams.get('verifiedOnly') === 'true'}
            onChange={(e) => updateParam('verifiedOnly', e.target.checked ? 'true' : '')}
          />
          Verified accounts only
        </label>
        <label className="flex items-center gap-2.5 text-sm text-[#0B2532] cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C]"
            checked={searchParams.get('vaccinatedOnly') === 'true'}
            onChange={(e) => updateParam('vaccinatedOnly', e.target.checked ? 'true' : '')}
          />
          With vaccination records
        </label>
      </div>

      {appliedChips.length > 0 && (
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={clearAllFilters}>
          Reset all filters
        </Button>
      )}
    </div>
  );

  const savedIds = favData?.ids || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--petnest-border)]">
        <div>
          <ZimbabweLocationBadge
            city={selectedCity || undefined}
            suburb={searchParams.get('suburb') || undefined}
            className="mb-3"
          />
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
            {searchParams.get('purpose') === 'temporary_care' ? (
              <>Temporary Care <span className="text-gradient-editorial">(Basic Launch)</span></>
            ) : searchParams.get('purpose') === 'adoption' ? (
              <>Pets Available for <span className="text-gradient-editorial">Adoption</span></>
            ) : searchParams.get('purpose') === 'sale' ? (
              <>Pets for Sale from <span className="text-gradient-editorial">Responsible Listers</span></>
            ) : (
              <>Find Pets Across <span className="text-gradient-editorial">Zimbabwe</span></>
            )}
          </h1>
          <p className="mt-1.5 text-sm text-[#4F6572]">
            {data ? `${data.total} approved listing${data.total === 1 ? '' : 's'} matching your criteria` : 'Loading live marketplace results...'}
          </p>
          {catalogues && catalogues.cities.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateParam('city', '')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  !selectedCity
                    ? 'border-[#EA580C] bg-[#FFF3E8] text-[#C84A08]'
                    : 'border-[var(--petnest-border)] bg-white text-[#4F6572] hover:border-[#0A5C75]'
                )}
              >
                <CountryFlag country="ZW" size="xs" />
                All Zimbabwe
              </button>
              {catalogues.cities.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => updateParam('city', c.name)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    selectedCity === c.name
                      ? 'border-[#EA580C] bg-[#FFF3E8] text-[#C84A08]'
                      : 'border-[var(--petnest-border)] bg-white text-[#4F6572] hover:border-[#0A5C75]'
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileFilterOpen(true)}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters{appliedChips.length > 0 ? ` (${appliedChips.length})` : ''}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!user) {
                toast.info('Log in to save searches and receive new-listing alerts.');
                navigate('/login');
                return;
              }
              setSaveDialogOpen(true);
            }}
          >
            <BookmarkPlus className="h-4 w-4" />
            Save search
          </Button>

          <div className="w-[180px] sm:w-[190px]">
            <Select
              aria-label="Sort results"
              className="min-h-[36px] h-9 text-xs"
              value={searchParams.get('sort') || 'newest'}
              onChange={(e) => updateParam('sort', e.target.value)}
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Sort: Price low to high</option>
              <option value="nearest">Sort: Nearest</option>
            </Select>
          </div>

          <div className="hidden sm:inline-flex rounded-lg border border-[var(--petnest-border-strong)] bg-white p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setView('grid')}
              className={cn(
                'h-8 w-8 inline-flex items-center justify-center rounded-md cursor-pointer',
                view === 'grid' ? 'bg-[#05384B] text-white' : 'text-[#4F6572]'
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setView('list')}
              className={cn(
                'h-8 w-8 inline-flex items-center justify-center rounded-md cursor-pointer',
                view === 'list' ? 'bg-[#05384B] text-white' : 'text-[#4F6572]'
              )}
            >
              <ListIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Applied Filter Chips (Interactive removal buttons) */}
      {appliedChips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {appliedChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => updateParam(chip.key, '')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--petnest-border-strong)] bg-white px-3 text-xs font-medium text-[#05384B] hover:border-[#EA580C] cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="h-3.5 w-3.5 text-[#4F6572]" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-medium text-[#EA580C] hover:underline px-2 py-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {searchParams.get('purpose') === 'temporary_care' && (
        <Card className="mt-5 p-4 bg-[#EAF4F7]/70 border-[#BCE0EC] text-sm text-[#0B2532]">
          <strong className="font-semibold text-[#05384B]">Temporary Care (Basic MVP):</strong> Owners arrange short-term
          home fostering directly with ID-verified caregivers using PetNest’s care agreement workflow, check-in reminders,
          and return confirmation. Automated booking payments are not included in this launch phase.
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block lg:col-span-3">
          <Card className="p-5 sticky top-20">
            <h2 className="font-display text-lg font-semibold text-[#05384B] mb-4">Filter listings</h2>
            {filterForm}
          </Card>
        </aside>

        {/* Results Area */}
        <div className="lg:col-span-9 space-y-6">
          {error ? (
            <ErrorState message={(error as Error).message || 'Could not load listings.'} onRetry={() => refetch()} />
          ) : isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="space-y-3">
                  <Skeleton className="aspect-[4/3] w-full" />
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : data && data.items.length === 0 ? (
            <EmptyState
              title="No pets match these filters"
              description="Try widening your city, breed, or price range, or save this search to get alerted as soon as a matching pet is approved."
              action={
                <Button variant="outline" onClick={clearAllFilters}>
                  Reset filters
                </Button>
              }
            />
          ) : (
            <>
              <div
                className={cn(
                  view === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6'
                    : 'flex flex-col gap-4'
                )}
              >
                {data?.items.map((listing) => (
                  <AnimalCard
                    key={listing.id}
                    listing={listing}
                    view={view}
                    isSaved={savedIds.includes(listing.id)}
                    onToggleSave={(id) => {
                      if (!user) {
                        toast.info('Log in to save favourites.');
                        navigate('/login');
                        return;
                      }
                      toggleFav.mutate(id);
                    }}
                  />
                ))}
              </div>
              {data && (
                <Pagination
                  page={data.page}
                  totalPages={data.totalPages}
                  onPageChange={(nextPage) => updateParam('page', String(nextPage))}
                />
              )}
            </>
          )}

          <SafetyBanner />
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <DrawerSheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen} title="Filter pets" side="bottom">
        {filterForm}
        <div className="mt-5 pt-4 border-t border-[var(--petnest-border)]">
          <Button className="w-full" variant="brand" onClick={() => setMobileFilterOpen(false)}>
            Show {data?.total ?? 0} results
          </Button>
        </div>
      </DrawerSheet>

      {/* Save Search Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent
          title="Save this search"
          description="Receive notifications when new approved listings match your current filters."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveSearchMut.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Search name" required>
              <Input
                value={savedLabel}
                onChange={(e) => setSavedLabel(e.target.value)}
                placeholder="e.g. Vaccinated puppies in Borrowdale"
                required
              />
            </FormField>
            <FormField label="Alert frequency">
              <Select value={alertFrequency} onChange={(e) => setAlertFrequency(e.target.value as any)}>
                <option value="instant">Instant alerts</option>
                <option value="daily">Daily digest</option>
                <option value="weekly">Weekly summary</option>
              </Select>
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSaveDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveSearchMut.isPending}>
                {saveSearchMut.isPending ? 'Saving...' : 'Save search'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
