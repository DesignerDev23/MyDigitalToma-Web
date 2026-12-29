import { Banner, Button, StateView } from '@mdt/ui';
import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, createMemoryRouter, Navigate, Outlet, RouterProvider, useLocation, type RouteObject } from 'react-router';
import { useApi } from './api/context';
import { ErrorBoundary, FullPageLoader, NotFound, ValidId } from './components/states';
import { AuthLayout, safeNext } from './features/auth/auth-layout';
import { errorMessage } from './lib/errors';
import { RequirePermission } from './permissions/gate';
import { routes } from './route-table';
import { useSession } from './session/session-provider';
import { GlobalErrors } from './shell/global-errors';

const AppShell = lazy(() => import('./shell/app-shell').then((m) => ({ default: m.AppShell })));
const LoginPage = lazy(() => import('./features/auth/login-page'));
const SignupPage = lazy(() => import('./features/auth/signup-page'));
const WorkspacesPage = lazy(() => import('./features/workspaces/workspaces-page'));
const recovery = (name: 'VerifyEmailPage' | 'ResendVerificationPage' | 'ForgotPasswordPage' | 'ResetPasswordPage' | 'AcceptInvitationPage') =>
  lazy(() => import('./features/auth/recovery-pages').then((m) => ({ default: m[name] })));
const VerifyEmailPage = recovery('VerifyEmailPage');
const ResendVerificationPage = recovery('ResendVerificationPage');
const ForgotPasswordPage = recovery('ForgotPasswordPage');
const ResetPasswordPage = recovery('ResetPasswordPage');
const AcceptInvitationPage = recovery('AcceptInvitationPage');

const OnboardingPage = lazy(() => import('./features/onboarding/onboarding-page'));
const PresentationPage = lazy(() => import('./features/dashboard/presentation-page'));
const mentions = (name: 'MentionsPage' | 'MentionDetailPage') => lazy(() => import('./features/mentions').then((m) => ({ default: m[name] })));
const payment = (name: 'PaymentSuccessPage' | 'PaymentCancelPage' | 'StubCheckoutPage') => lazy(() => import('./features/billing/payment-return').then((m) => ({ default: m[name] })));

const pages: Record<string, ComponentType> = {
  '/reports': lazy(() => import('./features/reports/reports-page')),
  '/reports/:id': lazy(() => import('./features/reports/report-detail-page')),
  '/exports': lazy(() => import('./features/exports/exports-page')),
  '/exports/:id': lazy(() => import('./features/exports/export-detail-page')),
  '/settings/team': lazy(() => import('./features/team/team-page')),
  '/settings/workspace': lazy(() => import('./features/settings/workspace-settings-page')),
  '/settings/audit': lazy(() => import('./features/audit/audit-page')),
  '/account': lazy(() => import('./features/account/profile-page')),
  '/account/security': lazy(() => import('./features/account/security-page')),
  '/account/sessions': lazy(() => import('./features/account/sessions-page')),
  '/account/privacy': lazy(() => import('./features/account/privacy-page')),
  '/': lazy(() => import('./features/dashboard/dashboard-page')),
  '/mentions': mentions('MentionsPage'),
  '/mentions/:id': mentions('MentionDetailPage'),
  '/insights': lazy(() => import('./features/insights/insights-page')),
  '/competitors': lazy(() => import('./features/competitors/competitors-page')),
  '/competitors/:id': lazy(() => import('./features/competitors/competitor-detail-page')),
  '/briefings': lazy(() => import('./features/briefings/briefings-page')),
  '/briefings/:id': lazy(() => import('./features/briefings/briefing-detail-page')),
  '/smart-search': lazy(() => import('./features/smart-search/smart-search-page')),
  '/smart-search/:id': lazy(() => import('./features/smart-search/smart-search-run-page')),
  '/alerts': lazy(() => import('./features/alerts/alerts-page')),
  '/settings/keywords': lazy(() => import('./features/keywords/keywords-page')),
  '/settings/sources': lazy(() => import('./features/sources/sources-page')),
  '/collection': lazy(() => import('./features/collection/collection-page')),
  '/collection/:id': lazy(() => import('./features/collection/collection-run-page')),
  '/billing': lazy(() => import('./features/billing/billing-page')),
  '/billing/addons': lazy(() => import('./features/billing/addons-page')),
  '/billing/invoices': lazy(() => import('./features/billing/invoices-page')),
  '/billing/invoices/:id': lazy(() => import('./features/billing/invoice-detail-page')),
  '/billing/referrals': lazy(() => import('./features/billing/referrals-page')),
  '/billing/details': lazy(() => import('./features/billing/details-page')),
  '/billing/success': payment('PaymentSuccessPage'),
  '/billing/cancel': payment('PaymentCancelPage'),
  '/billing/stub/checkout': payment('StubCheckoutPage'),
  '/notifications': lazy(() => import('./features/notifications/notifications-page')),
};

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
      <Banner
        tone="error"
        title="MyDigitalToma is having trouble"
        className="shadow-raised"
        action={
          <Button size="sm" variant="secondary" loading={health.isFetching} onClick={() => void health.refetch()}>
            Check again
          </Button>
        }
      >
        The service is temporarily unavailable. Please try again in a moment.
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
  if (status === 'loading') return <FullPageLoader />;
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
  return (
    <>
      <GlobalErrors />
      <Outlet />
    </>
  );
}

function RequireWorkspace() {
  const { workspace } = useSession();
  if (!workspace) return <Navigate to="/workspaces" replace />;
  return <AppShell />;
}

function FullScreen({ children }: { children: ReactNode }) {
  const { workspace } = useSession();
  if (!workspace) return <Navigate to="/workspaces" replace />;
  return <ErrorBoundary key={workspace.id}>{children}</ErrorBoundary>;
}

export const routeObjects: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <StateView kind="error" description="Reload the page to try again." onRetry={() => window.location.reload()} />,
    children: [
      { path: '/login', element: <SignedOutOnly><LoginPage /></SignedOutOnly> },
      { path: '/signup', element: <SignedOutOnly><SignupPage /></SignedOutOnly> },
      { path: '/resend-verification', element: <ResendVerificationPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/invitations/accept', element: <AcceptInvitationPage /> },
      {
        element: <RequireSession />,
        children: [
          { path: '/workspaces', element: <WorkspacesPage /> },
          { path: '/onboarding', element: <FullScreen><OnboardingPage /></FullScreen> },
          { path: '/present', element: <FullScreen><RequirePermission permission="dashboard.read"><PresentationPage /></RequirePermission></FullScreen> },
          {
            element: <RequireWorkspace />,
            children: [
              ...routes.map((route) => {
                const Page = pages[route.path];
                let element = Page ? <Page /> : <NotFound />;
                if (route.path.includes(':id')) element = <ValidId>{element}</ValidId>;
                if (route.permission) element = <RequirePermission permission={route.permission}>{element}</RequirePermission>;
                return { path: route.path, element };
              }),
              { path: '*', element: <NotFound /> },
            ],
          },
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
