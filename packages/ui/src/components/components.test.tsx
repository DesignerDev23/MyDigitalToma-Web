import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { useState, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Button,
  Combobox,
  CommandPalette,
  CouponField,
  DateRangePicker,
  Dialog,
  Field,
  Input,
  MentionCard,
  OtpInput,
  PasswordChecklist,
  SegmentedControl,
  SentimentChip,
  StateView,
  Switch,
  Tabs,
  TabPanel,
  TagEditor,
  ThemeToggle,
  UIProvider,
  UsageMeter,
  formatNaira,
  formatDate,
  isValidPassword,
  presetRange,
  safeUrl,
  themeBootScript,
  toSentiment,
  usageTone,
  type DateRange,
} from '..';
import { DonutChart } from './charts';

const mount = (ui: ReactElement) => render(<UIProvider>{ui}</UIProvider>);

async function expectAccessible(node: Element = document.body) {
  const result = await axe.run(node, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
}

describe('helpers', () => {
  it('formats naira from kobo', () => {
    expect(formatNaira(1500000)).toBe('₦15,000');
    expect(formatNaira(15050)).toBe('₦150.50');
  });
  it('formats dates in UTC when asked', () => {
    expect(formatDate('2026-12-01T00:00:00Z', 'UTC')).toContain('1');
  });
  it('only allows http(s) links', () => {
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('https://example.com')).toBe('https://example.com/');
  });
  it('maps sentiment and usage tones', () => {
    expect(toSentiment(null)).toBe('pending');
    expect(toSentiment('mixed', true)).toBe('fair');
    expect(toSentiment('mixed')).toBe('mixed');
    expect(usageTone(80, 100)).toBe('warning');
    expect(usageTone(100, 100)).toBe('full');
  });
});

describe('forms', () => {
  it('disables a loading button', () => {
    mount(<Button loading>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('links field errors to the input', async () => {
    const { container } = mount(
      <Field label="Search word" error="Too short">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText('Search word');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/Too short/);
    await expectAccessible(container);
  });

  it('checks password rules', () => {
    expect(isValidPassword('Short1')).toBe(false);
    expect(isValidPassword('LongEnoughPass1')).toBe(true);
    mount(<PasswordChecklist value="LongEnoughPass1" />);
    expect(screen.getAllByText('(met)')).toHaveLength(4);
  });

  it('completes an OTP', async () => {
    const done = vi.fn();
    function Harness() {
      const [v, setV] = useState('');
      return <OtpInput value={v} onChange={setV} onComplete={done} />;
    }
    mount(<Harness />);
    await userEvent.click(screen.getAllByRole('textbox')[0]!);
    await userEvent.keyboard('12');
    expect(screen.getByLabelText('Digit 3 of 6')).toHaveFocus();
    await userEvent.keyboard('{Backspace}');
    expect(screen.getByLabelText('Digit 2 of 6')).toHaveFocus();
    await userEvent.keyboard('23456');
    expect(done).toHaveBeenCalledWith('123456');
  });

  it('adds and removes tags', async () => {
    function Harness() {
      const [tags, setTags] = useState<string[]>([]);
      return <TagEditor value={tags} onChange={setTags} />;
    }
    mount(<Harness />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Tags' }), 'Kano{Enter}');
    expect(screen.getByText('kano')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove kano' }));
    expect(screen.queryByText('kano')).toBeNull();
  });

  it('validates coupon codes only on apply', async () => {
    const apply = vi.fn();
    mount(<CouponField onApply={apply} onRemove={() => undefined} />);
    await userEvent.type(screen.getByLabelText(/Coupon code/), 'no');
    expect(apply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Coupon code/), 'w10{Enter}');
    expect(apply).toHaveBeenCalledWith('now10');
  });

  it('filters a combobox', async () => {
    const change = vi.fn();
    mount(
      <Field label="Timezone">
        <Combobox label="Timezone" onValueChange={change} options={[{ value: 'a', label: 'Lagos' }, { value: 'b', label: 'Accra' }]} />
      </Field>,
    );
    await userEvent.click(screen.getByLabelText('Timezone'));
    await userEvent.type(screen.getByRole('combobox'), 'acc{Enter}');
    expect(change).toHaveBeenCalledWith('b');
  });

  it('applies a date preset', async () => {
    const change = vi.fn<(r: DateRange | undefined) => void>();
    const today = new Date(2026, 11, 29);
    mount(<DateRangePicker onChange={change} maxDate={today} />);
    await userEvent.click(screen.getByText('Any date'));
    await userEvent.click(screen.getByText('Last 7 days'));
    expect(change).toHaveBeenCalledWith(presetRange(7, today));
  });
});

describe('surfaces', () => {
  it('renders mention text safely', async () => {
    const bookmark = vi.fn();
    const { container } = mount(
      <MentionCard
        mention={{ id: '1', title: null, excerpt: '<img src=x onerror=alert(1)>', source: 'x', created_at: '2026-12-01T00:00:00Z', canonical_url: 'https://x.com/1' }}
        onBookmark={bookmark}
        onOpen={() => undefined}
      />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('button', { name: 'Untitled mention' })).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('rel', 'noopener noreferrer');
    await userEvent.click(screen.getByRole('button', { name: 'Bookmark' }));
    expect(bookmark).toHaveBeenCalledWith(true);
    await expectAccessible(container);
  });

  it('passes accessibility checks across controls', async () => {
    const { container } = mount(
      <>
        <Switch checked label="Alerts" onCheckedChange={() => undefined} />
        <SegmentedControl label="Range" value="a" onValueChange={() => undefined} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />
        <Tabs label="Sections" value="a" onValueChange={() => undefined} tabs={[{ value: 'a', label: 'A' }]}>
          <TabPanel value="a">Body</TabPanel>
        </Tabs>
        <SentimentChip sentiment="positive" />
        <UsageMeter label="Mentions" used={5} limit={10} />
        <StateView kind="error" onRetry={() => undefined} />
      </>,
    );
    await expectAccessible(container);
  });

  it('opens and closes a dialog with focus management', async () => {
    mount(
      <Dialog trigger={<Button>Open</Button>} title="Settings">
        Content
      </Dialog>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    await expectAccessible();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('runs commands from the palette', async () => {
    const select = vi.fn();
    mount(<CommandPalette open onOpenChange={() => undefined} commands={[{ id: '1', label: 'Mentions', group: 'Go', onSelect: select }, { id: '2', label: 'Reports', group: 'Go', onSelect: vi.fn() }]} />);
    await expectAccessible();
    await userEvent.type(screen.getByRole('combobox'), 'men{Enter}');
    expect(select).toHaveBeenCalled();
  });

  it('offers a table alternative for charts', async () => {
    const pick = vi.fn();
    const { container } = mount(<DonutChart title="Sentiment" summary="Sample" data={[{ key: 'positive', label: 'Positive', value: 4 }]} onSelect={pick} />);
    await expectAccessible(container);
    await userEvent.click(screen.getByRole('button', { name: 'Table' }));
    await userEvent.click(screen.getByRole('button', { name: 'Positive' }));
    expect(pick).toHaveBeenCalledWith('positive');
  });
});

describe('theme', () => {
  it('applies the saved theme before render', () => {
    localStorage.setItem('mdt-theme', 'dark');
    new Function(themeBootScript)();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('saves the chosen theme', async () => {
    mount(<ThemeToggle />);
    await userEvent.click(screen.getByRole('button', { name: /Theme/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Dark' }));
    expect(localStorage.getItem('mdt-theme')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
