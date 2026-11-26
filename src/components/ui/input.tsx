import React from 'react';
import { cn } from '@/src/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  invalid?: boolean;
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, leftIcon, rightIcon, leadingIcon, trailingIcon, invalid, hasError, type = 'text', ...props }, ref) => {
    const startIcon = leadingIcon ?? leftIcon;
    const endIcon = trailingIcon ?? rightIcon;
    const isInvalid = Boolean(invalid || hasError || props['aria-invalid'] === true || props['aria-invalid'] === 'true');

    const baseClasses = cn(
      'flex min-h-[44px] w-full rounded-[var(--radius)] border bg-[var(--petnest-surface)] px-3.5 py-2 text-sm text-[var(--petnest-ink)]',
      'placeholder:text-[var(--petnest-muted)]/75 transition-colors duration-150',
      'focus:border-[var(--petnest-teal-accent)] focus:ring-2 focus:ring-[var(--petnest-teal-accent)]/15 focus:outline-none',
      'disabled:cursor-not-allowed disabled:bg-[var(--petnest-surface-muted)] disabled:opacity-75',
      isInvalid
        ? 'border-[var(--petnest-crimson)] focus:border-[var(--petnest-crimson)] focus:ring-[var(--petnest-crimson)]/15'
        : 'border-[var(--petnest-border-strong)] hover:border-[var(--petnest-teal)]/40',
      startIcon && 'pl-10',
      endIcon && 'pr-10',
      className
    );

    if (!startIcon && !endIcon) {
      return <input ref={ref} type={type} aria-invalid={isInvalid || undefined} className={baseClasses} {...props} />;
    }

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
        <input ref={ref} type={type} aria-invalid={isInvalid || undefined} className={baseClasses} {...props} />
        {endIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 inline-flex items-center text-[var(--petnest-muted)]"
          >
            {endIcon}
          </span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, invalid, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[96px] w-full rounded-[var(--radius)] border bg-[var(--petnest-surface)] px-3.5 py-2.5 text-sm text-[var(--petnest-ink)]',
        'placeholder:text-[var(--petnest-muted)]/75 transition-colors duration-150',
        'focus:border-[var(--petnest-teal-accent)] focus:ring-2 focus:ring-[var(--petnest-teal-accent)]/15 focus:outline-none',
        'disabled:cursor-not-allowed disabled:bg-[var(--petnest-surface-muted)] disabled:opacity-75',
        invalid || props['aria-invalid'] === true || props['aria-invalid'] === 'true'
          ? 'border-[var(--petnest-crimson)] focus:border-[var(--petnest-crimson)] focus:ring-[var(--petnest-crimson)]/15'
          : 'border-[var(--petnest-border-strong)] hover:border-[var(--petnest-teal)]/40',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';
