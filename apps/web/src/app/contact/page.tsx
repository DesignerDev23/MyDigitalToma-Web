import { TiltCard } from '@mdt/ui/motion';
import { buttonClass } from '../../components/button-class';
import { CopyEmail } from '../../components/copy-button';
import { SiteIcon, Tile, type Glyph } from '../../components/icons';
import { ArrowLink, PageHero } from '../../components/layout';
import { mailto, site } from '../../lib/config';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Contact',
  description: 'Get in touch with MyDigitalToma about setup, billing, your account or privacy.',
  path: '/contact',
});

const topics: Array<{ icon: Glyph; subject: string; body: string }> = [
  { icon: 'help', subject: 'Getting started', body: 'Help with signup, verification or setting up a workspace.' },
  { icon: 'monitoring', subject: 'Monitoring and sources', body: 'Questions about collection, sources or missing mentions.' },
  { icon: 'billing', subject: 'Billing and plans', body: 'Payments, invoices, add-ons or choosing a plan.' },
  { icon: 'roles', subject: 'Team and accounts', body: 'Invitations, roles and sign-in trouble.' },
  { icon: 'shield', subject: 'Security', body: 'Report a concern or ask about account protection.' },
  { icon: 'download', subject: 'Privacy and data', body: 'Questions or requests about personal data.' },
];

export default function Contact() {
  return (
    <>
      <PageHero eyebrow="Contact" title="Write to us." lead="Pick a topic to start an email with the right subject." crumbs={[['/', 'Home']]} />
      <div className="page-container section grid12 gap-y-10">
        <aside className="lg:col-span-4">
          <div data-theme="dark" data-surface="ink" className="brand-gradient space-y-5 rounded-xl p-7 lg:sticky lg:top-28">
            <p className="eyebrow">Support email</p>
            <p className="font-display text-card-title font-semibold break-all text-fg select-all">{site.supportEmail}</p>
            <div className="space-y-3">
              <a href={mailto()} className={buttonClass('primary')}><SiteIcon name="mail" size={18} /> Send an email</a>
              <CopyEmail email={site.supportEmail} />
            </div>
            <ArrowLink href="/help">Browse the help centre</ArrowLink>
          </div>
        </aside>
        <ul aria-label="Topics" className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          {topics.map((t) => (
            <li key={t.subject}>
              <TiltCard max={3} className="depth-card flex h-full flex-col gap-4 rounded-xl p-6">
                <Tile name={t.icon} />
                <h2 className="text-card-title">
                  <a href={mailto(t.subject)} className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline">{t.subject}</a>
                </h2>
                <p className="text-fg-soft">{t.body}</p>
                <span aria-hidden="true" className="mt-auto inline-flex items-center gap-2 font-medium text-accent-text">Email about this <SiteIcon name="arrow" size={16} /></span>
              </TiltCard>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
