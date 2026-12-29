import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { Eyebrow } from '../../../components/layout';
import Billing from '../../../content/help/billing.mdx';
import GettingStarted from '../../../content/help/getting-started.mdx';
import { getGuide, guides, type Guide } from '../../../content/help/index';
import Reports from '../../../content/help/reports.mdx';
import SearchWords from '../../../content/help/search-words.mdx';
import Sources from '../../../content/help/sources.mdx';
import { pageMetadata } from '../../../lib/seo';

type Props = { params: Promise<{ slug: string }> };

const content: Record<Guide['slug'], ComponentType> = {
  'getting-started': GettingStarted,
  'search-words': SearchWords,
  sources: Sources,
  reports: Reports,
  billing: Billing,
};

export const dynamicParams = false;
export const generateStaticParams = () => guides.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: Props) {
  const g = getGuide((await params).slug);
  return g ? pageMetadata({ title: `${g.title} guide`, description: g.summary, path: `/help/${g.slug}` }) : {};
}

export default async function GuidePage({ params }: Props) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  const Body = content[guide.slug];
  const index = guides.indexOf(guide);
  const next = guides[(index + 1) % guides.length]!;

  return (
    <div className="page-container grid12 gap-y-10 py-12 lg:py-20">
      <aside className="lg:col-span-3">
        <div className="space-y-8 lg:sticky lg:top-28">
          <nav aria-label="Help guides">
            <Link href="/help" className="inline-flex min-h-11 items-center font-semibold text-accent-text underline-offset-4 hover:underline">Help centre</Link>
            <ul className="border-l">
              {guides.map((g) => (
                <li key={g.slug}>
                  <Link href={`/help/${g.slug}`} aria-current={g.slug === guide.slug ? 'page' : undefined} className="-ml-px flex min-h-11 items-center border-l-2 border-transparent pl-4 text-fg-soft hover:text-fg aria-[current=page]:border-signal aria-[current=page]:font-semibold aria-[current=page]:text-fg">
                    {g.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="On this page" className="max-lg:hidden">
            <p className="eyebrow mb-2">On this page</p>
            <ul>
              {guide.headings.map((h) => (
                <li key={h.id}>
                  <a href={`#${h.id}`} className="flex min-h-11 items-center text-label text-fg-soft hover:text-fg hover:underline">{h.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </aside>
      <article className="min-w-0 lg:col-span-9">
        <header className="mb-10 space-y-4">
          <Eyebrow>Help guide</Eyebrow>
          <h1 className="text-display font-bold tracking-tight">{guide.title}</h1>
          <p className="max-w-2xl text-lead text-fg-soft">{guide.summary}</p>
        </header>
        <div className="depth-card rounded-xl p-5 sm:p-10">
          <div className="prose-record">
            <Body />
          </div>
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-4">
          <Link href={`/help/${next.slug}`} className="inline-flex min-h-11 items-center font-medium text-accent-text underline-offset-4 hover:underline">Next: {next.title}</Link>
          <Link href="/contact" className="inline-flex min-h-11 items-center text-fg-soft underline underline-offset-4">Contact support</Link>
        </div>
      </article>
    </div>
  );
}
