import { useEffect } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ListingPurpose, ListingStatus } from '@/src/types/petnest';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatUsd(amount: number | null | undefined, zeroLabel = 'Free'): string {
  if (amount === null || amount === undefined) return 'Enquire';
  if (amount === 0) return zeroLabel;
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: amount % 1 === 0 ? 0 : 2 })}`;
}

export function formatAgeWeeks(weeks: number): string {
  if (weeks < 16) return `${weeks} week${weeks === 1 ? '' : 's'}`;
  if (weeks < 104) {
    const months = Math.round(weeks / 4.33);
    return `${months} month${months === 1 ? '' : 's'}`;
  }
  const years = Math.floor(weeks / 52);
  return `${years} year${years === 1 ? '' : 's'}`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatPurposeLabel(purpose: ListingPurpose): string {
  switch (purpose) {
    case 'adoption':
      return 'Adoption';
    case 'sale':
      return 'For Sale';
    case 'rehoming':
      return 'Rehoming';
    case 'temporary_care':
      return 'Temporary Care';
  }
}

export function formatListingStatus(status: ListingStatus): { label: string; tone: 'emerald' | 'amber' | 'crimson' | 'navy' | 'muted' } {
  switch (status) {
    case 'live':
      return { label: 'Live', tone: 'emerald' };
    case 'pending_review':
      return { label: 'Pending review', tone: 'amber' };
    case 'changes_requested':
      return { label: 'Changes requested', tone: 'amber' };
    case 'reserved':
      return { label: 'Reserved', tone: 'navy' };
    case 'adopted':
      return { label: 'Adopted', tone: 'emerald' };
    case 'sold':
      return { label: 'Sold', tone: 'navy' };
    case 'rejected':
      return { label: 'Rejected', tone: 'crimson' };
    case 'expired':
      return { label: 'Expired', tone: 'muted' };
    default:
      return { label: 'Draft', tone: 'muted' };
  }
}

export function buildWhatsappUrl(phone?: string, message?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  const encoded = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${encoded}`;
}

export function isValidVideoLink(url?: string): boolean {
  if (!url || !url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return ['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com', 'tiktok.com', 'www.tiktok.com', 'vm.tiktok.com'].includes(host);
  } catch {
    return false;
  }
}

export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title.includes('PetNest') ? title : `${title} | PetNest Zimbabwe`;
    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', description);
    }
  }, [title, description]);
}
