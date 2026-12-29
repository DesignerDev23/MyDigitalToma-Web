'use client';

import type { Plan } from '@mdt/api/plans';
import { useCallback, useEffect, useState } from 'react';
import { site } from '../lib/config';
import { sortPlans } from '../lib/plans';

let inflight: Promise<Plan[]> | null = null;
let cached: Plan[] | null = null;

function load(force = false): Promise<Plan[]> {
  if (cached && !force) return Promise.resolve(cached);
  if (!inflight) {
    inflight = import('@mdt/api/plans')
      .then(({ fetchPublicPlans }) => fetchPublicPlans(site.apiUrl, 12_000))
      .then((plans) => {
        if (!plans.length) throw new Error('No plans');
        cached = sortPlans(plans);
        return cached;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function usePlans(initial: Plan[] | null) {
  const [plans, setPlans] = useState<Plan[] | null>(cached ?? initial);
  const [loading, setLoading] = useState(!(cached ?? initial));
  const [failed, setFailed] = useState(false);

  const refresh = useCallback((force: boolean) => {
    setLoading(true);
    setFailed(false);
    let live = true;
    load(force)
      .then((next) => live && setPlans(next))
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => refresh(false), [refresh]);

  return { plans, loading: loading && !plans, failed: failed && !plans, retry: () => void refresh(true) };
}
