import { describe, expect, it } from 'vitest';
import { guides, headingId, searchHelp } from './index';

describe('help search', () => {
  it('finds sections by keyword', () => {
    expect(searchHelp('tiktok')[0]?.href).toBe('/help/sources#smart-search-and-tiktok');
    expect(searchHelp('zzzz')).toEqual([]);
  });

  it('keeps heading ids in sync with headings', () => {
    for (const g of guides) for (const h of g.headings) expect(headingId(h.title)).toBe(h.id);
  });
});
