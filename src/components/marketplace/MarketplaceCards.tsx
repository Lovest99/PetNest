import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Upload,
  X,
} from 'lucide-react';
import { Button, Card, ImageWithFallback, InfoTooltip, StatusText } from '@/src/components/ui/primitives';
import { cn, formatAgeWeeks, formatDateShort, formatPurposeLabel, formatUsd } from '@/src/lib/utils';
import type {
  BreederSummary,
  PetListing,
  PricingPlan,
  ServiceProviderSummary,
  ShelterSummary,
  VaccinationRecord,
} from '@/src/types/petnest';

export function VerificationBadge({
  verified,
  label,
  foundingMember,
  compact = false,
}: {
  verified: boolean;
  label: string;
  foundingMember?: boolean;
  compact?: boolean;
}) {
  const explanation = verified
    ? `${label}: PetNest Trust & Safety has reviewed identity and/or registration documentation for this account. Always view the animal in person before making any payment.`
    : 'This member has verified their phone number but has not yet completed full ID or organisation verification.';

  return (
    <span className="inline-flex items-center gap-2 flex-wrap">
      <InfoTooltip content={explanation}>
        <span
          tabIndex={0}
          className={cn(
            'inline-flex items-center gap-1 text-xs font-medium cursor-help',
            verified ? 'text-[#157347]' : 'text-[#4F6572]'
          )}
        >
          <ShieldCheck className={cn('h-3.5 w-3.5 shrink-0', verified ? 'text-[#157347]' : 'text-[#8396A2]')} />
          <span>{label}</span>
        </span>
      </InfoTooltip>
      {foundingMember && !compact && (
        <InfoTooltip content="Founding Member: One of the first 100 verified Zimbabwean breeders or pet service providers to join PetNest.">
          <span
            tabIndex={0}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#05384B] cursor-help"
          >
            <Award className="h-3.5 w-3.5 text-[#EA580C] shrink-0" />
            <span>Founding Member</span>
          </span>
        </InfoTooltip>
      )}
    </span>
  );
}

export function SafetyBanner({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-xl border border-[#F5CBA7] bg-[#FFF8F1] px-4 py-3.5 text-sm text-[#4A2508]',
        className
      )}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
      <p className="leading-relaxed">
        <strong className="font-semibold text-[#05384B]">Safety reminder:</strong> Never pay a deposit, EcoCash transfer,
        or delivery fee before viewing the animal in person and checking its veterinary vaccination card.
      </p>
    </div>
  );
}

export function AnimalCard({
  listing,
  view = 'grid',
  isSaved = false,
  onToggleSave,
}: {
  listing: PetListing;
  view?: 'grid' | 'list';
  isSaved?: boolean;
  onToggleSave?: (id: string) => void;
}) {
  const priceDisplay =
    listing.purpose === 'sale'
      ? formatUsd(listing.priceUsd)
      : listing.purpose === 'temporary_care'
        ? 'Temporary Care'
        : listing.adoptionFeeUsd
          ? `${formatUsd(listing.adoptionFeeUsd)} fee`
          : 'Adoption';

  if (view === 'list') {
    return (
      <Card className="group overflow-hidden transition-all duration-200 hover:border-[#0A5C75]/40 hover:shadow-xs">
        <div className="flex flex-col sm:flex-row">
          <Link
            to={`/pets/${listing.slug}`}
            className="relative aspect-[4/3] sm:w-64 sm:shrink-0 overflow-hidden bg-[#F1F4F5]"
          >
            <ImageWithFallback
              src={listing.photos[0]}
              alt={`${listing.name}, ${listing.breed} in ${listing.suburb}, ${listing.city}`}
              fallbackTitle={listing.name}
              className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </Link>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#4F6572]">
                    <span className="font-medium text-[#0A5C75]">{formatPurposeLabel(listing.purpose)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{listing.species}</span>
                    {listing.featured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#EA580C]">Featured</span>
                      </>
                    )}
                    {listing.urgentAdoption && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#C84A08]">Urgent home needed</span>
                      </>
                    )}
                  </div>
                  <Link to={`/pets/${listing.slug}`} className="mt-1 block">
                    <h3 className="font-display text-xl font-semibold text-[#05384B] group-hover:text-[#EA580C] transition-colors">
                      {listing.name} — {listing.breed}
                    </h3>
                  </Link>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono-tabular text-base font-semibold text-[#05384B]">{priceDisplay}</p>
                </div>
              </div>
              <p className="mt-2 text-sm text-[#4F6572] line-clamp-2">{listing.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4F6572]">
                <span>{formatAgeWeeks(listing.ageWeeks)}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{listing.sex}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0A5C75]" />
                  <span>{listing.suburb}, {listing.city}</span>
                </span>
                {listing.health.vaccinated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#157347]">
                      <Syringe className="h-3.5 w-3.5 shrink-0" />
                      Vaccinated
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6ECEE] pt-3.5">
              <VerificationBadge verified={listing.ownerVerified} label={listing.ownerVerificationLabel} compact />
              <div className="flex items-center gap-2">
                {onToggleSave && (
                  <button
                    type="button"
                    onClick={() => onToggleSave(listing.id)}
                    aria-label={isSaved ? `Remove ${listing.name} from favourites` : `Save ${listing.name}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[var(--petnest-border)] text-[#4F6572] hover:border-[#EA580C]/40 hover:text-[#EA580C] transition-colors cursor-pointer"
                  >
                    <Heart className={cn('h-4 w-4', isSaved && 'fill-[#EA580C] text-[#EA580C]')} />
                  </button>
                )}
                <Button asChild size="sm" variant="outline">
                  <Link to={`/pets/${listing.slug}`}>View profile</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A5C75]/40 hover:shadow-sm">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F1F4F5]">
        <Link to={`/pets/${listing.slug}`} className="block h-full w-full">
          <ImageWithFallback
            src={listing.photos[0]}
            alt={`${listing.name}, ${listing.breed} in ${listing.suburb}, ${listing.city}`}
            fallbackTitle={listing.name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(listing.id)}
            aria-label={isSaved ? `Remove ${listing.name} from favourites` : `Save ${listing.name}`}
            className="absolute right-2.5 top-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-[#05384B] shadow-xs transition-colors hover:bg-white hover:text-[#EA580C] cursor-pointer"
          >
            <Heart className={cn('h-4 w-4', isSaved && 'fill-[#EA580C] text-[#EA580C]')} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#4F6572]">
          <span className="truncate">
            <span className="font-medium text-[#0A5C75]">{formatPurposeLabel(listing.purpose)}</span>
            {listing.featured && <span className="font-semibold text-[#EA580C]"> · Featured</span>}
            {listing.urgentAdoption && <span className="text-[#C84A08] font-medium"> · Urgent</span>}
          </span>
          <span className="font-mono-tabular text-sm font-semibold text-[#05384B] shrink-0">{priceDisplay}</span>
        </div>

        <Link to={`/pets/${listing.slug}`} className="mt-1.5 block">
          <h3 className="font-display text-lg font-semibold text-[#05384B] group-hover:text-[#EA580C] transition-colors truncate">
            {listing.name}
          </h3>
          <p className="text-sm text-[#4F6572] truncate">{listing.breed}</p>
        </Link>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4F6572]">
          <span>{formatAgeWeeks(listing.ageWeeks)}</span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{listing.sex}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 min-w-0">
            <MapPin className="h-3 w-3 shrink-0 text-[#0A5C75]" />
            <span className="truncate">
              {listing.suburb}, {listing.city}
            </span>
          </span>
        </div>

        <div className="mt-auto pt-3.5 border-t border-[#E6ECEE] flex items-center justify-between gap-2">
          <VerificationBadge verified={listing.ownerVerified} label={listing.ownerVerificationLabel} compact />
          {listing.health.vaccinated && (
            <span className="inline-flex items-center gap-1 text-xs text-[#157347] shrink-0">
              <Syringe className="h-3 w-3 shrink-0" />
              Vaccinated
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

export function BreederCard({ breeder }: { breeder: BreederSummary }) {
  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A5C75]/40">
      <Link to={`/breeders/${breeder.slug}`} className="aspect-[4/3] overflow-hidden bg-[#F1F4F5] block">
        <ImageWithFallback
          src={breeder.coverImage}
          alt={breeder.name}
          fallbackTitle={breeder.name}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <VerificationBadge
          verified={breeder.verified}
          label={breeder.verified ? 'Verified Breeder' : 'Registered Breeder'}
          foundingMember={breeder.foundingMember}
        />
        <Link to={`/breeders/${breeder.slug}`} className="mt-2 block">
          <h3 className="font-display text-lg font-semibold text-[#05384B] group-hover:text-[#EA580C] transition-colors">
            {breeder.name}
          </h3>
        </Link>
        <p className="mt-1 text-sm text-[#4F6572] line-clamp-2">{breeder.tagline}</p>
        <div className="mt-3 text-xs text-[#4F6572] space-y-1">
          <p>
            <strong className="font-medium text-[#0B2532]">Breeds:</strong> {breeder.breedsKept.join(', ')}
          </p>
          <p className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0A5C75]" />
            <span>
              {breeder.suburb}, {breeder.city} · <span className="font-mono-tabular">{breeder.activeListingCount}</span> active listing
              {breeder.activeListingCount === 1 ? '' : 's'}
            </span>
          </p>
        </div>
      </div>
    </Card>
  );
}

export function ShelterCard({ shelter }: { shelter: ShelterSummary }) {
  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A5C75]/40">
      <Link to={`/shelters/${shelter.slug}`} className="aspect-[4/3] overflow-hidden bg-[#F1F4F5] block">
        <ImageWithFallback
          src={shelter.coverImage}
          alt={shelter.name}
          fallbackTitle={shelter.name}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <VerificationBadge verified={shelter.verified} label="Verified Shelter" compact />
          {shelter.urgentCount > 0 && (
            <span className="text-xs font-medium text-[#C84A08]">{shelter.urgentCount} urgent adoption</span>
          )}
        </div>
        <Link to={`/shelters/${shelter.slug}`} className="mt-2 block">
          <h3 className="font-display text-lg font-semibold text-[#05384B] group-hover:text-[#EA580C] transition-colors">
            {shelter.name}
          </h3>
        </Link>
        <p className="mt-1 text-sm text-[#4F6572] line-clamp-2">{shelter.urgentNeeds || shelter.tagline}</p>
        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-[#4F6572]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0A5C75]" />
            <span className="truncate">{shelter.suburb}, {shelter.city}</span>
          </span>
          <span className="font-medium text-[#05384B] font-mono-tabular shrink-0">
            {shelter.activeListingCount} pets waiting
          </span>
        </div>
      </div>
    </Card>
  );
}

export function ProviderCard({ provider }: { provider: ServiceProviderSummary }) {
  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A5C75]/40">
      <Link
        to={`/services/${provider.category}/${provider.slug}`}
        className="aspect-[4/3] overflow-hidden bg-[#F1F4F5] block"
      >
        <ImageWithFallback
          src={provider.coverImage}
          alt={provider.name}
          fallbackTitle={provider.name}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <VerificationBadge
            verified={provider.verified}
            label={provider.verified ? 'Verified Provider' : 'Listed Provider'}
            foundingMember={provider.foundingMember}
            compact
          />
          <span className={cn('text-xs font-medium', provider.openNow ? 'text-[#157347]' : 'text-[#4F6572]')}>
            {provider.openNow ? 'Open now' : 'Closed'}
          </span>
        </div>
        <Link to={`/services/${provider.category}/${provider.slug}`} className="mt-2 block">
          <h3 className="font-display text-lg font-semibold text-[#05384B] group-hover:text-[#EA580C] transition-colors">
            {provider.name}
          </h3>
        </Link>
        <p className="mt-1 text-sm text-[#4F6572] line-clamp-2">{provider.tagline}</p>
        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-[#4F6572]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0A5C75]" />
            <span className="truncate">{provider.suburb}, {provider.city}</span>
          </span>
          {provider.priceGuides[0] && (
            <span className="font-mono-tabular font-medium text-[#05384B] shrink-0">
              From {provider.priceGuides[0].guide}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

export function HealthTimeline({ records }: { records: VaccinationRecord[] }) {
  if (!records || records.length === 0) {
    return (
      <p className="text-sm text-[#4F6572]">
        No individual vaccination or deworming dates uploaded yet. Ask to view the original vet card in person.
      </p>
    );
  }
  return (
    <ol className="space-y-4">
      {records.map((rec, idx) => (
        <li key={rec.id} className="flex gap-3.5">
          <div className="flex flex-col items-center shrink-0">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EAF4F7] text-[#0A5C75] ring-1 ring-[#BCE0EC]">
              {rec.type === 'vet_check' ? <Stethoscope className="h-3.5 w-3.5" /> : <Syringe className="h-3.5 w-3.5" />}
            </span>
            {idx < records.length - 1 && <span aria-hidden="true" className="mt-1.5 w-px flex-1 bg-[var(--petnest-border)]" />}
          </div>
          <div className="flex-1 min-w-0 pb-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-[#05384B]">{rec.name}</p>
              <span className="font-mono-tabular text-xs text-[#4F6572]">{formatDateShort(rec.date)}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#4F6572]">
              {rec.vetClinic && <span>{rec.vetClinic}</span>}
              {rec.nextDueDate && <span>Next due: {formatDateShort(rec.nextDueDate)}</span>}
              {rec.verifiedByVet && <span className="text-[#157347] font-medium">Vet card noted</span>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ListingStatusTimeline({ items }: { items: { status: string; date: string; note?: string }[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, idx) => (
        <li key={`${item.status}-${idx}`} className="flex gap-3">
          <div className="flex flex-col items-center shrink-0 pt-0.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#05384B] text-white">
              <Clock className="h-2.5 w-2.5" />
            </span>
            {idx < items.length - 1 && <span aria-hidden="true" className="mt-1 w-px flex-1 bg-[var(--petnest-border)]" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#05384B] capitalize">{item.status.replace('_', ' ')}</span>
              <span className="font-mono-tabular text-[11px] text-[#4F6572]">{formatDateShort(item.date)}</span>
            </div>
            {item.note && <p className="mt-0.5 text-xs text-[#4F6572]">{item.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PricingCard({
  plan,
  currentPlanCode,
  onSelect,
  loading,
}: {
  plan: PricingPlan;
  currentPlanCode?: string;
  onSelect?: (plan: PricingPlan) => void;
  loading?: boolean;
}) {
  const isCurrent = currentPlanCode === plan.code;
  return (
    <Card
      className={cn(
        'flex flex-col p-6 transition-colors',
        plan.highlighted && 'border-[#EA580C] ring-1 ring-[#EA580C]/25'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#0A5C75]">{plan.audience}</p>
          <h3 className="mt-1 font-display text-xl font-semibold text-[#05384B]">{plan.name}</h3>
        </div>
        {!plan.mvpAvailable && <StatusText tone="amber">Post-MVP</StatusText>}
        {plan.highlighted && plan.mvpAvailable && <StatusText tone="orange">Popular</StatusText>}
      </div>

      <div className="mt-4 pb-4 border-b border-[#E6ECEE]">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono-tabular text-3xl font-semibold text-[#05384B]">
            {plan.priceUsd === 0 ? '$0' : `$${plan.priceUsd}`}
          </span>
          <span className="text-sm text-[#4F6572]">{plan.billingLabel}</span>
        </div>
        <p className="mt-1 text-xs text-[#4F6572]">{plan.validityNote}</p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs bg-[#FAF9F6] border border-[var(--petnest-border)]/70 rounded-lg p-3">
        <div>
          <dt className="text-[#4F6572]">Listings</dt>
          <dd className="font-medium text-[#05384B] mt-0.5">{plan.limits.activeListings}</dd>
        </div>
        <div>
          <dt className="text-[#4F6572]">Featured slots</dt>
          <dd className="font-medium text-[#05384B] mt-0.5">{plan.limits.featuredSlots}</dd>
        </div>
      </dl>

      <ul className="mt-4 space-y-2.5 text-sm text-[#0B2532] flex-1">
        {plan.benefits.map((b) => (
          <li key={b} className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0A5C75]" />
            <span>{b}</span>
          </li>
        ))}
      </ul>

      <p className="mt-4 pt-3 border-t border-[#E6ECEE] text-xs text-[#4F6572]">{plan.eligibility}</p>

      {onSelect && (
        <Button
          className="mt-5 w-full"
          variant={isCurrent ? 'outline' : plan.highlighted ? 'brand' : 'navy'}
          disabled={isCurrent || !plan.mvpAvailable || loading}
          onClick={() => onSelect(plan)}
        >
          {isCurrent ? 'Current plan' : !plan.mvpAvailable ? 'Rolling out after MVP' : `Choose ${plan.name}`}
        </Button>
      )}
    </Card>
  );
}

export function ImageGallery({ images, alt }: { images: string[]; alt: string }) {
  const safeImages = images.length > 0 ? images : [''];
  const [active, setActive] = useState(0);

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--petnest-border)] bg-[#F1F4F5]">
        <ImageWithFallback
          src={safeImages[active] || safeImages[0]}
          alt={alt}
          fallbackTitle={alt}
          loading="eager"
          className="h-full w-full"
        />
      </div>
      {safeImages.length > 1 && (
        <div className="grid grid-cols-5 gap-2.5">
          {safeImages.map((img, i) => (
            <button
              key={`${img}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`View photo ${i + 1} of ${safeImages.length}`}
              className={cn(
                'aspect-[4/3] overflow-hidden rounded-lg border-2 transition-all cursor-pointer',
                active === i ? 'border-[#EA580C]' : 'border-transparent opacity-75 hover:opacity-100'
              )}
            >
              <ImageWithFallback src={img} alt={`${alt} thumbnail ${i + 1}`} className="h-full w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function UploadDropzone({
  photos,
  onChange,
  maxPhotos = 10,
}: {
  photos: string[];
  onChange: (next: string[]) => void;
  maxPhotos?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const remaining = Math.max(0, maxPhotos - photos.length);
    const chosen = Array.from(files).slice(0, remaining);
    const dataUrls: string[] = [];
    for (const file of chosen) {
      if (!file.type.startsWith('image/')) continue;
      if (file.size > 1_800_000) continue;
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      if (url) dataUrls.push(url);
    }
    onChange([...photos, ...dataUrls]);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <div
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--petnest-border-strong)] bg-[#FAF9F6] px-5 py-7 text-center transition-colors hover:border-[#EA580C] hover:bg-[#FFF3E8]/50 cursor-pointer"
      >
        <Upload className="h-6 w-6 text-[#EA580C] mb-2" />
        <p className="text-sm font-medium text-[#05384B]">
          {uploading ? 'Processing photos...' : 'Upload clear daylight photos'}
        </p>
        <p className="mt-1 text-xs text-[#4F6572]">
          JPG, PNG, or WebP up to 1.8MB each · {photos.length}/{maxPhotos} uploaded
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
          {photos.map((src, idx) => (
            <div key={`${idx}-${src.slice(0, 24)}`} className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[var(--petnest-border)]">
              <ImageWithFallback src={src} alt={`Upload ${idx + 1}`} className="h-full w-full" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => onChange(photos.filter((_, i) => i !== idx))}
                className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#05384B]/90 text-white shadow-xs transition-colors hover:bg-[#B91C1C] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
