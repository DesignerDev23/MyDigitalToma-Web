import { useState } from 'react';
import {
  Button,
  Chip,
  Combobox,
  CouponField,
  DateRangePicker,
  Field,
  IconButton,
  Input,
  OtpInput,
  PasswordChecklist,
  PasswordInput,
  SearchInput,
  SegmentedControl,
  Select,
  Switch,
  TabPanel,
  Tabs,
  TagEditor,
  Textarea,
  icons,
  useToast,
  type ButtonVariant,
  type DateRange,
  type Option,
} from '../src';
import { Grid, Section, Spec, StateRow } from './kit';

const sentiments: Option[] = [
  { value: 'all', label: 'All sentiment' },
  { value: 'positive', label: 'Positive', icon: icons.positive },
  { value: 'negative', label: 'Negative', icon: icons.negative },
  { value: 'neutral', label: 'Neutral', icon: icons.fair },
  { value: 'mixed', label: 'Mixed', icon: icons.mixed },
  { value: 'none', label: 'Unavailable', disabled: true },
];
const zones: Option[] = ['Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Africa/Johannesburg', 'Europe/London'].map((z) => ({ value: z, label: z.replace('_', ' ') }));

function later(fn: () => void, ms = 900) {
  window.setTimeout(fn, ms);
}

export function Controls() {
  const toast = useToast();
  const [password, setPassword] = useState('Toma20');
  const [otp, setOtp] = useState('');
  const [checking, setChecking] = useState(false);
  const [otpError, setOtpError] = useState<string>();
  const [sentiment, setSentiment] = useState<string>();
  const [zone, setZone] = useState('Africa/Lagos');
  const [range, setRange] = useState<DateRange>();
  const [on, setOn] = useState(true);
  const [segment, setSegment] = useState('30');
  const [tab, setTab] = useState('overview');
  const [chips, setChips] = useState(['facebook']);
  const [filters, setFilters] = useState(['Negative', 'YouTube', 'Last 7 days']);
  const [tags, setTags] = useState(['kano', 'launch']);
  const [coupon, setCoupon] = useState<string>();
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string>();

  return (
    <>
      <Section id="buttons" title="Buttons">
        <div className="depth-card overflow-x-auto rounded-lg">
          <table className="w-full min-w-200 text-left">
            <caption className="sr-only">Button states</caption>
            <thead>
              <tr className="border-b bg-subtle text-label text-fg-soft">
                {['Variant', 'Default', 'Hover', 'Focus', 'Active', 'Disabled', 'Loading', 'Error'].map((h) => (
                  <th key={h} scope="col" className="p-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {(['primary', 'secondary', 'soft', 'ghost', 'danger'] as ButtonVariant[]).map((v) => (
                <tr key={v}>
                  <th scope="row" className="p-3 text-label font-medium text-fg capitalize">
                    {v}
                  </th>
                  <td className="p-3"><Button variant={v} size="sm" onClick={() => toast.info(`${v} button`)}>Action</Button></td>
                  <td className="p-3"><Button variant={v} size="sm" demoState="hover" tabIndex={-1}>Action</Button></td>
                  <td className="p-3"><Button variant={v} size="sm" demoState="focus" tabIndex={-1}>Action</Button></td>
                  <td className="p-3"><Button variant={v} size="sm" demoState="active" tabIndex={-1}>Action</Button></td>
                  <td className="p-3"><Button variant={v} size="sm" disabled>Action</Button></td>
                  <td className="p-3"><Button variant={v} size="sm" loading>Saving</Button></td>
                  <td className="p-3"><Button variant={v} size="sm" error tabIndex={-1}>Retry</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button icon={icons.search} onClick={() => toast.success('Search finished. 12 new mentions.')}>Search for mentions</Button>
          <Button variant="secondary" icon={icons.download} onClick={() => toast.info('Export started')}>Export</Button>
          <Button variant="link" onClick={() => toast.info('Link pressed')}>View all</Button>
          <IconButton icon={icons.bookmark} label="Bookmark" variant="secondary" onClick={() => toast.info('Bookmarked')} />
          <IconButton icon={icons.alert} label="Alerts" badge={3} onClick={() => toast.info('Alerts')} />
        </div>
      </Section>

      <Section id="inputs" title="Inputs and forms">
        <div className="depth-card p-surface grid gap-5 rounded-lg md:grid-cols-2 xl:grid-cols-4">
          <StateRow label="Default"><Input aria-label="Default input" placeholder="Your business name" /></StateRow>
          <StateRow label="Hover"><Input aria-label="Hover input" placeholder="Your business name" demoState="hover" tabIndex={-1} /></StateRow>
          <StateRow label="Focus"><Input aria-label="Focus input" defaultValue="Demo Monitoring" demoState="focus" tabIndex={-1} /></StateRow>
          <StateRow label="Disabled"><Input aria-label="Disabled input" defaultValue="Demo Monitoring" disabled /></StateRow>
          <StateRow label="Loading"><SearchInput loading defaultValue="delivery" /></StateRow>
          <StateRow label="Error">
            <Field label="Search word" error="Enter at least 2 letters."><Input defaultValue="a" /></Field>
          </StateRow>
          <StateRow label="With hint"><Field label="Website" optional hint="Helps tell your mentions apart."><Input icon={icons.web} placeholder="https://" /></Field></StateRow>
          <StateRow label="Text area"><Field label="Summary"><Textarea placeholder="A short correction" /></Field></StateRow>
        </div>

        <div className="mt-10">
          <Grid>
            <Spec name="Password checklist">
              <Field label="Password"><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>
              <PasswordChecklist value={password} />
              <PasswordChecklist value="abc" showErrors />
            </Spec>
            <Spec name="OTP input">
              <p className="text-label text-fg-muted">Try 123456, or paste six digits.</p>
              <OtpInput
                value={otp}
                loading={checking}
                error={otpError}
                onChange={(v) => {
                  setOtp(v);
                  setOtpError(undefined);
                }}
                onComplete={(v) => {
                  setChecking(true);
                  later(() => {
                    setChecking(false);
                    if (v === '123456') toast.success('Code accepted');
                    else setOtpError('Invalid two-factor code');
                  });
                }}
              />
              <OtpInput label="Disabled code" value="12" onChange={() => undefined} disabled />
            </Spec>
            <Spec name="Select">
              <Field label="Sentiment"><Select value={sentiment} onValueChange={setSentiment} options={sentiments} placeholder="Any sentiment" /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Select label="Loading" value="all" onValueChange={() => undefined} options={sentiments} loading />
                <Select label="Disabled" value="all" onValueChange={() => undefined} options={sentiments} disabled />
                <Select label="Error" onValueChange={(v) => toast.info(v)} options={sentiments} invalid />
              </div>
            </Spec>
            <Spec name="Combobox">
              <Field label="Timezone"><Combobox value={zone} onValueChange={setZone} options={zones} label="Timezone" /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Loading"><Combobox value="Africa/Lagos" onValueChange={() => undefined} options={zones} loading /></Field>
                <Field label="Disabled"><Combobox value="Africa/Lagos" onValueChange={() => undefined} options={zones} disabled /></Field>
                <Field label="Error" error="Choose a timezone."><Combobox onValueChange={(v) => toast.info(v)} options={zones} /></Field>
              </div>
            </Spec>
            <Spec name="Date range">
              <Field label="Published"><DateRangePicker value={range} onChange={setRange} /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Loading"><DateRangePicker onChange={() => undefined} loading /></Field>
                <Field label="Disabled"><DateRangePicker onChange={() => undefined} disabled /></Field>
                <Field label="Error"><DateRangePicker onChange={setRange} error="Too far back." /></Field>
              </div>
            </Spec>
            <Spec name="Switch">
              <Switch checked={on} onCheckedChange={setOn} label="Automatic monthly report" description="Emailed to owners and admins." />
              <Switch checked={false} onCheckedChange={() => undefined} label="Saving" loading />
              <Switch checked onCheckedChange={() => undefined} label="Disabled" disabled />
              <Switch checked={on} onCheckedChange={setOn} label="Could not save" error="Try again in a moment." />
            </Spec>
            <Spec name="Segmented control">
              <SegmentedControl label="Period" value={segment} onValueChange={setSegment} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} className="self-start" />
              <div className="flex flex-wrap gap-3">
                <SegmentedControl label="Disabled period" value="a" onValueChange={() => undefined} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} disabled />
                <SegmentedControl label="Loading period" value="a" onValueChange={() => undefined} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} loading />
                <SegmentedControl label="Invalid period" value={segment} onValueChange={setSegment} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} invalid />
              </div>
            </Spec>
            <Spec name="Chips">
              <div className="flex flex-wrap gap-2">
                {['facebook', 'instagram', 'tiktok'].map((c) => (
                  <Chip key={c} selected={chips.includes(c)} onClick={() => setChips((all) => (all.includes(c) ? all.filter((x) => x !== c) : [...all, c]))}>
                    {c[0]!.toUpperCase() + c.slice(1)}
                  </Chip>
                ))}
                <Chip disabled>Disabled</Chip>
                <Chip loading>Saving</Chip>
                <Chip invalid onClick={() => toast.info('Invalid chip')}>Invalid</Chip>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {filters.map((f) => (
                  <Chip key={f} selected onRemove={() => setFilters((all) => all.filter((x) => x !== f))}>{f}</Chip>
                ))}
                {!filters.length && <Button variant="link" size="sm" onClick={() => setFilters(['Negative', 'YouTube', 'Last 7 days'])}>Restore filters</Button>}
              </div>
            </Spec>
            <Spec name="Tag editor">
              <Field label="Tags"><TagEditor value={tags} onChange={setTags} suggestions={['lagos', 'pricing', 'delivery', 'press']} /></Field>
              <TagEditor label="Saving tags" value={['read-only']} onChange={() => undefined} loading />
            </Spec>
            <Spec name="Coupon field">
              <p className="text-label text-fg-muted">Try WELCOME10.</p>
              <CouponField
                applied={coupon ? { code: coupon, summary: '10% off today. Renews at the full price.' } : undefined}
                loading={couponBusy}
                error={couponError}
                onRemove={() => setCoupon(undefined)}
                onApply={(code) => {
                  setCouponBusy(true);
                  setCouponError(undefined);
                  later(() => {
                    setCouponBusy(false);
                    if (code.toUpperCase() === 'WELCOME10') setCoupon(code.toUpperCase());
                    else setCouponError('That coupon is not valid for this plan.');
                  });
                }}
              />
              <CouponField onApply={() => undefined} onRemove={() => undefined} disabled />
            </Spec>
          </Grid>
        </div>
        <div className="mt-10">
          <Spec name="Tabs">
            <Tabs label="Billing" value={tab} onValueChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'addons', label: 'Add-ons', count: 2 }, { value: 'invoices', label: 'Invoices' }, { value: 'referrals', label: 'Referrals', disabled: true }]}>
              <TabPanel value="overview">Your current plan and usage.</TabPanel>
              <TabPanel value="addons">Extra allowances bought for this workspace.</TabPanel>
              <TabPanel value="invoices">Receipts for payments made.</TabPanel>
            </Tabs>
          </Spec>
        </div>
      </Section>
    </>
  );
}
