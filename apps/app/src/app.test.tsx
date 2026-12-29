import { createApi, type Api } from '@mdt/api';
import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { setupServer } from 'msw/node';
import { StrictMode } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './api/query-client';
import { App, createRouter } from './app';
import { keys } from './lib/storage';
import { createHandlers, createMockState, MOCK_PASSWORD, MOCK_TOKEN, ORG_A, ORG_B, type MockState } from './mocks/handlers';
import { createMonitoring } from './mocks/monitoring';
import { Providers } from './providers';

const server = setupServer();
let api: Api | undefined;

const disposables: Array<() => void> = [];

beforeAll(async () => {
  window.scrollTo = () => undefined;
  vi.setConfig({ testTimeout: 30_000 });
  configure({ asyncUtilTimeout: 8_000 });
  await Promise.all([
    import('./shell/app-shell'),
    import('./features/auth/login-page'),
    import('./features/auth/signup-page'),
    import('./features/auth/recovery-pages'),
    import('./features/workspaces/workspaces-page'),
    import('./features/dashboard/dashboard-page'),
    import('./features/mentions'),
    import('./features/billing/payment-return'),
    import('./features/onboarding/onboarding-page'),
    import('@mdt/ui/charts'),
  ]);
  server.listen({ onUnhandledRequest: 'error' });
}, 60_000);
afterAll(() => {
  server.close();
  vi.resetConfig();
  configure({ asyncUtilTimeout: 1_000 });
});
afterEach(() => {
  disposables.splice(0).forEach((d) => d());
  api?.client.destroy();
  server.resetHandlers();
});

async function expectAccessible() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
}

function mount(path: string, state: MockState = createMockState()) {
  server.use(...createHandlers(state));
  let n = 0;
  api = createApi({
    baseUrl: 'http://localhost/api/v1',
    healthUrl: 'http://localhost',
    fetch: (input, init) => fetch(input, init),
    lock: (fn) => fn(),
    channel: { post: () => undefined, subscribe: () => () => undefined, close: () => undefined },
    marker: { read: () => n, bump: () => void (n += 1) },
  });
  const router = createRouter(path);
  const queryClient = createQueryClient();
  disposables.push(() => {
    cleanup();
    router.dispose();
    queryClient.clear();
  });
  render(
    <StrictMode>
      <Providers api={api} queryClient={queryClient}>
        <App router={router} />
      </Providers>
    </StrictMode>,
  );
  return { state, router, user: userEvent.setup({ delay: null }) };
}

const sidebar = () => screen.getByRole('navigation', { name: 'Main' });

describe('authentication', () => {
  it('signs in and returns to the protected link', async () => {
    localStorage.setItem(keys.tour, '1');
    const { router, user } = mount('/billing/success?reference=abc');
    await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
    await expectAccessible();
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: 'Payment status' }, { timeout: 4000 });
    expect(router.state.location.search).toBe('?reference=abc');
  });

  it('asks for a two-factor code when required', async () => {
    localStorage.setItem(keys.tour, '1');
    const { user } = mount('/login');
    await user.type(await screen.findByLabelText('Email'), 'totp@example.com');
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(await screen.findByLabelText('Digit 1 of 6'));
    await user.keyboard('123456');
    await screen.findByRole('heading', { name: 'Dashboard' }, { timeout: 4000 });
  });

  it('offers a new verification link to unverified users', async () => {
    const { user } = mount('/login');
    await user.type(await screen.findByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(await screen.findByRole('link', { name: /Resend link/ }));
    expect(await screen.findByLabelText('Email')).toHaveValue('new@example.com');
  });

  it('validates signup, handles a bad referral code and completes', async () => {
    const { user, state } = mount('/signup?ref=BADCODE&src=hero');
    expect(await screen.findByLabelText(/Referral code/)).toHaveValue('BADCODE');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Full name needs at least 2 characters')).toBeInTheDocument();
    await expectAccessible();
    await user.type(screen.getByLabelText('Full name'), 'Ada Okafor');
    await user.type(screen.getByLabelText('Work email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Workspace name'), 'Kola Foods');
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await user.click(await screen.findByRole('button', { name: 'Remove referral code' }));
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(state.calls.filter((c) => c === 'POST /auth/register')).toHaveLength(2);
  });

  it('verifies an email once and removes the token from the URL', async () => {
    const { router, state } = mount(`/verify-email?token=${MOCK_TOKEN}`);
    expect(await screen.findByRole('heading', { name: 'Email verified' })).toBeInTheDocument();
    expect(state.calls.filter((c) => c === 'POST /auth/verify-email')).toHaveLength(1);
    expect(router.state.location.search).toBe('');
  });

  it('explains that existing accounts cannot accept invitations', async () => {
    const { user } = mount('/invitations/accept?token=another-token-that-is-long');
    await user.type(await screen.findByLabelText('Full name'), 'Ada Okafor');
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Accept invitation' }));
    expect(await screen.findByText('This email already has an account')).toBeInTheDocument();
  });

  it('signs out from the account menu', async () => {
    localStorage.setItem(keys.tour, '1');
    const { user, state } = mount('/', createMockState({ signedIn: true }));
    await user.click(await screen.findByRole('button', { name: 'Account menu' }, { timeout: 4000 }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(state.signedIn).toBe(false);
  });
});

describe('workspace shell', () => {
  beforeEach(() => localStorage.setItem(keys.tour, '1'));

  it('shows owners every page and the trial banner', async () => {
    mount('/', createMockState({ signedIn: true }));
    expect(await screen.findByText(/days left in your trial/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(within(sidebar()).getByRole('link', { name: 'Audit log' })).toBeInTheDocument();
    await expectAccessible();
  });

  it('hides and blocks pages a viewer cannot open', async () => {
    mount('/settings/audit', createMockState({ signedIn: true, role: 'viewer' }));
    expect(await screen.findByText('You do not have access', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(within(sidebar()).queryByRole('link', { name: 'Audit log' })).toBeNull();
    expect(await screen.findByRole('link', { name: 'View billing' })).toBeInTheDocument();
  });

  it('switches workspace and reloads workspace data', async () => {
    const { user } = mount('/', createMockState({ signedIn: true }));
    await user.click(await screen.findByRole('button', { name: /Workspace: Kola Foods/ }, { timeout: 4000 }));
    await user.click(await screen.findByRole('menuitem', { name: 'Kola Retail' }));
    expect(await screen.findByText('Monitoring is paused')).toBeInTheDocument();
    expect(localStorage.getItem(keys.workspace)).toBe(ORG_B);
    expect(within(sidebar()).queryByRole('link', { name: 'Audit log' })).toBeNull();
  });

  it('sends a suspended workspace to the picker', async () => {
    const state = createMockState({ signedIn: true });
    mount('/', state);
    await screen.findByRole('heading', { name: 'Dashboard' }, { timeout: 4000 });
    state.workspaces[0]!.status = 'suspended';
    await api!.call('organization').catch(() => undefined);
    expect(await screen.findByText('That workspace is suspended')).toBeInTheDocument();
  });

  it('rejects malformed ids and opens mention search', async () => {
    const { user, router } = mount('/mentions/nope', createMockState({ signedIn: true }));
    expect(await screen.findByText('We could not find that page', {}, { timeout: 4000 })).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Search mentions' }), 'lagos{Enter}');
    await waitFor(() => expect(router.state.location.search).toBe('?q=lagos'));
  });
});

describe('monitoring', () => {
  beforeEach(() => localStorage.setItem(keys.tour, '1'));
  const signedIn = (role?: 'viewer') => createMockState({ signedIn: true, role });

  it('filters, bookmarks and tags mentions', async () => {
    const { user, state, router } = mount('/mentions', signedIn());
    const db = state.monitoring.get(ORG_A)!;
    const first = db.mentions[0]!;
    await user.click((await screen.findAllByRole('button', { name: `Bookmark ${first.title}` }))[0]!);
    await waitFor(() => expect(first.bookmarked_at).not.toBeNull());
    await user.click(screen.getAllByRole('button', { name: `Edit tags for ${first.title}` })[0]!);
    await user.type(await screen.findByRole('textbox', { name: 'Tags' }), 'Press{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save tags' }));
    await waitFor(() => expect(first.tags).toEqual(['press']));
    await user.click(screen.getByRole('button', { name: 'Bookmarked' }));
    await waitFor(() => expect(router.state.location.search).toBe('?bookmarked=true'));
    await user.click(screen.getByRole('button', { name: 'Remove Bookmarked' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    await expectAccessible();
  });

  it('records a correction on a mention', async () => {
    const state = signedIn();
    const mention = state.monitoring.get(ORG_A)!.mentions[3]!;
    const { user } = mount(`/mentions/${mention.id}`, state);
    await user.click(await screen.findByRole('button', { name: 'Correct' }));
    const topic = await screen.findByLabelText('Topic');
    await user.clear(topic);
    await user.type(topic, 'Farming');
    await user.click(screen.getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(mention.topic).toBe('Farming'));
    expect(mention.corrections).toHaveLength(1);
    expect(await screen.findByText('Topic changed')).toBeInTheDocument();
    await expectAccessible();
  });

  it('keeps mention actions away from viewers', async () => {
    mount('/mentions', signedIn('viewer'));
    await screen.findByRole('table', { name: 'Mentions' });
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Bookmark / })).toBeNull();
  });

  it('walks a new workspace through onboarding', async () => {
    const state = signedIn();
    const db = createMonitoring(ORG_A, 'Kola Foods', true);
    state.monitoring.set(ORG_A, db);
    const { user, router } = mount('/', state);
    await screen.findByRole('heading', { name: 'Tell us about your brand' });
    await expectAccessible();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(await screen.findByLabelText('Word to track'), 'Kola Foods{Enter}');
    await waitFor(() => expect(db.keywords).toHaveLength(1));
    for (const name of ['Continue', 'Continue', 'Continue', 'Decide later']) {
      const button = await screen.findByRole('button', { name });
      await waitFor(() => expect(button).toBeEnabled());
      await user.click(button);
    }
    await user.click(await screen.findByRole('button', { name: 'Finish setup' }));
    await screen.findByRole('heading', { name: 'Your record has started' });
    expect(db.org.onboarding_completed_at).not.toBeNull();
    expect(db.runs).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Open dashboard' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it.each([
    ['/settings/keywords', 'Keywords'],
    ['/settings/sources', 'Sources'],
    ['/collection', 'Collection runs'],
    ['/insights', 'Insights'],
    ['/competitors', 'Competitors'],
    ['/briefings', 'Briefings'],
    ['/smart-search', 'Smart search'],
    ['/alerts', 'Alerts'],
  ])('renders %s', async (path, heading) => {
    mount(path, signedIn());
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('main [aria-busy="true"]')).toBeNull());
    expect(screen.queryByText('This did not load')).toBeNull();
    await expectAccessible();
  });
});

describe('billing', () => {
  beforeEach(() => localStorage.setItem(keys.tour, '1'));
  const signedIn = (role?: 'viewer') => createMockState({ signedIn: true, role });

  it('applies a coupon and sends the customer to checkout', async () => {
    const { user, state, router } = mount('/billing', signedIn());
    const choose = await screen.findByRole('button', { name: 'Choose Growth' });
    await waitFor(() => expect(choose).toBeEnabled());
    await user.click(choose);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Coupon code/), 'SAVE20');
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }));
    const pay = await within(dialog).findByRole('button', { name: 'Pay ₦36,000' });
    await expectAccessible();
    await user.click(pay);
    await waitFor(() => expect(router.state.location.pathname).toBe('/billing/stub/checkout'));
    expect(state.calls).toContain('POST /billing/checkout');
    expect(JSON.parse(localStorage.getItem(keys.checkout)!)).toMatchObject({ organizationId: ORG_A, planCode: 'growth' });
  });

  it('uses change-plan for a paid subscription and cancels at period end', async () => {
    const state = signedIn();
    state.subscription = 'active';
    const { user } = mount('/billing', state);
    await user.click(await screen.findByRole('button', { name: 'Cancel plan' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Cancel plan' }));
    await screen.findByText('Your plan will not renew');
    await user.click(await screen.findByRole('button', { name: 'Switch to Enterprise' }));
    expect(await screen.findByText('A new month starts today')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Pay / }));
    await waitFor(() => expect(state.calls).toContain('POST /billing/change-plan'));
  });

  it('verifies a payment on return and clears the saved checkout', async () => {
    localStorage.setItem(keys.checkout, JSON.stringify({ reference: 'mdt-123', organizationId: ORG_A }));
    const { state } = mount('/billing/success?reference=mdt-123', signedIn());
    expect(await screen.findByText('Payment confirmed')).toBeInTheDocument();
    expect(state.calls).toContain('POST /billing/verify/mdt-123');
    await waitFor(() => expect(localStorage.getItem(keys.checkout)).toBeNull());
  });

  it('does not trust a failed payment return', async () => {
    mount('/billing/success?reference=failed-1', signedIn());
    expect(await screen.findByText('Payment was not completed')).toBeInTheDocument();
    expect(screen.queryByText('Payment confirmed')).toBeNull();
  });

  it('leaves the subscription alone when checkout is abandoned', async () => {
    const { state } = mount('/billing/cancel', signedIn());
    expect(await screen.findByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/billing');
    expect(state.calls).not.toContain('POST /billing/cancel');
  });

  it('shows billing read-only to viewers', async () => {
    mount('/billing', signedIn('viewer'));
    expect(await screen.findByText(/Only workspace owners and admins can make changes/)).toBeInTheDocument();
    for (const button of await screen.findAllByRole('button', { name: 'Owners and admins only' })) expect(button).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Cancel trial' })).toBeNull();
  });

  it('saves billing details', async () => {
    const { user, state } = mount('/billing/details', signedIn());
    await user.type(await screen.findByLabelText(/Billing name/), 'Kola Foods Ltd');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await screen.findByText('Billing details saved');
    expect(state.calls).toContain('PATCH /billing/profile');
  });

  it.each([
    ['/billing', 'Billing'],
    ['/billing/addons', 'Add-ons'],
    ['/billing/invoices', 'Invoices'],
    ['/billing/invoices/00000092-0000-4000-8000-000000000001', 'Receipt MDT-000124'],
    ['/billing/referrals', 'Referrals'],
    ['/billing/details', 'Billing details'],
  ])('renders %s', async (path, heading) => {
    mount(path, signedIn());
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('main [aria-busy="true"]')).toBeNull());
    expect(screen.queryByText('This did not load')).toBeNull();
    await expectAccessible();
  });
});

describe('workspace and account', () => {
  beforeEach(() => localStorage.setItem(keys.tour, '1'));

  it('creates a monthly report', async () => {
    const { user, state } = mount('/reports', createMockState({ signedIn: true }));
    await user.click(await screen.findByRole('button', { name: 'Create report' }));
    expect(await screen.findAllByText(/report is ready/)).not.toHaveLength(0);
    expect(state.calls).toContain('POST /reports');
  });

  it.each([
    ['/reports', 'Reports'],
    ['/reports/00000083-0000-4000-8000-000000000003', /report$/],
    ['/exports', 'Exports'],
    ['/settings/team', 'Team'],
    ['/settings/workspace', 'Workspace settings'],
    ['/settings/audit', 'Audit log'],
    ['/account', 'Profile'],
    ['/account/security', 'Security'],
    ['/account/sessions', 'Sessions'],
    ['/account/privacy', 'Privacy'],
  ])('renders %s', async (path, heading) => {
    mount(path, createMockState({ signedIn: true }));
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('main [aria-busy="true"]')).toBeNull());
    expect(screen.queryByText('This did not load')).toBeNull();
    await expectAccessible();
  });
});
