import { createPlatformApi, platformEndpoints, type PlatformApi, type PlatformEndpoint, type StaffRole } from '@mdt/api/platform';
import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { setupServer } from 'msw/node';
import { StrictMode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './api/query-client';
import { App, createRouter, routeTable } from './app';
import { createHandlers, createMockState, MOCK_CODE, MOCK_PASSWORD, type MockState } from './mocks/handlers';
import { canCall } from './permissions/permissions';
import { Providers } from './providers';

const server = setupServer();
let api: PlatformApi | undefined;
const disposables: Array<() => void> = [];

beforeAll(async () => {
  window.scrollTo = () => undefined;
  vi.setConfig({ testTimeout: 40_000 });
  configure({ asyncUtilTimeout: 8_000 });
  await Promise.all([import('./shell/admin-shell'), import('./features/auth/login-page'), import('./features/dashboard/dashboard-page'), import('./features/workspaces/workspace-page'), import('@mdt/ui/charts')]);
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

function client(state: MockState) {
  server.use(...createHandlers(state));
  let n = 0;
  api = createPlatformApi({
    baseUrl: 'http://localhost/api/v1',
    healthUrl: 'http://localhost',
    fetch: (input, init) => fetch(input, init),
    lock: (fn) => fn(),
    channel: { post: () => undefined, subscribe: () => () => undefined, close: () => undefined },
    marker: { read: () => n, bump: () => void (n += 1) },
  });
  return api;
}

function mount(path: string, role?: StaffRole, state = createMockState({ role })) {
  const a = client(state);
  const router = createRouter(path);
  const queryClient = createQueryClient();
  disposables.push(() => {
    cleanup();
    router.dispose();
    queryClient.clear();
  });
  render(
    <StrictMode>
      <Providers api={a} queryClient={queryClient}>
        <App router={router} />
      </Providers>
    </StrictMode>,
  );
  return { state, router, queryClient, user: userEvent.setup({ delay: null }) };
}

const sidebar = () => screen.getByRole('navigation', { name: 'Main' });
const routes = (Object.keys(platformEndpoints) as PlatformEndpoint[]).map((name) => ({ name, method: platformEndpoints[name].method, re: new RegExp(`^${platformEndpoints[name].path.replace(/:\w+/g, '[^/]+')}$`) }));
function forbiddenCalls(state: MockState, role: StaffRole) {
  return state.calls.filter((call) => {
    const [method, path] = call.split(' ');
    const route = routes.find((r) => r.method === method && r.re.test(path!));
    return route && !canCall(role, route.name);
  });
}

describe('sample backend', () => {
  it('answers every read with a valid response', async () => {
    const state = createMockState({ role: 'super_admin' });
    const a = client(state);
    await a.client.restore();
    const db = state.db;
    const ids: Partial<Record<PlatformEndpoint, string>> = { user: db.users[0]!.id, redemptions: db.coupons[0]!.id, run: db.runs[1]!.id, accuracyRun: db.accuracyRuns[0]!.id };
    for (const name of Object.keys(platformEndpoints) as PlatformEndpoint[]) {
      const spec = platformEndpoints[name];
      if (spec.method !== 'GET') continue;
      await a.call(name, { id: spec.path.includes(':id') ? (ids[name] ?? db.orgs[0]!.id) : undefined }).catch((err: unknown) => {
        throw new Error(`${name}: ${JSON.stringify(err)} ${(err as Error).message}`);
      });
    }
  });
});

describe('sign-in', () => {
  it('asks for the two-factor code and opens the dashboard', async () => {
    const { user } = mount('/');
    await user.type(await screen.findByLabelText('Email'), 'super@example.com');
    await expectAccessible();
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(await screen.findByLabelText('Digit 1 of 6'));
    await user.keyboard(MOCK_CODE);
    await screen.findByRole('heading', { name: 'Dashboard' });
  });

  it('sets up two-factor once on first sign-in', async () => {
    const { user, state } = mount('/login');
    await user.type(await screen.findByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByText('JBSWY3DPEHPK3PXP');
    expect(state.calls.filter((c) => c.endsWith('/totp/setup'))).toHaveLength(1);
    expect(api!.client.hasSession).toBe(false);
    await user.click(screen.getByLabelText('Digit 1 of 6'));
    await user.keyboard(MOCK_CODE);
    await user.click(screen.getByRole('button', { name: 'Confirm setup' }));
    await screen.findByText(/Two-factor sign-in is on/);
    await user.click(screen.getByLabelText('Digit 1 of 6'));
    await user.keyboard(MOCK_CODE);
    await screen.findByRole('heading', { name: 'Dashboard' });
  });
});

describe('permission gating', () => {
  it('hides billing from support and never requests it', async () => {
    const { state, router } = mount('/', 'support');
    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(within(sidebar()).queryByRole('link', { name: 'Invoices' })).toBeNull();
    expect(within(sidebar()).getByRole('link', { name: 'Analysis' })).toBeInTheDocument();
    await router.navigate('/billing');
    await screen.findByText('You do not have access');
    await router.navigate('/users');
    await screen.findByText('Ada Okafor');
    expect(screen.queryByRole('link', { name: 'Ada Okafor' })).toBeNull();
    expect(forbiddenCalls(state, 'support')).toEqual([]);
  });

  it('keeps finance read-only', async () => {
    const state = createMockState({ role: 'finance' });
    const { router } = mount(`/workspaces/${state.db.orgs[0]!.id}?tab=billing`, 'finance', state);
    await screen.findByRole('heading', { name: 'Subscription' });
    expect(screen.queryByRole('button', { name: 'Create invoice' })).toBeNull();
    expect(within(sidebar()).queryByRole('link', { name: 'Collection runs' })).toBeNull();
    await router.navigate('/billing/plans');
    await screen.findByRole('heading', { name: 'Plans', level: 1 });
    expect(forbiddenCalls(state, 'finance')).toEqual([]);
  });
});

describe('main flows', () => {
  it('renders every page for a super admin', async () => {
    const { router, queryClient, state } = mount('/', 'super_admin');
    await screen.findByRole('heading', { name: 'Dashboard' });
    const paths = routeTable.map((r) => (r.path === '/workspaces/:id' ? `/workspaces/${state.db.orgs[0]!.id}` : r.path === '/users/:id' ? `/users/${state.db.users[0]!.id}` : r.path));
    for (const path of paths) {
      await router.navigate(path);
      await waitFor(() => expect(document.querySelector('main h1')).not.toBeNull());
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      const failed = queryClient.getQueryCache().findAll().filter((q) => q.state.status === 'error');
      expect(failed.map((q) => String(q.queryKey[1])), path).toEqual([]);
      expect(screen.queryByText('This did not load'), path).toBeNull();
    }
  }, 90_000);

  it('creates an invoice in kobo', async () => {
    const state = createMockState({ role: 'super_admin' });
    const { user } = mount(`/workspaces/${state.db.orgs[0]!.id}?tab=billing`, 'super_admin', state);
    await user.click(await screen.findByRole('button', { name: 'Create invoice' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('The customer is emailed automatically.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Amount (₦)'), '1500.25');
    await user.click(within(dialog).getByRole('button', { name: 'Create invoice' }));
    await waitFor(() => expect(state.bodies).toContainEqual({ name: 'createInvoice', body: { amountKobo: 150_025, status: 'paid', months: 1, activate: false } }));
  });

  it('removes a member through the looked-up membership id', async () => {
    const state = createMockState({ role: 'super_admin' });
    const org = state.db.orgs[0]!;
    const membership = state.db.memberships[1]!;
    const member = state.db.users.find((u) => u.id === membership.user_id)!;
    const { user } = mount(`/workspaces/${org.id}?tab=members`, 'super_admin', state);
    await screen.findByText('Only owner');
    await user.click(screen.getByRole('button', { name: `Actions for ${member.full_name}` }));
    await user.click(await screen.findByRole('menuitem', { name: 'Remove' }));
    await user.click(await screen.findByRole('button', { name: 'Remove member' }));
    await waitFor(() => expect(state.calls).toContain(`DELETE /platform/organizations/${org.id}/members/${membership.id}`));
  });

  it('requires the slug and a reason to delete a workspace', async () => {
    const state = createMockState({ role: 'super_admin' });
    const org = state.db.orgs[1]!;
    const { user, router } = mount(`/workspaces/${org.id}`, 'super_admin', state);
    await user.click(await screen.findByRole('button', { name: 'Actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete workspace' }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Delete workspace' });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/to confirm/), org.slug);
    await user.type(within(dialog).getByLabelText('Reason'), 'Closed account');
    await user.click(submit);
    await waitFor(() => expect(router.state.location.pathname).toBe('/workspaces'));
    expect(state.bodies).toContainEqual({ name: 'deleteOrganization', body: { confirm: org.slug, reason: 'Closed account' } });
  });

  it('opens a workspace for support only with a grant', async () => {
    const state = createMockState({ role: 'support' });
    const org = state.db.orgs[0]!;
    const { user } = mount(`/workspaces/${org.id}`, 'support', state);
    await user.click(await screen.findByRole('button', { name: 'Request access' }));
    expect(state.calls).not.toContain(`GET /platform/organizations/${org.id}`);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Reason'), 'Ticket 42');
    await user.click(within(dialog).getByRole('button', { name: 'Grant access' }));
    await screen.findByRole('heading', { name: org.name, level: 1 });
    expect(state.calls).not.toContain(`GET /platform/support/organizations/${org.id}`);
    await user.click(screen.getByRole('button', { name: 'Open snapshot' }));
    await screen.findByText('Recent mentions');
    expect(state.calls.filter((c) => c === `GET /platform/support/organizations/${org.id}`)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'End access' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'End access' }));
    await screen.findByText(/has ended/);
    expect(screen.queryByRole('heading', { name: org.name, level: 1 })).toBeNull();
  });

  it('shows a wrong current password as a form error', async () => {
    const { user, state } = mount('/account', 'finance');
    await user.type(await screen.findByLabelText('Current password'), 'WrongPassword1');
    await user.type(screen.getByLabelText('New password'), 'AnotherPassword1');
    const refreshes = state.calls.filter((c) => c.endsWith('/auth/refresh')).length;
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await screen.findByText('Current password is incorrect');
    expect(state.calls.filter((c) => c.endsWith('/auth/refresh'))).toHaveLength(refreshes);
  });

  it('previews an announcement before sending', async () => {
    const { user, state } = mount('/communications/announcements', 'super_admin');
    await user.type(await screen.findByLabelText('Title'), 'Maintenance');
    await user.type(screen.getByLabelText('Message'), 'Short downtime tonight.');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Choose an audience');
    await user.click(screen.getByRole('combobox', { name: /Audience/ }));
    await user.click(await screen.findByRole('option', { name: 'All workspaces' }));
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(state.bodies).toHaveLength(0);
    await user.click(within(confirm).getByRole('button', { name: 'Send announcement' }));
    await waitFor(() => expect(state.bodies).toContainEqual({ name: 'announce', body: { title: 'Maintenance', body: 'Short downtime tonight.', email: false } }));
  });

  it('confirms before turning off a platform setting', async () => {
    const { user, state } = mount('/system/settings', 'super_admin');
    await user.click(await screen.findByRole('switch', { name: 'Collection' }));
    expect(state.bodies).toHaveLength(0);
    await user.click(await screen.findByRole('button', { name: 'Turn off' }));
    await waitFor(() => expect(state.bodies).toContainEqual({ name: 'updateSettings', body: { collectionEnabled: false } }));
  });
});
