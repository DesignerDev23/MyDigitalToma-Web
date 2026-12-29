import { Logo } from '@mdt/ui';
import Link from 'next/link';
import { featureNav } from '../content/features';
import { guideNav } from '../content/help/index';
import { solutionNav } from '../content/solutions';
import { mailto, site } from '../lib/config';
import { loginUrl } from '../lib/links';
import { ConsentSettingsButton } from './consent';

const linkClass = 'inline-flex min-h-11 items-center text-fg-soft hover:text-fg hover:underline underline-offset-4';

export function LegalDetail({ detail }: { detail: { text: string; missing: boolean } }) {
  return detail.missing ? <span className="rounded-sm border border-dashed border-border-strong bg-signal-surface px-1.5 py-0.5 text-fg">{detail.text}</span> : <>{detail.text}</>;
}

export function Footer() {
  const groups = [
    { title: 'Product', links: [['/features', 'All features'], ...featureNav.map((f) => [`/features/${f.slug}`, f.name]), ['/pricing', 'Pricing'], ['/how-it-works', 'How it works']] },
    { title: 'Solutions', links: [['/solutions', 'All solutions'], ...solutionNav.map((s) => [`/solutions/${s.slug}`, s.name])] },
    { title: 'Help', links: [['/help', 'Help centre'], ...guideNav.map((g) => [`/help/${g.slug}`, g.title])] },
    { title: 'Company', links: [['/about', 'About'], ['/security', 'Security'], ['/contact', 'Contact']] },
  ];

  return (
    <footer className="border-t border-border-warm bg-subtle">
      <div className="page-container pt-16 pb-8">
        <div className="grid12 gap-y-12">
          <div className="flex flex-col gap-5 lg:col-span-4 lg:pr-8">
            <Logo className="h-8 self-start" />
            <p className="max-w-xs font-display text-section font-semibold tracking-tight text-fg">
              Every mention, on record<span className="signal-dot ml-1" aria-hidden="true" />
            </p>
            <div>
              <p className="eyebrow">Support</p>
              <a href={mailto()} className="link inline-flex min-h-11 items-center break-all">
                {site.supportEmail}
              </a>
            </div>
            {site.social.length > 0 && (
              <ul aria-label="Social links" className="flex flex-wrap gap-x-4">
                {site.social.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} className={linkClass} target="_blank" rel="noopener noreferrer">
                      {s.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 lg:col-span-8">
            {groups.map((g) => (
              <div key={g.title}>
                <h2 className="eyebrow mb-2 font-sans">{g.title}</h2>
                <ul>
                  {g.links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href!} className={linkClass}>
                        {label}
                      </Link>
                    </li>
                  ))}
                  {g.title === 'Company' && (
                    <li>
                      <a href={loginUrl()} className={linkClass}>
                        Sign in
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-border-warm pt-6 text-label text-fg-muted lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <p>
              © {new Date().getFullYear()} <LegalDetail detail={site.legal.name} />
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-2">
              <LegalDetail detail={site.legal.address} />
              <span>
                Reg. no. <LegalDetail detail={site.legal.registration} />
              </span>
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-5">
            {[
              ['/privacy', 'Privacy'],
              ['/terms', 'Terms'],
              ['/cookies', 'Cookies'],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href!} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <ConsentSettingsButton className={linkClass} />
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
