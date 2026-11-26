import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  MapPin,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { cn } from '@/src/lib/utils';

// ============================================================================
// CRISP VECTOR COUNTRY FLAGS (Zimbabwe primary + SADC/Diaspora codes)
// ============================================================================
export type SupportedCountryCode = 'ZW' | 'ZA' | 'BW' | 'ZM' | 'NA' | 'GB' | 'US';

const DIAL_TO_ISO: Record<string, SupportedCountryCode> = {
  '+263': 'ZW',
  '+27': 'ZA',
  '+267': 'BW',
  '+260': 'ZM',
  '+264': 'NA',
  '+44': 'GB',
  '+1': 'US',
};

export function dialCodeToCountry(dialCode?: string): SupportedCountryCode {
  if (!dialCode) return 'ZW';
  return DIAL_TO_ISO[dialCode.trim()] || 'ZW';
}

export function CountryFlag({
  country,
  code,
  size = 'sm',
  className,
}: {
  country?: SupportedCountryCode;
  code?: SupportedCountryCode;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const resolved = code || country || 'ZW';
  const dims = {
    xs: 'h-3.5 w-5',
    sm: 'h-4 w-6',
    md: 'h-5 w-7',
    lg: 'h-6 w-9',
  }[size];

  if (resolved === 'ZA') {
    return (
      <svg
        viewBox="0 0 28 18"
        aria-label="South Africa flag"
        className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10', className)}
      >
        <rect width="28" height="18" fill="#002395" />
        <rect width="28" height="9" fill="#DE3831" />
        <path d="M0,0 L12,9 L0,18 Z" fill="#000000" />
        <path d="M0,0 L12,9 L28,9" fill="none" stroke="#FFFFFF" strokeWidth="5.2" />
        <path d="M0,18 L12,9 L28,9" fill="none" stroke="#FFFFFF" strokeWidth="5.2" />
        <path d="M0,0 L12,9 L28,9" fill="none" stroke="#007A4D" strokeWidth="3.2" />
        <path d="M0,18 L12,9 L28,9" fill="none" stroke="#007A4D" strokeWidth="3.2" />
        <path d="M0,2.6 L8.5,9 L0,15.4" fill="none" stroke="#FFB612" strokeWidth="1.2" />
      </svg>
    );
  }

  if (resolved === 'BW') {
    return (
      <svg
        viewBox="0 0 28 18"
        aria-label="Botswana flag"
        className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10', className)}
      >
        <rect width="28" height="18" fill="#6DA9D2" />
        <rect y="6" width="28" height="6" fill="#FFFFFF" />
        <rect y="7" width="28" height="4" fill="#111111" />
      </svg>
    );
  }

  if (resolved === 'ZM') {
    return (
      <svg
        viewBox="0 0 28 18"
        aria-label="Zambia flag"
        className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10', className)}
      >
        <rect width="28" height="18" fill="#198A00" />
        <rect x="18" y="6" width="3.3" height="12" fill="#DE2010" />
        <rect x="21.3" y="6" width="3.3" height="12" fill="#111111" />
        <rect x="24.6" y="6" width="3.4" height="12" fill="#EF7D00" />
        <path d="M20 3.8 L23 2.5 L26 3.8 L23 4.8 Z" fill="#EF7D00" />
      </svg>
    );
  }

  if (resolved === 'NA') {
    return (
      <svg
        viewBox="0 0 28 18"
        aria-label="Namibia flag"
        className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10', className)}
      >
        <rect width="28" height="18" fill="#003580" />
        <polygon points="0,18 28,0 28,18" fill="#009543" />
        <line x1="0" y1="18" x2="28" y2="0" stroke="#FFFFFF" strokeWidth="5.4" />
        <line x1="0" y1="18" x2="28" y2="0" stroke="#D21034" strokeWidth="3.6" />
        <circle cx="5.5" cy="4.8" r="2.1" fill="#FFCE00" />
      </svg>
    );
  }

  if (resolved === 'GB') {
    return (
      <svg
        viewBox="0 0 28 18"
        aria-label="United Kingdom flag"
        className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10', className)}
      >
        <rect width="28" height="18" fill="#012169" />
        <line x1="0" y1="0" x2="28" y2="18" stroke="#FFFFFF" strokeWidth="3.4" />
        <line x1="28" y1="0" x2="0" y2="18" stroke="#FFFFFF" strokeWidth="3.4" />
        <line x1="0" y1="0" x2="28" y2="18" stroke="#C8102E" strokeWidth="1.6" />
        <line x1="28" y1="0" x2="0" y2="18" stroke="#C8102E" strokeWidth="1.6" />
        <rect x="11.2" width="5.6" height="18" fill="#FFFFFF" />
        <rect y="6.2" width="28" height="5.6" fill="#FFFFFF" />
        <rect x="12.3" width="3.4" height="18" fill="#C8102E" />
        <rect y="7.3" width="28" height="3.4" fill="#C8102E" />
      </svg>
    );
  }

  if (resolved === 'US') {
    return (
      <svg
        viewBox="0 0 28 18"
        aria-label="United States flag"
        className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10', className)}
      >
        <rect width="28" height="18" fill="#FFFFFF" />
        <rect y="0" width="28" height="2" fill="#B22234" />
        <rect y="4" width="28" height="2" fill="#B22234" />
        <rect y="8" width="28" height="2" fill="#B22234" />
        <rect y="12" width="28" height="2" fill="#B22234" />
        <rect y="16" width="28" height="2" fill="#B22234" />
        <rect width="12" height="10" fill="#3C3B6E" />
      </svg>
    );
  }

  // Default: Republic of Zimbabwe (7 authentic stripes + bordered white triangle + red star + golden Zimbabwe Bird)
  return (
    <svg
      viewBox="0 0 28 18"
      aria-label="Zimbabwe flag"
      className={cn(dims, 'shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/15', className)}
    >
      <rect y="0" width="28" height="2.57" fill="#319208" />
      <rect y="2.57" width="28" height="2.57" fill="#FFD200" />
      <rect y="5.14" width="28" height="2.57" fill="#DE2010" />
      <rect y="7.71" width="28" height="2.58" fill="#111111" />
      <rect y="10.29" width="28" height="2.57" fill="#DE2010" />
      <rect y="12.86" width="28" height="2.57" fill="#FFD200" />
      <rect y="15.43" width="28" height="2.57" fill="#319208" />
      <polygon points="0,0 11.2,9 0,18" fill="#FFFFFF" stroke="#111111" strokeWidth="0.9" strokeLinejoin="round" />
      <polygon
        points="4.3,5.9 5.05,8.0 7.25,8.0 5.45,9.3 6.1,11.4 4.3,10.1 2.5,11.4 3.15,9.3 1.35,8.0 3.55,8.0"
        fill="#DE2010"
      />
      <path d="M3.6,9.7 L4.6,9.7 L5.0,8.2 L4.4,7.6 L3.9,8.1 L3.6,9.7 Z" fill="#FFD200" />
    </svg>
  );
}

// ============================================================================
// GRAPHICAL ZIMBABWE LOCATION BADGE
// ============================================================================
export function ZimbabweLocationBadge({
  city,
  suburb,
  className,
  dark = false,
}: {
  city?: string;
  suburb?: string;
  className?: string;
  dark?: boolean;
}) {
  const label = suburb && city ? `${suburb}, ${city}` : city || 'Nationwide · Zimbabwe';
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
        dark
          ? 'border-white/15 bg-white/8 text-[#FAF9F6]'
          : 'border-[var(--petnest-border)] bg-[var(--petnest-surface)] text-[var(--petnest-teal)]',
        className
      )}
    >
      <CountryFlag code="ZW" size="xs" />
      <MapPin className={cn('h-3.5 w-3.5 shrink-0', dark ? 'text-[#FFA826]' : 'text-[#EA580C]')} />
      <span className="truncate">{label}</span>
      {city && (
        <span className={cn('hidden sm:inline', dark ? 'text-white/55' : 'text-[var(--petnest-muted)]')}>
          · ZW
        </span>
      )}
    </div>
  );
}

// ============================================================================
// GRAPHICAL ZIMBABWE LOCATION MAP VIEW (Explore & Listing Privacy Map)
// ============================================================================
interface ZimCityPoint {
  name: string;
  region: string;
  x: number;
  y: number;
  suburbs: string[];
  coords: string;
}

const ZIM_CITY_POINTS: ZimCityPoint[] = [
  {
    name: 'Harare',
    region: 'Harare Metropolitan',
    x: 258,
    y: 112,
    suburbs: ['Borrowdale', 'Avondale', 'Mount Pleasant', 'Highlands', 'Chisipite', 'Greendale'],
    coords: '17.83° S, 31.05° E',
  },
  {
    name: 'Bulawayo',
    region: 'Bulawayo Metropolitan',
    x: 152,
    y: 205,
    suburbs: ['Hillside', 'Suburbs', 'Burnside', 'Khumalo', 'Matsheumhlope'],
    coords: '20.15° S, 28.58° E',
  },
  {
    name: 'Mutare',
    region: 'Manicaland',
    x: 332,
    y: 152,
    suburbs: ['Murambi', 'Greenside', 'Morningside', 'Fairbridge Park'],
    coords: '18.97° S, 32.67° E',
  },
  {
    name: 'Gweru',
    region: 'Midlands',
    x: 205,
    y: 162,
    suburbs: ['Windsor Park', 'Kopje', 'Lundi Park', 'Daylesford'],
    coords: '19.45° S, 29.82° E',
  },
  {
    name: 'Masvingo',
    region: 'Masvingo Province',
    x: 254,
    y: 208,
    suburbs: ['Rhodene', 'Target Kopje', 'Clipsham', 'Eastvale'],
    coords: '20.07° S, 30.83° E',
  },
  {
    name: 'Victoria Falls',
    region: 'Matabeleland North',
    x: 78,
    y: 118,
    suburbs: ['Low Density', 'Mkhosana', 'Chinotimba'],
    coords: '17.93° S, 25.83° E',
  },
];

export function ZimbabweLocationMapView({
  variant,
  mode,
  activeCity,
  activeSuburb,
  distanceKm,
  onSelectCity,
  className,
}: {
  variant?: 'explore' | 'listing';
  mode?: 'explore' | 'listing';
  activeCity?: string;
  activeSuburb?: string;
  distanceKm?: number;
  onSelectCity?: (city: string) => void;
  className?: string;
}) {
  const resolvedVariant = mode || variant || 'explore';
  const [selectedCityName, setSelectedCityName] = useState<string>(activeCity || 'Harare');
  const currentCity = resolvedVariant === 'listing' ? activeCity || selectedCityName : selectedCityName;
  const focusedPoint =
    ZIM_CITY_POINTS.find((c) => c.name.toLowerCase() === currentCity.toLowerCase()) || ZIM_CITY_POINTS[0];

  const handleCityClick = (cityName: string) => {
    setSelectedCityName(cityName);
    if (onSelectCity) {
      onSelectCity(cityName);
    }
  };

  if (resolvedVariant === 'listing') {
    return (
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-[var(--petnest-border)] bg-[var(--petnest-surface)]',
          className
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--petnest-border)] bg-[var(--petnest-cream)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <CountryFlag code="ZW" size="sm" />
            <div>
              <p className="text-sm font-semibold text-[var(--petnest-teal)]">
                {activeSuburb ? `${activeSuburb}, ${focusedPoint.name}` : focusedPoint.name}, Zimbabwe
              </p>
              <p className="text-xs text-[var(--petnest-muted)]">
                {focusedPoint.region}
                {typeof distanceKm === 'number' ? ` · Approx. ${distanceKm} km from city centre` : ''}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--petnest-teal-hover)]">
            <ShieldCheck className="h-4 w-4 text-[var(--petnest-teal-accent)]" />
            Suburb-only area
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-7 bg-gradient-to-br from-[#032635] via-[#05384B] to-[#084A60] p-4 relative overflow-hidden">
            <ZimbabweSvgCanvas
              points={ZIM_CITY_POINTS}
              activeCity={focusedPoint.name}
              showPrivacyRadius
              interactive={false}
            />
          </div>
          <div className="md:col-span-5 p-5 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--petnest-teal-hover)]">
              <Compass className="h-3.5 w-3.5" />
              <span className="font-mono-tabular">{focusedPoint.coords}</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-[var(--petnest-teal)]">
              Approximate pickup &amp; viewing zone
            </h3>
            <p className="text-xs leading-relaxed text-[var(--petnest-muted)]">
              To protect families, breeders, and animals, PetNest displays only the{' '}
              <strong className="text-[var(--petnest-ink)]">{activeSuburb || focusedPoint.name}</strong> suburb radius.
              Arrange in-person viewings in daylight or at a registered veterinary clinic before making any payment.
            </p>
            <div className="pt-1">
              <Button asChild variant="outline" size="sm">
                <Link to={`/pets?city=${encodeURIComponent(focusedPoint.name)}`}>
                  <Navigation className="h-3.5 w-3.5 text-[var(--petnest-teal-accent)]" />
                  More pets in {focusedPoint.name}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-[var(--petnest-border)] bg-[var(--petnest-surface)]',
        className
      )}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Graphical Map Canvas */}
        <div className="lg:col-span-7 bg-gradient-to-br from-[#032635] via-[#05384B] to-[#084A60] p-6 sm:p-8 text-white relative overflow-hidden flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="inline-flex items-center gap-2.5">
              <CountryFlag code="ZW" size="md" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#FFB347]">
                  Zimbabwe Nationwide Coverage
                </p>
                <p className="font-mono-tabular text-[11px] text-white/65">
                  {focusedPoint.name} · {focusedPoint.coords}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs text-[#E2F1F6]">
              <Compass className="h-3.5 w-3.5 text-[#FFA826]" />
              Interactive city map
            </span>
          </div>

          <ZimbabweSvgCanvas
            points={ZIM_CITY_POINTS}
            activeCity={focusedPoint.name}
            onSelectCity={handleCityClick}
            showPrivacyRadius
            interactive
          />

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-[#C6DCE4]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#7EC8DC]" />
              Suburb-level privacy enforced across every Zimbabwean listing
            </span>
            <span className="font-mono-tabular text-[#FFB347]">+263 Verified Network</span>
          </div>
        </div>

        {/* Right Editorial City Selector Panel */}
        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-[var(--petnest-surface)]">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--petnest-teal-hover)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--petnest-teal-accent)]" />
              <span>Browse by city &amp; suburb</span>
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[var(--petnest-teal)] leading-tight">
              Find trusted pets in{' '}
              <span className="text-gradient-editorial">every major Zimbabwe city</span>
            </h2>
            <p className="mt-2 text-sm text-[var(--petnest-muted)] leading-relaxed">
              Select a city on the map or below to inspect verified suburbs, local shelters, and breeders near you.
            </p>

            {/* City Selector Grid */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {ZIM_CITY_POINTS.map((city) => {
                const isSelected = city.name === focusedPoint.name;
                return (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => handleCityClick(city.name)}
                    className={cn(
                      'min-h-[48px] rounded-lg border px-3 py-2.5 text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-2',
                      isSelected
                        ? 'border-[#EA580C] bg-[#FFF3E8] text-[#05384B] shadow-2xs'
                        : 'border-[var(--petnest-border)] bg-[var(--petnest-cream)]/60 text-[var(--petnest-ink)] hover:border-[#0A5C75]/50 hover:bg-[#EAF4F7]/60'
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{city.name}</p>
                      <p className="text-[11px] text-[var(--petnest-muted)] truncate">{city.region}</p>
                    </div>
                    <MapPin
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isSelected ? 'text-[#EA580C]' : 'text-[var(--petnest-muted)]/60'
                      )}
                    />
                  </button>
                );
              })}
            </div>

            {/* Active City Suburbs Preview */}
            <div className="mt-5 rounded-xl border border-[var(--petnest-border)] bg-[var(--petnest-cream)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--petnest-teal)] flex items-center gap-1.5">
                  <CountryFlag code="ZW" size="xs" />
                  Popular suburbs in {focusedPoint.name}
                </p>
                <span className="font-mono-tabular text-[11px] text-[var(--petnest-muted)]">
                  {focusedPoint.suburbs.length} areas
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {focusedPoint.suburbs.map((suburb) => (
                  <Link
                    key={suburb}
                    to={`/pets?city=${encodeURIComponent(focusedPoint.name)}&suburb=${encodeURIComponent(suburb)}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--petnest-border)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--petnest-ink)] hover:border-[#EA580C] hover:text-[#C84A08] transition-colors"
                  >
                    {suburb}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild variant="brand" size="md" className="flex-1">
              <Link to={`/pets?city=${encodeURIComponent(focusedPoint.name)}`}>
                Explore pets in {focusedPoint.name}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="md">
              <Link to={`/services?city=${encodeURIComponent(focusedPoint.name)}`}>
                Local vets
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const ZimbabweLocationView = ZimbabweLocationMapView;

// ============================================================================
// EDITORIAL ZIMBABWE VECTOR MAP CANVAS
// ============================================================================
function ZimbabweSvgCanvas({
  points,
  activeCity,
  onSelectCity,
  showPrivacyRadius,
  interactive,
}: {
  points: ZimCityPoint[];
  activeCity: string;
  onSelectCity?: (city: string) => void;
  showPrivacyRadius?: boolean;
  interactive?: boolean;
}) {
  return (
    <div className="relative w-full">
      <svg
        viewBox="0 0 400 280"
        role="img"
        aria-label={`Map of Zimbabwe highlighting ${activeCity}`}
        className="w-full h-auto max-h-[270px] select-none"
      >
        <defs>
          <linearGradient id="zwLandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0C6E8A" stopOpacity="0.58" />
            <stop offset="55%" stopColor="#063F54" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0A556E" stopOpacity="0.6" />
          </linearGradient>
          <radialGradient id="zwPinHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1">
          <line x1="0" y1="70" x2="400" y2="70" />
          <line x1="0" y1="140" x2="400" y2="140" />
          <line x1="0" y1="210" x2="400" y2="210" />
          <line x1="100" y1="0" x2="100" y2="280" />
          <line x1="200" y1="0" x2="200" y2="280" />
          <line x1="300" y1="0" x2="300" y2="280" />
        </g>

        <path
          d="M 76 116 L 108 104 L 146 84 L 186 52 L 222 36 L 266 38 L 308 48 L 336 74 L 334 114 L 348 152 L 334 198 L 304 236 L 262 252 L 214 252 L 166 238 L 128 214 L 106 184 L 84 152 Z"
          fill="url(#zwLandGrad)"
          stroke="#7EC8DC"
          strokeOpacity="0.6"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        <g stroke="#FFA826" strokeOpacity="0.3" strokeWidth="1.2" strokeDasharray="3 3" fill="none">
          <path d="M 258 112 L 205 162 L 152 205" />
          <path d="M 258 112 L 332 152" />
          <path d="M 258 112 L 254 208" />
          <path d="M 152 205 L 78 118" />
        </g>

        {points.map((pt) => {
          const isActive = pt.name.toLowerCase() === activeCity.toLowerCase();
          return (
            <g
              key={pt.name}
              onClick={() => interactive && onSelectCity?.(pt.name)}
              className={interactive ? 'cursor-pointer' : undefined}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? `Select ${pt.name}, Zimbabwe` : undefined}
              onKeyDown={(e) => {
                if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectCity?.(pt.name);
                }
              }}
            >
              {isActive && showPrivacyRadius && (
                <>
                  <circle cx={pt.x} cy={pt.y} r="28" fill="url(#zwPinHalo)" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="16"
                    fill="none"
                    stroke="#FFA826"
                    strokeOpacity="0.8"
                    strokeWidth="1.2"
                    strokeDasharray="3 2"
                  />
                </>
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 6.5 : 4.2}
                fill={isActive ? '#FF7A00' : '#7EC8DC'}
                stroke="#032635"
                strokeWidth="2"
              />
              <text
                x={pt.x}
                y={pt.y - (isActive ? 13 : 10)}
                textAnchor="middle"
                fill={isActive ? '#FFFFFF' : '#C6DCE4'}
                fontSize={isActive ? '12' : '10.5'}
                fontWeight={isActive ? '700' : '500'}
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                {pt.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============================================================================
// GRAPHICAL COUNTRY DIAL-CODE SELECTOR (Radix Select + Crisp Country Flags)
// ============================================================================
const PHONE_COUNTRIES: { dial: string; iso: SupportedCountryCode; label: string }[] = [
  { dial: '+263', iso: 'ZW', label: 'Zimbabwe' },
  { dial: '+27', iso: 'ZA', label: 'South Africa' },
  { dial: '+267', iso: 'BW', label: 'Botswana' },
  { dial: '+260', iso: 'ZM', label: 'Zambia' },
  { dial: '+44', iso: 'GB', label: 'United Kingdom' },
  { dial: '+1', iso: 'US', label: 'US / Canada' },
];

export function CountryPhoneSelect({
  value,
  onValueChange,
}: {
  value: string;
  onValueChange: (val: string) => void;
}) {
  const current = PHONE_COUNTRIES.find((c) => c.dial === value) || PHONE_COUNTRIES[0];
  return (
    <RadixSelect value={current.dial} onValueChange={onValueChange}>
      <SelectTrigger aria-label="Country dial code">
        <SelectValue>
          <span className="inline-flex items-center gap-2 font-mono-tabular text-sm">
            <CountryFlag code={current.iso} size="xs" />
            <span>{current.dial}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {PHONE_COUNTRIES.map((c) => (
          <SelectItem key={c.dial} value={c.dial}>
            <span className="inline-flex items-center gap-2">
              <CountryFlag code={c.iso} size="xs" />
              <span className="font-mono-tabular font-medium">{c.dial}</span>
              <span className="text-xs text-[var(--petnest-muted)]">{c.label}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </RadixSelect>
  );
}
