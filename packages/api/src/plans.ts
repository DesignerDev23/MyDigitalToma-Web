import { z } from 'zod';

/** Public plan shape from GET /plans. Shared by the website and the app. */
export const planSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  monthly_price_kobo: z.coerce.number().int(),
  currency: z.string(),
  monthly_mentions: z.coerce.number(),
  search_words: z.coerce.number(),
  seats: z.coerce.number(),
  allowed_sources: z.array(z.string()),
  check_frequency_minutes: z.coerce.number(),
  smart_searches_per_month: z.coerce.number(),
  ai_briefings_per_month: z.coerce.number(),
  exports_per_month: z.coerce.number(),
  history_retention_days: z.coerce.number(),
  competitors: z.coerce.number(),
});

export const plansSchema = z.array(planSchema);
export type Plan = z.infer<typeof planSchema>;

/** Public plan list, fetched without cookies for the marketing website. */
export async function fetchPublicPlans(apiUrl: string, timeoutMs = 10_000): Promise<Plan[]> {
  const response = await fetch(`${apiUrl.replace(/\/+$/, '')}/plans`, {
    credentials: 'omit',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Plans request failed with ${response.status}`);
  return plansSchema.parse(await response.json());
}
