'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { FeatureSlug } from '../../content/features';

const loading = () => <div className="skeleton min-h-96 rounded-xl" />;

const samples: Record<FeatureSlug, ComponentType> = {
  monitoring: dynamic(() => import('./monitoring'), { loading }),
  'ai-analysis': dynamic(() => import('./analysis'), { loading }),
  alerts: dynamic(() => import('./alerts'), { loading }),
  competitors: dynamic(() => import('./competitors'), { loading }),
  'smart-search': dynamic(() => import('./smart-search'), { loading }),
  briefings: dynamic(() => import('./briefings'), { loading }),
  reports: dynamic(() => import('./reports'), { loading }),
};

export function FeatureSample({ slug }: { slug: FeatureSlug }) {
  const Sample = samples[slug];
  return <Sample />;
}
