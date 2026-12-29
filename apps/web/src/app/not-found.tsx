import { InkPanel } from '@mdt/ui';
import Link from 'next/link';
import { buttonClass } from '../components/button-class';
import { Eyebrow } from '../components/layout';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <InkPanel pattern="ripples" fade="left" className="-mt-20 flex min-h-[80dvh] items-center pt-32 pb-20" contentClassName="page-container">
      <div className="max-w-xl space-y-6">
        <Eyebrow live>404 · Nothing on record</Eyebrow>
        <h1 className="text-display font-bold tracking-tight">This page is not on file.</h1>
        <p className="text-lead text-fg-soft">The address may be mistyped, or the page has moved.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className={buttonClass('primary', true)}>Back to home</Link>
          <Link href="/help" className={buttonClass('secondary', true)}>Help centre</Link>
        </div>
      </div>
    </InkPanel>
  );
}
