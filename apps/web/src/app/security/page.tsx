import { Tile, type Glyph } from '../../components/icons';
import { ClosingCta, Eyebrow, PageHero } from '../../components/layout';
import { mailto, site } from '../../lib/config';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Security',
  description: 'Two-factor sign-in, session management, workspace roles, the audit log, data download and account deletion in MyDigitalToma.',
  path: '/security',
});

const controls: Array<{ icon: Glyph; title: string; body: string }> = [
  { icon: 'key', title: 'Two-factor sign-in', body: 'Turn on a time-based code from an authenticator app. Turning it off requires your password and a current code.' },
  { icon: 'sessions', title: 'Sessions', body: 'See your active sessions with device and last-use details. Sign out any session, or sign out everywhere.' },
  { icon: 'shield', title: 'Passwords and lockout', body: 'Passwords must be at least 12 characters. Repeated failed sign-ins temporarily lock the account, and resetting a password ends all sessions.' },
  { icon: 'audit', title: 'Audit log', body: 'Owners and admins can review the latest 100 workspace actions, including who acted and when.' },
  { icon: 'download', title: 'Download your data', body: 'Download a JSON file of your account details and workspace data from your account settings.' },
  { icon: 'remove', title: 'Delete your account', body: 'Account deletion requires your password and confirmation. It permanently deletes every workspace you own, cancels its billing and anonymises your user record.' },
];

const roles = [
  ['Owner', 'Full control. Created with the workspace. The owner cannot be changed or removed.'],
  ['Admin', 'Same customer permissions as the owner, including billing, team, sources, workspace settings and the audit log.'],
  ['Analyst', 'Runs the monitoring work: search words, corrections, alerts, competitors, searches, briefings, reports and exports.'],
  ['Viewer', 'Reads the workspace without making changes.'],
];

export default function Security() {
  return (
    <>
      <PageHero eyebrow="Security" title="Controls you can see and use." lead="Here is what MyDigitalToma provides today for protecting accounts and managing access to your records." crumbs={[['/', 'Home']]} />
      <section aria-labelledby="acc" className="page-container section">
        <h2 id="acc" className="mb-10 text-title tracking-tight">Account and data controls</h2>
        <ul className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-2">
          {controls.map((c) => (
            <li key={c.title} className="flex gap-5 bg-card p-6 sm:p-8">
              <Tile name={c.icon} />
              <div>
                <h3 className="text-card-title">{c.title}</h3>
                <p className="mt-2 text-fg-soft">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="roles" className="section border-y border-border-warm bg-subtle">
        <div className="page-container grid12 gap-y-8">
          <div className="space-y-4 lg:col-span-4">
            <Eyebrow>Roles</Eyebrow>
            <h2 id="roles" className="text-title tracking-tight">Four levels of access</h2>
            <p className="text-lead text-fg-soft">Roles belong to each workspace and are enforced by the server.</p>
          </div>
          <dl className="depth-card divide-y overflow-hidden rounded-xl lg:col-span-8">
            {roles.map(([r, b]) => (
              <div key={r} className="grid gap-1 p-6 sm:grid-cols-[8rem_1fr] sm:gap-6">
                <dt className="font-display font-semibold text-fg">{r}</dt>
                <dd className="text-fg-soft">{b}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section aria-labelledby="report-sec" className="page-container py-16">
        <div className="max-w-2xl space-y-3">
          <h2 id="report-sec" className="text-section">Questions or a concern?</h2>
          <p className="text-lead text-fg-soft">Email <a className="link break-all" href={mailto('Security')}>{site.supportEmail}</a>. Payments are completed on Paystack.</p>
        </div>
      </section>
      <ClosingCta src="security" />
    </>
  );
}
