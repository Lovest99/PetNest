import React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/src/lib/utils';

// ============================================================================
// NATIVE ACCESSIBLE SELECT (token-driven, custom chevron, optional leading icon)
// ============================================================================
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  leftIcon?: React.ReactNode;
  leadingIcon?: React.ReactNode;
  invalid?: boolean;
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, leftIcon, leadingIcon, invalid, hasError, ...props }, ref) => {
    const startIcon = leadingIcon ?? leftIcon;
    const isInvalid = Boolean(invalid || hasError || props['aria-invalid'] === true || props['aria-invalid'] === 'true');
    return (
      <div className="relative flex items-center w-full">
        {startIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 inline-flex items-center text-[var(--petnest-muted)]"
          >
            {startIcon}
          </span>
        )}
        <select
          ref={ref}
          aria-invalid={isInvalid || undefined}
          className={cn(
            'flex min-h-[44px] w-full appearance-none rounded-[var(--radius)] border bg-[var(--petnest-surface)] px-3.5 pr-10 py-2 text-sm text-[var(--petnest-ink)]',
            'transition-colors duration-150 cursor-pointer',
            'focus:border-[var(--petnest-teal-accent)] focus:ring-2 focus:ring-[var(--petnest-teal-accent)]/15 focus:outline-none',
            'disabled:cursor-not-allowed disabled:bg-[var(--petnest-surface-muted)] disabled:opacity-75',
            isInvalid
              ? 'border-[var(--petnest-crimson)] focus:border-[var(--petnest-crimson)] focus:ring-[var(--petnest-crimson)]/15'
              : 'border-[var(--petnest-border-strong)] hover:border-[var(--petnest-teal)]/40',
            startIcon && 'pl-10',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 h-4 w-4 text-[var(--petnest-muted)]"
        />
      </div>
    );
  }
);
Select.displayName = 'Select';

// ============================================================================
// RADIX UI SHADCN COMPOSABLE SELECT PRIMITIVES (token-driven)
// ============================================================================
export const SelectRoot = SelectPrimitive.Root;
export const RadixSelect = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[var(--radius)] border border-[var(--petnest-border-strong)] bg-[var(--petnest-surface)] px-3.5 py-2 text-sm text-[var(--petnest-ink)]',
      'placeholder:text-[var(--petnest-muted)] transition-colors duration-150 cursor-pointer',
      'focus:border-[var(--petnest-teal-accent)] focus:ring-2 focus:ring-[var(--petnest-teal-accent)]/15 focus:outline-none',
      'disabled:cursor-not-allowed disabled:bg-[var(--petnest-surface-muted)] disabled:opacity-75',
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 text-[var(--petnest-muted)] shrink-0" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = 'SelectTrigger';

export const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      position={position}
      className={cn(
        'relative z-50 max-h-80 min-w-[8rem] overflow-hidden rounded-[var(--radius)] border border-[var(--petnest-border)] bg-[var(--petnest-surface)] text-[var(--petnest-ink)] shadow-lg',
        position === 'popper' && 'translate-y-1',
        className
      )}
      {...props}
    >
      <SelectPrimitive.ScrollUpButton className="flex items-center justify-center py-1 text-[var(--petnest-muted)]">
        <ChevronUp className="h-4 w-4" />
      </SelectPrimitive.ScrollUpButton>
      <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
      <SelectPrimitive.ScrollDownButton className="flex items-center justify-center py-1 text-[var(--petnest-muted)]">
        <ChevronDown className="h-4 w-4" />
      </SelectPrimitive.ScrollDownButton>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = 'SelectContent';

export const SelectLabel = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn('px-2.5 py-1.5 text-xs font-semibold text-[var(--petnest-muted)]', className)}
    {...props}
  />
));
SelectLabel.displayName = 'SelectLabel';

export const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex min-h-[38px] w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-8 pr-3 text-sm text-[var(--petnest-ink)] outline-none',
      'focus:bg-[var(--petnest-teal-tint)] focus:text-[var(--petnest-teal-hover)]',
      'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-3.5 w-3.5 text-[var(--petnest-teal-accent)]" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = 'SelectItem';

export const SelectSeparator = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn('-mx-1 my-1 h-px bg-[var(--petnest-border)]', className)}
    {...props}
  />
));
SelectSeparator.displayName = 'SelectSeparator';
