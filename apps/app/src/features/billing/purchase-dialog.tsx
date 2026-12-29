import type { Coupon, CouponInput } from '@mdt/api';
import { Banner, Button, CouponField, Dialog, Field, formatNaira, Input } from '@mdt/ui';
import { LockKeyhole } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { useAction } from '../../api/actions';
import { normaliseBrand } from '../../lib/errors';
import { useSession } from '../../session/session-provider';

type CouponTarget = { planCode: Extract<CouponInput, { planCode: string }>['planCode'] } | { addonCode: string; units: number };

const billingEmail = z.string().trim().max(254, 'That email address is too long').pipe(z.email('Enter a valid email address'));
const needsPublicEmail = (email: string) => /\.(local|localhost|invalid)$/i.test(email.trim());

export interface PurchaseExtras {
  couponCode?: string;
  billingEmail?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  line: string;
  subtotalKobo: number;
  target: CouponTarget;
  recurring: boolean;
  paystack: boolean;
  notice?: ReactNode;
  children?: ReactNode;
  pending: boolean;
  error?: string;
  onConfirm: (extras: PurchaseExtras) => void;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex justify-between gap-4 border-t pt-3 font-semibold text-fg' : 'flex justify-between gap-4 text-fg-soft'}>
      <dt>{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}

/** Confirms a plan or add-on purchase with its coupon, billing email and charges. */
export function PurchaseDialog(props: Props) {
  const { open, onClose, pending } = props;
  return open ? <PurchaseBody {...props} onClose={() => !pending && onClose()} /> : null;
}

function PurchaseBody({ onClose, title, description, line, subtotalKobo, target, recurring, paystack, notice, children, pending, error, onConfirm }: Props) {
  const user = useSession().user;
  const own = user?.email ?? '';
  const mustReplace = paystack && needsPublicEmail(own);
  const [email, setEmail] = useState(mustReplace ? '' : own);
  const [emailError, setEmailError] = useState<string>();
  const [coupon, setCoupon] = useState<{ value: Coupon; for: string } | null>(null);
  const key = JSON.stringify('planCode' in target ? { planCode: target.planCode } : { addonCode: target.addonCode, units: target.units });
  const validate = useAction('validateCoupon', {
    inline: true,
    onSuccess: (value, { body }) => setCoupon({ value, for: JSON.stringify(body && 'planCode' in body ? { planCode: body.planCode } : { addonCode: body?.addonCode, units: body?.units }) }),
  });
  const applied = coupon?.for === key ? coupon.value : null;
  const stale = coupon && !applied ? coupon.value.code : null;

  const total = applied?.totalKobo ?? subtotalKobo;
  const renewal = applied ? applied.renewalKobo : subtotalKobo;
  const free = total === 0;

  const confirm = () => {
    const extras: PurchaseExtras = { couponCode: applied?.code };
    if (paystack) {
      const parsed = billingEmail.safeParse(email);
      if (!parsed.success) return setEmailError(parsed.error.issues[0]?.message);
      if (needsPublicEmail(parsed.data)) return setEmailError('Use an email address on a public domain.');
      if (parsed.data.toLowerCase() !== own.toLowerCase()) extras.billingEmail = parsed.data;
    }
    onConfirm(extras);
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      description={description}
      error={error}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button icon={free ? undefined : LockKeyhole} onClick={confirm} loading={pending} loadingLabel={free ? 'Activating' : 'Opening checkout'} disabled={validate.pending || !!stale}>
            {free ? 'Activate' : `Pay ${formatNaira(total)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {children}
        {notice}
        {paystack && (
          <Field label="Billing email" hint={mustReplace ? 'Checkout needs an email address on a public domain.' : 'Receipts for this payment go here.'} error={emailError} required>
            <Input
              type="email"
              autoComplete="email"
              value={email}
              maxLength={254}
              disabled={pending}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(undefined);
              }}
            />
          </Field>
        )}
        {paystack &&
          (stale ? (
            <Banner
              tone={validate.message ? 'error' : 'warning'}
              title={`Check ${stale} again`}
              action={
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" loading={validate.pending} onClick={() => void validate.run({ body: { code: stale, ...target } })}>
                    Check again
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={validate.pending}
                    onClick={() => {
                      setCoupon(null);
                      validate.reset();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              }
            >
              {validate.message ?? 'Your selection changed, so this coupon needs to be checked again.'}
            </Banner>
          ) : (
            <CouponField
              loading={validate.pending}
              disabled={pending}
              error={validate.message}
              applied={applied ? { code: applied.code, summary: applied.description ? normaliseBrand(applied.description) : `${applied.discountType === 'percent' ? `${applied.discountValue}%` : formatNaira(applied.discountValue)} off${applied.duration === 'forever' ? ' every payment' : ' this payment'}` } : undefined}
              onApply={(code) => void validate.run({ body: { code, ...target } })}
              onRemove={() => {
                setCoupon(null);
                validate.reset();
              }}
            />
          ))}
        <dl className="flex flex-col gap-2 rounded-md bg-subtle p-4" aria-live="polite">
          <Row label={line} value={formatNaira(applied?.subtotalKobo ?? subtotalKobo)} />
          {applied && <Row label={`Coupon ${applied.code}`} value={`−${formatNaira(applied.discountKobo)}`} />}
          <Row label="Due today" value={formatNaira(total)} strong />
          {recurring && <Row label="Then each month" value={renewal === null ? 'Does not renew' : formatNaira(renewal)} />}
        </dl>
        {free && recurring && <p className="text-label text-fg-muted">Because this payment is fully covered, it will not renew automatically.</p>}
        {!free && <p className="text-label text-fg-muted">{paystack ? 'You will finish paying securely with Paystack.' : 'This environment uses a simulated checkout.'}</p>}
      </div>
    </Dialog>
  );
}
