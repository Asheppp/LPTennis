import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/format';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { id, label, helperText, error, className, ...props },
  ref,
) {
  const inputId = id ?? props.name;
  const errorId = error && inputId ? `${inputId}-error` : undefined;
  const helperId = helperText && inputId ? `${inputId}-helper` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-ink text-[13px] font-semibold">
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId ?? helperId}
        className={cn(
          'rounded-control bg-surface text-ink placeholder:text-muted/70 duration-fast min-h-[44px] w-full border px-3.5 py-2.5 text-[15px] transition-colors',
          error
            ? 'border-danger bg-danger-bg/40 focus-visible:outline-danger'
            : 'border-border-strong hover:border-navy-600',
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-danger text-[13px] font-medium">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-muted text-[13px]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { id, label, helperText, error, className, children, ...props },
  ref,
) {
  const selectId = id ?? props.name;
  const errorId = error && selectId ? `${selectId}-error` : undefined;
  const helperId = helperText && selectId ? `${selectId}-helper` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={selectId} className="text-ink text-[13px] font-semibold">
          {label}
        </label>
      ) : null}
      <select
        ref={ref}
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId ?? helperId}
        className={cn(
          'rounded-control bg-surface text-ink duration-fast min-h-[44px] w-full border px-3.5 py-2.5 text-[15px] transition-colors',
          error
            ? 'border-danger bg-danger-bg/40 focus-visible:outline-danger'
            : 'border-border-strong hover:border-navy-600',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={errorId} role="alert" className="text-danger text-[13px] font-medium">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-muted text-[13px]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
