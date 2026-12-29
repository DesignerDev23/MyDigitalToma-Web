'use client';

import { X, type LucideIcon } from 'lucide-react';
import { AlertDialog, Dialog as RDialog, DropdownMenu, Popover as RPopover, Tooltip as RTooltip } from 'radix-ui';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button, IconButton } from './button';
import { ErrorText, Icon, Spinner } from './icon';

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <RTooltip.Provider delayDuration={300} skipDelayDuration={200}>
      {children}
    </RTooltip.Provider>
  );
}

export function Tooltip({
  content,
  children,
  side = 'top',
  shortcut,
}: {
  content: ReactNode;
  children: ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  shortcut?: string;
}) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={8}
          collisionPadding={8}
          className="pop-in z-floating flex max-w-64 items-center gap-2 rounded-sm bg-fg px-3 py-1.5 text-label text-canvas shadow-raised"
        >
          {content}
          {shortcut && <kbd className="rounded-sm border border-canvas/30 px-1 font-sans opacity-80">{shortcut}</kbd>}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}

export const floatingClass = 'pop-in z-floating depth-modal-glass rounded-lg text-fg-body outline-none';

export function Popover({
  trigger,
  children,
  align = 'start',
  side = 'bottom',
  className,
  open,
  onOpenChange,
  label,
  loading,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'right' | 'bottom' | 'left';
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label: string;
  loading?: boolean;
}) {
  return (
    <RPopover.Root open={open} onOpenChange={onOpenChange}>
      <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content
          aria-label={label}
          aria-busy={loading || undefined}
          align={align}
          side={side}
          sideOffset={8}
          collisionPadding={12}
          className={cn(floatingClass, 'w-80 max-w-[calc(100vw-24px)] p-4', className)}
        >
          {loading ? (
            <div className="grid place-items-center py-6 text-accent-text">
              <Spinner label="Loading" />
            </div>
          ) : (
            children
          )}
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}

export interface DropdownItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  shortcut?: string;
  selected?: boolean;
}

export function Dropdown({
  trigger,
  items,
  header,
  align = 'end',
  loading,
  error,
}: {
  trigger: ReactNode;
  items: Array<DropdownItem | 'separator'>;
  header?: ReactNode;
  align?: 'start' | 'center' | 'end';
  loading?: boolean;
  error?: string;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={8} collisionPadding={12} className={cn(floatingClass, 'min-w-56 max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto p-1.5')}>
          {header && <DropdownMenu.Label className="px-3 py-2 text-label text-fg-muted">{header}</DropdownMenu.Label>}
          {loading && (
            <div className="flex items-center gap-2 px-3 py-2 text-label text-fg-muted">
              <Spinner size={16} /> Loading…
            </div>
          )}
          {error && (
            <div className="px-3 py-2">
              <ErrorText>{error}</ErrorText>
            </div>
          )}
          {items.map((item, i) =>
            item === 'separator' ? (
              <DropdownMenu.Separator key={`sep-${i}`} className="my-1.5 h-px bg-border" />
            ) : (
              <DropdownMenu.Item
                key={`${item.label}-${i}`}
                disabled={item.disabled}
                onSelect={item.onSelect}
                className={cn(
                  'flex h-control-sm items-center gap-3 rounded-sm px-3 text-body outline-none transition-colors select-none',
                  'data-highlighted:bg-tint data-highlighted:text-fg active:bg-tint-strong',
                  'data-disabled:pointer-events-none data-disabled:text-fg-disabled',
                  item.danger && 'text-negative data-highlighted:bg-negative-surface data-highlighted:text-negative',
                  item.selected && 'font-semibold text-accent-text',
                )}
              >
                {item.icon && <Icon icon={item.icon} size={18} />}
                <span className="flex-1">{item.label}</span>
                {item.shortcut && <kbd className="font-sans text-label text-fg-muted">{item.shortcut}</kbd>}
              </DropdownMenu.Item>
            ),
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export interface OverlayProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  error?: string;
  className?: string;
}

const overlayClass = 'overlay-fade fixed inset-0 z-overlay bg-overlay';

function OverlayFrame({
  title,
  description,
  footer,
  loading,
  error,
  children,
  handle,
}: Pick<OverlayProps, 'title' | 'description' | 'footer' | 'loading' | 'error' | 'children'> & { handle?: ReactNode }) {
  return (
    <>
      <div className="px-surface relative flex shrink-0 items-start justify-between gap-4 py-5">
        {handle}
        <div className="min-w-0">
          <RDialog.Title className="text-section">{title}</RDialog.Title>
          {description ? (
            <RDialog.Description className="mt-1 text-body text-fg-soft">{description}</RDialog.Description>
          ) : (
            <RDialog.Description className="sr-only">{title}</RDialog.Description>
          )}
        </div>
        <RDialog.Close asChild>
          <IconButton icon={X} label="Close" size="sm" className="-mr-2 -mt-1" />
        </RDialog.Close>
      </div>
      {/* Forms and long text stay on a solid surface inside the glass frame. */}
      <div aria-busy={loading || undefined} className="px-surface mx-1.5 min-h-0 flex-1 overflow-y-auto rounded-lg bg-modal py-5 last:mb-1.5">
        {error && (
          <div className="mb-4 rounded-md bg-negative-surface p-3">
            <ErrorText>{error}</ErrorText>
          </div>
        )}
        {loading ? (
          <div className="grid place-items-center py-10 text-accent-text">
            <Spinner size={24} label="Loading" />
          </div>
        ) : (
          children
        )}
      </div>
      {footer && <div className="px-surface flex shrink-0 flex-wrap justify-end gap-3 py-4">{footer}</div>}
    </>
  );
}

function Root({ open, onOpenChange, trigger, children }: OverlayProps) {
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <RDialog.Trigger asChild>{trigger}</RDialog.Trigger>}
      <RDialog.Portal>
        <RDialog.Overlay className={overlayClass} />
        {children}
      </RDialog.Portal>
    </RDialog.Root>
  );
}

const dialogSizes = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' };

export function Dialog({ size = 'md', className, children, ...props }: OverlayProps & { size?: keyof typeof dialogSizes }) {
  return (
    <Root {...props}>
      <div className="pointer-events-none fixed inset-0 z-overlay grid place-items-center p-4">
        <RDialog.Content className={cn('dialog-in depth-modal-glass pointer-events-auto flex max-h-[90dvh] w-full flex-col rounded-xl outline-none', dialogSizes[size], className)}>
          <OverlayFrame {...props}>{children}</OverlayFrame>
        </RDialog.Content>
      </div>
    </Root>
  );
}

export function Drawer({ className, children, ...props }: OverlayProps) {
  return (
    <Root {...props}>
      <RDialog.Content className={cn('drawer-in depth-modal-glass fixed inset-y-0 right-0 z-overlay flex w-full max-w-lg flex-col rounded-l-xl outline-none', className)}>
        <OverlayFrame {...props}>{children}</OverlayFrame>
      </RDialog.Content>
    </Root>
  );
}

export function BottomSheet({ className, children, open: openProp, onOpenChange, ...props }: OverlayProps) {
  const [inner, setInner] = useState(false);
  const open = openProp ?? inner;
  const setOpen = (next: boolean) => {
    setInner(next);
    onOpenChange?.(next);
  };
  const startY = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const handle = (
    <div
      aria-hidden="true"
      className="absolute inset-x-0 top-0 flex h-5 touch-none justify-center pt-2"
      onPointerDown={(e) => {
        startY.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => startY.current !== null && setDrag(Math.max(0, e.clientY - startY.current))}
      onPointerUp={() => {
        if (drag > 80) setOpen(false);
        startY.current = null;
        setDrag(0);
      }}
    >
      <span className="h-1 w-10 rounded-full bg-border-strong" />
    </div>
  );
  return (
    <Root {...props} open={open} onOpenChange={setOpen}>
      <RDialog.Content
        style={drag ? { transform: `translateY(${drag}px)` } : undefined}
        className={cn('sheet-in depth-modal-glass fixed inset-x-0 bottom-0 z-overlay mx-auto flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-xl pb-[env(safe-area-inset-bottom)] outline-none', className)}
      >
        <OverlayFrame {...props} handle={handle}>
          {children}
        </OverlayFrame>
      </RDialog.Content>
    </Root>
  );
}

export interface ConfirmDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  destructive?: boolean;
  loading?: boolean;
  error?: string;
  confirmDisabled?: boolean;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  destructive = true,
  loading,
  error,
  confirmDisabled,
  children,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>}
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClass} />
        <div className="pointer-events-none fixed inset-0 z-overlay grid place-items-center p-4">
          <AlertDialog.Content className="dialog-in depth-modal p-surface pointer-events-auto flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-xl outline-none">
            <AlertDialog.Title className="text-section">{title}</AlertDialog.Title>
            <AlertDialog.Description asChild>
              <div className="text-body text-fg-soft">{description}</div>
            </AlertDialog.Description>
            {children}
            {error && <ErrorText>{error}</ErrorText>}
            <div className="mt-2 flex flex-wrap justify-end gap-3">
              <AlertDialog.Cancel asChild>
                <Button variant="secondary" disabled={loading}>
                  Cancel
                </Button>
              </AlertDialog.Cancel>
              <Button
                variant={destructive ? 'danger' : 'primary'}
                loading={loading}
                disabled={confirmDisabled}
                onClick={() => void onConfirm()}
              >
                {confirmLabel}
              </Button>
            </div>
          </AlertDialog.Content>
        </div>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export const DialogClose = (props: ComponentProps<typeof RDialog.Close>) => <RDialog.Close {...props} />;
