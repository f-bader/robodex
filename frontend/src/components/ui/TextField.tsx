import * as React from 'react';
import { cn } from '@/lib/utils';
import { Input } from './input';

interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  multiline?: false;
}

interface TextAreaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  helperText?: string;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  multiline: true;
}

type Props = TextFieldProps | TextAreaFieldProps;

const TextField = React.forwardRef<HTMLInputElement | HTMLTextAreaElement, Props>(
  ({ label, error, helperText, startIcon, endIcon, className, multiline, ...props }, ref) => {
    const id = React.useId();
    const inputId = props.id || id;

    return (
      <div className={cn('relative', className)}>
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-on-surface-variant mb-1.5"
        >
          {label}
        </label>
        <div className="relative">
          {startIcon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant [&_svg]:size-[18px]">
              {startIcon}
            </div>
          )}
          {multiline ? (
            <textarea
              id={inputId}
              ref={ref as React.Ref<HTMLTextAreaElement>}
              className={cn(
                "flex w-full rounded-[var(--radius-xs)] border bg-transparent px-3 py-2.5 text-sm text-on-surface ring-offset-surface placeholder:text-on-surface-variant/60 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-38 transition-colors min-h-[80px] resize-y",
                error ? 'border-error focus-visible:border-error focus-visible:ring-error/20' : 'border-outline',
                startIcon && 'pl-10',
                endIcon && 'pr-10',
              )}
              {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
            />
          ) : (
            <Input
              id={inputId}
              ref={ref as React.Ref<HTMLInputElement>}
              className={cn(
                error && 'border-error focus-visible:border-error focus-visible:ring-error/20',
                startIcon && 'pl-10',
                endIcon && 'pr-10',
              )}
              {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
            />
          )}
          {endIcon && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant [&_svg]:size-[18px]">
              {endIcon}
            </div>
          )}
        </div>
        {(error || helperText) && (
          <p className={cn(
            'mt-1 text-xs',
            error ? 'text-error' : 'text-on-surface-variant'
          )}>
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);
TextField.displayName = "TextField";

export default TextField;
