import { fetchPublicPlans, type Plan } from '@mdt/api/plans';
import { site } from './config';
import { sortPlans } from './plans';

let pending: Promise<Plan[] | null> | undefined;
let fetchedAt = 0;

/** Build-time plan fetch, shared by every page built in the same process. */
export function getPrerenderedPlans(): Promise<Plan[] | null> {
  if (!pending || Date.now() - fetchedAt > 5 * 60_000) {
    fetchedAt = Date.now();
    pending = fetchPublicPlans(site.apiUrl, 10_000)
      .then((plans) => (plans.length ? sortPlans(plans) : null))
      .catch(() => null);
  }
  return pending;
}
