import { TiltCard } from '@mdt/ui/motion';
import Link from 'next/link';
import { getFeature, type FeatureSlug } from '../content/features';
import { SiteIcon, Tile } from './icons';

export function FeatureLinks({ slugs }: { slugs: FeatureSlug[] }) {
  return (
    <ul className={`grid gap-4 md:grid-cols-2 ${slugs.length > 3 ? '' : 'lg:grid-cols-3'}`}>
      {slugs.map((slug) => {
        const f = getFeature(slug)!;
        return (
          <li key={slug}>
            <TiltCard max={3} className="depth-card flex h-full items-start gap-4 rounded-lg p-5">
              <Tile name={slug} />
              <div className="min-w-0 flex-1">
                <h3 className="text-card-title">
                  <Link href={`/features/${slug}`} className="after:absolute after:inset-0 after:rounded-lg hover:underline underline-offset-4">
                    {f.name}
                  </Link>
                </h3>
                <p className="mt-1 text-fg-soft">{f.short}</p>
              </div>
              <SiteIcon name="arrow" size={18} className="text-accent-text" />
            </TiltCard>
          </li>
        );
      })}
    </ul>
  );
}
