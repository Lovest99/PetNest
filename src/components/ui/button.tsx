import React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0',
    'rounded-[var(--radius)] text-sm font-medium',
    'transition-all duration-150 ease-out cursor-pointer select-none',
    'focus-visible:outline-2 focus-visible:outline-[var(--petnest-orange)] focus-visible:outline-offset-2',
    'disabled:pointer-events-none disabled:opacity-50',
    'active:scale-[0.985]',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--petnest-teal-accent)] text-white hover:bg-[var(--petnest-teal-hover)] shadow-xs',
        default:
          'bg-[var(--petnest-teal-accent)] text-white hover:bg-[var(--petnest-teal-hover)] shadow-xs',
        brand:
          'bg-gradient-to-r from-[#F27112] to-[#DA5304] text-white hover:from-[#DE6209] hover:to-[#BF4500] shadow-xs',
        navy:
          'bg-[var(--petnest-teal)] text-white hover:bg-[var(--petnest-teal-soft)] shadow-xs',
        outline:
          'border border-[var(--petnest-border-strong)] bg-[var(--petnest-surface)] text-[var(--petnest-ink)] hover:bg-[var(--petnest-surface-muted)] hover:border-[var(--petnest-teal)]/35',
        ghost:
          'text-[var(--petnest-ink)] hover:bg-[var(--petnest-surface-muted)]',
        destructive:
          'bg-[var(--petnest-crimson)] text-white hover:bg-[#991B1B] shadow-xs',
        subtle:
          'bg-[var(--petnest-teal-tint)] text-[var(--petnest-teal-hover)] hover:bg-[#DCECF1]',
        warm:
          'bg-[var(--petnest-orange-tint)] text-[var(--petnest-orange-hover)] hover:bg-[#FFE4CC]',
        link:
          'text-[var(--petnest-teal-accent)] underline-offset-4 hover:underline p-0 h-auto min-h-0',
      },
      size: {
        sm: 'min-h-[36px] h-9 px-3.5 text-xs',
        md: 'min-h-[44px] h-11 px-4 text-sm',
        lg: 'min-h-[48px] h-12 px-6 text-sm font-semibold',
        icon: 'min-h-[44px] min-w-[44px] h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, leftIcon, rightIcon, disabled, children, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props}>
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
        {children}
        {!loading && rightIcon}
      </button>
    );
  }
);
Button.displayName = 'Button';
