import { cn } from '@/src/lib/utils';

export const PETNEST_BRAND_ASSETS = {
  horizontal: '/assets/aistudio/petnest-horizontal_dea3f9a8.svg',
  icon: '/assets/aistudio/petnest-icon_7527d8eb.svg',
  wordmark: '/assets/aistudio/petnest-wordmark_f8c9a5c9.svg',
  iconPng192: '/assets/aistudio/favicon-192x192_e61ddd45.png',
  iconPng256: '/assets/aistudio/favicon-256x256_47f5253c.png',
  iconPng512: '/assets/aistudio/favicon-512x512_860662e0.png',
} as const;

export interface PetNestLogoProps {
  className?: string;
  inverted?: boolean;
  iconOnly?: boolean;
  variant?: 'horizontal' | 'icon' | 'wordmark';
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const HEIGHT_CLASSES: Record<'horizontal' | 'icon' | 'wordmark', Record<'xs' | 'sm' | 'md' | 'lg', string>> = {
  horizontal: {
    xs: 'h-7 w-auto',
    sm: 'h-8 sm:h-9 w-auto',
    md: 'h-9 sm:h-11 w-auto',
    lg: 'h-12 sm:h-14 w-auto',
  },
  icon: {
    xs: 'h-6 w-6',
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-14 w-14',
  },
  wordmark: {
    xs: 'h-6 w-auto',
    sm: 'h-8 w-auto',
    md: 'h-10 w-auto',
    lg: 'h-12 w-auto',
  },
};

/**
 * Official PetNest Zimbabwe Brand Lockup component.
 * Uses the approved horizontal lockup, icon mark, and wordmark SVGs.
 * On dark petrol-teal surfaces (`inverted`), renders inside a crisp white emblem plaque
 * so the official petrol-teal & sunset-orange artwork maintains 100% fidelity and contrast.
 */
export function PetNestLogo({
  className,
  inverted = false,
  iconOnly = false,
  variant = 'horizontal',
  size = 'md',
}: PetNestLogoProps) {
  const resolvedVariant = iconOnly ? 'icon' : variant;
  const src =
    resolvedVariant === 'icon'
      ? size === 'lg'
        ? PETNEST_BRAND_ASSETS.iconPng256
        : PETNEST_BRAND_ASSETS.iconPng192
      : PETNEST_BRAND_ASSETS[resolvedVariant];
  const alt =
    resolvedVariant === 'icon'
      ? 'PetNest'
      : 'PetNest — Where Pets Find Their Home';

  const img = (
    <img
      src={src}
      alt={alt}
      decoding="async"
      draggable={false}
      className={cn(
        'object-contain shrink-0 select-none',
        HEIGHT_CLASSES[resolvedVariant][size]
      )}
    />
  );

  if (inverted) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-white/25 shrink-0 select-none',
          resolvedVariant === 'icon' ? 'p-1.5' : 'px-3 py-1.5',
          className
        )}
      >
        {img}
      </span>
    );
  }

  return (
    <span className={cn('inline-flex items-center shrink-0 select-none', className)}>
      {img}
    </span>
  );
}
