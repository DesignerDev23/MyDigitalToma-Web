import type { PlatformEndpoint } from '@mdt/api/platform';
import { Banner, Button, StateView } from '@mdt/ui';
import { safeNext } from '@mdt/ui/app';
import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, createMemoryRouter, Navigate, Outlet, RouterProvider, useLocation, type RouteObject } from 'react-router';
import { useApi } from './api/context';
import { ErrorBoundary, FullPageLoader, NotFound, ValidId } from './components/states';
import { AuthLayout } from './features/auth/auth-layout';
import { errorMessage } from './lib/errors';
import { RequireAccess } from './permissions/gate';
import { useSession } from './session/session-provider';
import { accountItem, navGroups } from './shell/navigation';

const AdminShell = lazy(() => import('./shell/admin-shell').then((m) => ({ default: m.AdminShell })));
const LoginPage = lazy(() => import('./features/auth/login-page'));

function from<M extends object>(load: () => Promise<M>) {
  return <K extends keyof M & `${string}Page`>(name: K & (M[K] extends ComponentType ? K : never)) => lazy(async () => ({ default: (await load())[name] as ComponentType }));
}
const dashboard = from(() => import('./features/dashboard/dashboard-page'));
const workspaces = from(() => import('./features/workspaces/workspaces-page'));
const workspace = from(() => import('./features/workspaces/workspace-page'));
const users = from(() => import('./features/users/users-page'));
const support = from(() => import('./features/support/support-page'));
const billing = from(() => import('./features/billing/overview-page'));
const invoices = from(() => import('./features/billing/invoices-page'));
const catalogue = from(() => import('./features/billing/catalogue-page'));
const promotions = from(() => import('./features/billing/promotions-page'));
const commerce = from(() => import('./features/billing/settings-page'));
const monitoring = from(() => import('./features/monitoring/monitoring-page'));
const costs = from(() => import('./features/monitoring/costs-page'));
const ai = from(() => import('./features/ai/ai-page'));
const comms = from(() => import('./features/communications/communications-page'));
const system = from(() => import('./features/system/system-page'));
const audit = from(() => import('./features/system/audit-page'));
const staff = from(() => import('./features/system/staff-page'));
const account = from(() => import('./features/account/account-page'));

const pages: Record<string, ComponentType> = {
  '/': dashboard('DashboardPage'),
  '/workspaces': workspaces('WorkspacesPage'),
  '/invitations': workspaces('InvitationsPage'),
  '/users': users('UsersPage'),
  '/support-access': support('SupportPage'),
  '/billing': billing('BillingPage'),
  '/billing/subscriptions': billing('SubscriptionsPage'),
  '/billing/invoices': invoices('InvoicesPage'),
  '/billing/webhooks': invoices('WebhooksPage'),
  '/billing/plans': catalogue('PlansPage'),
  '/billing/addons': catalogue('AddonsPage'),
  '/billing/coupons': promotions('CouponsPage'),
  '/billing/referrals': promotions('ReferralsPage'),
  '/billing/settings': commerce('CommerceSettingsPage'),
  '/monitoring/connectors': monitoring('ConnectorsPage'),
  '/monitoring/runs': monitoring('RunsPage'),
  '/monitoring/feeds': monitoring('FeedsPage'),
  '/monitoring/smart-searches': monitoring('SmartSearchesPage'),
  '/monitoring/competitors': monitoring('CompetitorsPage'),
  '/monitoring/costs': costs('CostsPage'),
  '/ai': ai('AnalysisPage'),
  '/ai/accuracy': ai('AccuracyPage'),
  '/communications/announcements': comms('AnnouncementsPage'),
  '/communications/mail': comms('MailPage'),
  '/communications/reports': comms('ReportsPage'),
  '/communications/exports': comms('ExportsPage'),
  '/system': system('HealthPage'),
  '/system/settings': system('PlatformSettingsPage'),
  '/system/audit': audit('AuditPage'),
  '/system/logins': audit('LoginsPage'),
  '/system/staff': staff('StaffPage'),
  '/account': account('AccountPage'),
};

export const routeTable: Array<{ path: string; call: PlatformEndpoint; Page: ComponentType }> = [
  ...[...navGroups.flatMap((g) => g.items), accountItem].map((i) => ({ path: i.path, call: i.call, Page: pages[i.path]! })),
  { path: '/workspaces/:id', call: 'organization', Page: workspace('WorkspacePage') },
  { path: '/users/:id', call: 'user', Page: users('UserPage') },
];

function ServiceBanner() {
  const api = useApi();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => (await api.client.health('ready')) || (await new Promise((r) => setTimeout(r, 1500)).then(() => api.client.health('ready'))),
    refetchInterval: (q) => (q.state.data === false ? 30_000 : 5 * 60_000),
    staleTime: 60_000,
    retry: false,
  });
  if (health.data !== false || !navigator.onLine) return null;
  return (
    <div className="fixed inset-x-3 top-3 z-toast mx-auto max-w-xl">
      <Banner tone="error" title="The platform API is not ready" className="shadow-raised" action={<Button size="sm" variant="secondary" loading={health.isFetching} onClick={() => void health.refetch()}>Check again</Button>}>
        The readiness check failed.
      </Banner>
    </div>
  );
}

function Root() {
  const { pathname } = useLocation();
  const { status, error, retry } = useSession();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  if (status === 'loading') return <FullPageLoader label="Opening the admin console" />;
  if (status === 'error') {
    return (
      <AuthLayout title="We could not sign you in">
        <StateView kind={navigator.onLine ? 'error' : 'offline'} compact description={errorMessage(error)} onRetry={retry} />
      </AuthLayout>
    );
  }
  return (
    <>
      <ServiceBanner />
      <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<FullPageLoader label="Loading" />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </>
  );
}

function SignedOutOnly({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const { search } = useLocation();
  if (status === 'signed-in') return <Navigate to={safeNext(new URLSearchParams(search).get('next'))} replace />;
  return <>{children}</>;
}

function RequireSession() {
  const { status, signedOutReason } = useSession();
  const location = useLocation();
  if (status !== 'signed-in') {
    const target = signedOutReason === 'signed-out' ? '/' : location.pathname + location.search;
    return <Navigate to={target === '/' ? '/login' : `/login?next=${encodeURIComponent(target)}`} replace />;
  }
  return <AdminShell />;
}

export const routeObjects: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <StateView kind="error" description="Reload the page to try again." onRetry={() => window.location.reload()} />,
    children: [
      { path: '/login', element: <SignedOutOnly><LoginPage /></SignedOutOnly> },
      {
        element: <RequireSession />,
        children: [
          ...routeTable.map(({ path, call, Page }) => ({ path, element: <RequireAccess call={call}>{path.includes(':id') ? <ValidId><Page /></ValidId> : <Page />}</RequireAccess> })),
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];

export function createRouter(initial?: string) {
  return initial ? createMemoryRouter(routeObjects, { initialEntries: [initial] }) : createBrowserRouter(routeObjects);
}

export function App({ router }: { router: ReturnType<typeof createRouter> }) {
  return <RouterProvider router={router} />;
}
