import React, { useId } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  icon?: React.ReactNode;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, icon, children, ...props }, ref) => (
    <label
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1.5 text-sm font-medium text-[var(--petnest-ink)] mb-1.5',
        className
      )}
      {...props}
    >
      {icon && (
        <span aria-hidden="true" className="text-[var(--petnest-teal-accent)] inline-flex items-center">
          {icon}
        </span>
      )}
      <span>{children}</span>
      {required && (
        <span aria-hidden="true" className="text-[var(--petnest-crimson)]">
          *
        </span>
      )}
    </label>
  )
);
Label.displayName = 'Label';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  icon?: React.ReactNode;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  icon,
  hint,
  error,
  required,
  className,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const fieldId = htmlFor || generatedId;
  const descId = `${fieldId}-desc`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={fieldId} icon={icon} required={required} className="mb-0">
        {label}
      </Label>
      {children}
      {hint && !error && (
        <p id={descId} className="text-xs text-[var(--petnest-muted)] leading-relaxed">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={descId}
          role="alert"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--petnest-crimson)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
