import Link from 'next/link';
import { HelpSearch } from '../../components/help-search';
import { SiteIcon, Tile } from '../../components/icons';
import { PageHero } from '../../components/layout';
import { guides } from '../../content/help';
import { mailto, site } from '../../lib/config';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Help centre',
  description: 'Guides for getting started with MyDigitalToma, writing search words, choosing sources, creating reports and managing billing.',
  path: '/help',
});

export default function HelpPage() {
  const [first, ...rest] = guides;
  return (
    <>
      <PageHero eyebrow="Help centre" title="How can we help?" lead="Short guides on setting up and running your workspace." crumbs={[['/', 'Home']]} />
      <div className="page-container py-14 lg:py-20">
        <HelpSearch>
          <div className="grid gap-5 lg:grid-cols-12">
            <Link href={`/help/${first!.slug}`} data-theme="dark" data-surface="ink" className="brand-gradient group flex flex-col justify-between gap-10 rounded-xl p-8 lg:col-span-5 lg:row-span-2">
              <Tile name={first!.icon} />
              <div>
                <p className="eyebrow">Start here</p>
                <h2 className="mt-2 text-title tracking-tight group-hover:underline">{first!.title}</h2>
                <p className="mt-3 text-lead text-fg-soft">{first!.summary}</p>
              </div>
              <span className="inline-flex items-center gap-2 font-medium text-accent-text">Read the guide <SiteIcon name="arrow" size={16} /></span>
            </Link>
            <ul className="grid gap-5 sm:grid-cols-2 lg:col-span-7 lg:row-span-2">
              {rest.map((g) => (
                <li key={g.slug} className="depth-card relative rounded-xl p-6 hover:shadow-raised">
                  <Tile name={g.icon} />
                  <h2 className="mt-4 text-card-title">
                    <Link href={`/help/${g.slug}`} className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline">{g.title}</Link>
                  </h2>
                  <p className="mt-2 text-fg-soft">{g.summary}</p>
                </li>
              ))}
            </ul>
          </div>
        </HelpSearch>
        <p className="mt-14 border-t border-border-warm pt-8 text-lead text-fg-soft">
          Still stuck? Email <a href={mailto()} className="link break-all">{site.supportEmail}</a> or use the <Link href="/contact" className="link">contact page</Link>.
        </p>
      </div>
    </>
  );
}
