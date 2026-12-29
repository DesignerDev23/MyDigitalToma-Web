'use client';

import type { LucideIcon } from 'lucide-react';
import { CircleAlert } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Icon, Spinner } from './icon';

const variants = {
  primary:
    'bg-accent text-on-accent shadow-card hover:bg-accent-hover active:bg-accent-pressed data-[demo=hover]:bg-accent-hover data-[demo=active]:bg-accent-pressed',
  secondary:
    'border border-border-strong/60 bg-card text-fg shadow-card hover:bg-hover active:bg-pressed data-[demo=hover]:bg-hover data-[demo=active]:bg-pressed',
  soft: 'bg-tint text-accent-text hover:bg-tint-strong active:bg-tint-strong data-[demo=hover]:bg-tint-strong',
  ghost: 'text-fg-soft hover:bg-hover hover:text-fg active:bg-pressed data-[demo=hover]:bg-hover data-[demo=active]:bg-pressed',
  danger:
    'bg-danger text-on-danger shadow-card hover:bg-danger-hover active:bg-danger-hover data-[demo=hover]:bg-danger-hover',
  link: 'px-0 text-accent-text underline-offset-4 hover:underline',
};

export type ButtonVariant = keyof typeof variants;
export type DemoState = 'hover' | 'focus' | 'active';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  loadingLabel?: string;
  error?: boolean;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  asChild?: boolean;
  demoState?: DemoState;
}

const sizes = {
  sm: 'h-control-sm px-3 text-label',
  md: 'h-control px-control text-body',
  lg: 'min-h-13 px-6 text-lead',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: keyof typeof sizes = 'md') {
  return cn(
    'relative inline-flex select-none items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap',
    'transition-[background-color,color,border-color,transform,box-shadow] duration-150 active:scale-[0.98]',
    'disabled:not-aria-busy:scale-100 disabled:not-aria-busy:border-border disabled:not-aria-busy:bg-track disabled:not-aria-busy:text-fg-disabled disabled:not-aria-busy:shadow-none aria-busy:cursor-progress aria-busy:opacity-80',
    'data-[demo=focus]:outline-2 data-[demo=focus]:outline-offset-2 data-[demo=focus]:outline-focus',
    'data-[demo=active]:scale-[0.98]',
    sizes[size],
    variants[variant],
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  error = false,
  icon,
  iconRight,
  asChild,
  demoState,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const classes = cn(buttonClasses(variant, size), error && 'ring-2 ring-negative ring-offset-2 ring-offset-card', className);
  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  const glyph = size === 'sm' ? 16 : 18;
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-demo={demoState}
      data-error={error || undefined}
      {...props}
    >
      {loading ? <Spinner size={glyph} /> : error ? <Icon icon={CircleAlert} size={glyph} /> : icon ? <Icon icon={icon} size={glyph} /> : null}
      {loading && loadingLabel ? loadingLabel : children}
      {iconRight && !loading && <Icon icon={iconRight} size={glyph} />}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'icon' | 'iconRight'> {
  icon: LucideIcon;
  label: string;
  badge?: number;
}

export function IconButton({ icon, label, badge, size = 'md', variant = 'ghost', loading, className, ...props }: IconButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      loading={loading}
      aria-label={badge ? `${label}, ${badge} unread` : label}
      className={cn('px-0', size === 'sm' ? 'size-control-sm' : 'size-control', className)}
      {...props}
    >
      {!loading && !props.error && <Icon icon={icon} size={size === 'sm' ? 16 : 20} />}
      {!!badge && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-signal px-1 text-label leading-4 font-semibold text-on-signal tabular"
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Button>
  );
}

export function ButtonGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>;
}
