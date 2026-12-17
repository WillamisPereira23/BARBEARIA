import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface Wrap {
  label?: string;
  hint?: ReactNode;
  error?: string;
}

const Wrapper = ({ label, hint, error, children, id }: Wrap & { children: ReactNode; id?: string }) => (
  <div>
    {label && (
      <label htmlFor={id} className="label">
        {label}
      </label>
    )}
    {children}
    {error ? <p className="mt-1 text-xs text-red-400">{error}</p> : hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
  </div>
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Wrap>(
  ({ label, hint, error, className, id, ...props }, ref) => (
    <Wrapper label={label} hint={hint} error={error} id={id ?? props.name}>
      <input ref={ref} id={id ?? props.name} className={cn('input', error && 'border-red-500/50', className)} {...props} />
    </Wrapper>
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Wrap>(
  ({ label, hint, error, className, id, ...props }, ref) => (
    <Wrapper label={label} hint={hint} error={error} id={id ?? props.name}>
      <textarea ref={ref} id={id ?? props.name} className={cn('input min-h-[88px] resize-y', className)} {...props} />
    </Wrapper>
  ),
);
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Wrap>(
  ({ label, hint, error, className, id, children, ...props }, ref) => (
    <Wrapper label={label} hint={hint} error={error} id={id ?? props.name}>
      <select ref={ref} id={id ?? props.name} className={cn('input appearance-none', className)} {...props}>
        {children}
      </select>
    </Wrapper>
  ),
);
Select.displayName = 'Select';

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label className={cn('inline-flex cursor-pointer select-none items-center gap-3', disabled && 'cursor-not-allowed opacity-50')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 rounded-full transition', checked ? 'bg-gold' : 'bg-ink-500')}
      >
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
      {label && <span className="text-sm text-zinc-300">{label}</span>}
    </label>
  );
}
