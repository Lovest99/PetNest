import React, { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as DropdownPrimitive from '@radix-ui/react-dropdown-menu';
import { AlertTriangle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PETNEST_BRAND_ASSETS } from '@/src/components/brand/PetNestLogo';
import { cn } from '@/src/lib/utils';

import { Button, buttonVariants, type ButtonProps } from './button';
export { Button, buttonVariants, type ButtonProps };
export { Input, Textarea, type InputProps, type TextareaProps } from './input';
export {
  Select,
  SelectRoot,
  RadixSelect,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  type SelectProps,
} from './select';
export { Label, FormField, type FormFieldProps } from './form-field';

// ============================================================================
// SURFACE CARD (Single-elevation discipline, subtle hairline border)
// ============================================================================
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-xl border border-[var(--petnest-border)] bg-[var(--petnest-surface)] text-[var(--petnest-ink)]', className)}
      {...props}
    />
  );
}

// ============================================================================
// SEMANTIC STATUS TEXT (Zero-pill discipline: crisp unboxed/subtle typographic status)
// ============================================================================
export function StatusText({
  tone = 'muted',
  children,
  className,
}: {
  tone?: 'emerald' | 'amber' | 'crimson' | 'navy' | 'muted' | 'orange';
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<string, string> = {
    emerald: 'text-[#157347] bg-[#ECFDF3]',
    orange: 'text-[#C84A08] bg-[#FFF3E8]',
    amber: 'text-[#92400E] bg-[#FEF3C7]',
    crimson: 'text-[#991B1B] bg-[#FEE2E2]',
    navy: 'text-[#05384B] bg-[#EAF4F7]',
    muted: 'text-[#4F6572] bg-[#F1F4F5]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        styles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

// ============================================================================
// DIALOG & MOBILE BOTTOM SHEET (Radix UI)
// ============================================================================
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  title,
  description,
  children,
}: {
  className?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#032635]/55 backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--petnest-border)] bg-white p-6 shadow-xl',
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <DialogPrimitive.Title className="font-display text-xl font-semibold text-[#05384B]">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-1 text-sm text-[#4F6572]">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-lg text-[#4F6572] hover:bg-[#F1F4F5] hover:text-[#05384B] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DrawerSheet({
  open,
  onOpenChange,
  title,
  side = 'bottom',
  noPadding = false,
  dark = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  side?: 'bottom' | 'left' | 'right';
  noPadding?: boolean;
  dark?: boolean;
  children: React.ReactNode;
}) {
  const posClass =
    side === 'bottom'
      ? 'inset-x-0 bottom-0 max-h-[88vh] rounded-t-2xl border-t'
      : side === 'left'
        ? 'inset-y-0 left-0 w-[86vw] max-w-sm border-r'
        : 'inset-y-0 right-0 w-[86vw] max-w-md border-l';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#032635]/55 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          className={cn(
            'fixed z-50 flex flex-col shadow-xl focus:outline-none',
            dark
              ? 'border-white/10 bg-[#032635] text-[#D7E6EC]'
              : 'border-[var(--petnest-border)] bg-white text-[#0B2532]',
            posClass
          )}
        >
          {side === 'bottom' && (
            <div className={cn('mx-auto mt-3 h-1.5 w-10 rounded-full', dark ? 'bg-white/20' : 'bg-[#C5D1D7]')} />
          )}
          <div
            className={cn(
              'flex items-center justify-between border-b px-5 py-3',
              dark ? 'border-white/10' : 'border-[var(--petnest-border)]'
            )}
          >
            <DialogPrimitive.Title
              className={cn('font-display text-lg font-semibold', dark ? 'text-white' : 'text-[#05384B]')}
            >
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close drawer"
              className={cn(
                'min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer',
                dark
                  ? 'text-[#B4CED8] hover:bg-white/10 hover:text-white'
                  : 'text-[#4F6572] hover:bg-[#F1F4F5] hover:text-[#05384B]'
              )}
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <div className={cn('flex-1 overflow-y-auto', !noPadding && 'p-5')}>{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// ============================================================================
// TOOLTIP (Radix UI)
// ============================================================================
export const TooltipProvider = TooltipPrimitive.Provider;

export function InfoTooltip({ content, children }: { content: string; children: React.ReactNode }) {
  return (
    <TooltipPrimitive.Root delayDuration={180}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-50 max-w-xs rounded-lg bg-[#05384B] px-3 py-2 text-xs leading-relaxed text-[#FAF9F6] shadow-md"
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-[#05384B]" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

// ============================================================================
// TABS & DROPDOWN MENU (Radix UI)
// ============================================================================
export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

export function TabsList({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex items-center gap-1 rounded-lg bg-[#F1F4F5] p-1 overflow-x-auto max-w-full',
        className
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'min-h-[36px] whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-sm font-medium text-[#4F6572] transition-colors data-[state=active]:bg-white data-[state=active]:text-[#05384B] data-[state=active]:shadow-xs cursor-pointer',
        className
      )}
      {...props}
    />
  );
}

export const DropdownMenu = DropdownPrimitive.Root;
export const DropdownMenuTrigger = DropdownPrimitive.Trigger;

export function DropdownMenuContent({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownPrimitive.Content>) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        sideOffset={6}
        align="end"
        className={cn(
          'z-50 min-w-[210px] rounded-xl border border-[var(--petnest-border)] bg-white p-1.5 shadow-lg',
          className
        )}
        {...props}
      />
    </DropdownPrimitive.Portal>
  );
}

export function DropdownMenuItem({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownPrimitive.Item>) {
  return (
    <DropdownPrimitive.Item
      className={cn(
        'flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#0B2532] outline-none hover:bg-[#F1F4F5] focus:bg-[#F1F4F5]',
        className
      )}
      {...props}
    />
  );
}

// ============================================================================
// FEEDBACK STATES: SKELETON, EMPTY STATE, ERROR STATE, CONFIRM DIALOG, PAGINATION
// ============================================================================
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-[#E4ECEF]', className)} />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--petnest-border)] bg-white px-6 py-12 text-center">
      <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4F7] p-2.5">
        <img
          src={PETNEST_BRAND_ASSETS.iconPng192}
          alt=""
          aria-hidden="true"
          className="h-9 w-9 object-contain"
        />
      </div>
      <h3 className="font-display text-lg font-semibold text-[#05384B]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4F6572]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load this section',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#F3C5C5] bg-[#FFF8F8] px-6 py-8 text-center" role="alert">
      <AlertTriangle className="mx-auto mb-2.5 h-6 w-6 text-[#B91C1C]" />
      <h3 className="font-display text-lg font-semibold text-[#05384B]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#4F6572]">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  loading = false,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  loading?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button variant={destructive ? 'destructive' : 'primary'} onClick={onConfirm} disabled={loading}>
            {loading ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-between gap-4 border-t border-[var(--petnest-border)] pt-5">
      <p className="text-sm text-[#4F6572] tabular-nums">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}

// ============================================================================
// ZERO-BROKEN-IMAGE FALLBACK COMPONENT
// ============================================================================
export function ImageWithFallback({
  src,
  alt,
  className,
  fallbackTitle,
  loading = 'lazy',
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center bg-[#EAF4F7] text-[#4F6572] p-4 text-center',
          className
        )}
        role="img"
        aria-label={alt}
      >
        <img
          src={PETNEST_BRAND_ASSETS.iconPng192}
          alt=""
          aria-hidden="true"
          className="h-10 w-10 object-contain opacity-80 mb-1.5"
        />
        {fallbackTitle && <span className="text-xs font-medium text-[#05384B] line-clamp-1">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  );
}
