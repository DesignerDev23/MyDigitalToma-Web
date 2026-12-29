import { bodies, platformEndpoints, type PlatformEndpoint } from '@mdt/api/platform';
import { isValidPassword } from '@mdt/ui';
import { describe, expect, it } from 'vitest';
import { pageQuery, slicePage } from '../components/admin-table';
import { buildBody, checkBody, initialValue, reasonField, type FieldSpec } from '../components/form';
import { aiCalls } from '../features/ai/ai-page';
import { invoiceTargets } from '../features/billing/invoices-page';
import { commerceBody } from '../features/billing/settings-page';
import { generatePassword } from '../features/system/staff-page';
import { isStale } from '../features/system/system-page';
import { invitationStatus } from '../features/workspaces/workspaces-page';
import { canCall } from '../permissions/permissions';
import { day, formatUsd, isoToLagosInput, koboToNaira, lagosInputToIso, nairaToKobo, ratio } from './format';

describe('formatting', () => {
  it('converts naira to kobo', () => {
    expect(nairaToKobo(19.99)).toBe(1999);
    expect(nairaToKobo(0.1 + 0.2)).toBe(30);
    expect(koboToNaira(2_500_000)).toBe(25_000);
    expect(buildBody([{ name: 'amountKobo', label: 'Amount', kind: 'money' }], { amountKobo: '1,250.50' })).toEqual({ amountKobo: 125_050 });
  });
  it('formats costs, ratios and dates', () => {
    expect(formatUsd(2_500_000)).toContain('2.50');
    expect(ratio(null)).toBe('—');
    expect(ratio(0.8)).toContain('80');
    expect(day('2026-03-01T00:00:00.000Z')).toBe(day('2026-03-01'));
    expect(lagosInputToIso('2026-03-01T10:00')).toBe('2026-03-01T09:00:00.000Z');
    expect(isoToLagosInput('2026-03-01T09:00:00.000Z')).toBe('2026-03-01T10:00');
  });
  it('converts VAT percentages to basis points', () => {
    expect(commerceBody({ vat: '7.5', companyPhone: '' })).toEqual({ vatRateBps: 750, companyPhone: '' });
  });
});

describe('request bodies', () => {
  const fields: FieldSpec[] = [{ name: 'planCode', label: 'Plan', kind: 'select', initial: 'starter' }, { name: 'status', label: 'Status', kind: 'select', initial: 'active' }, reasonField];
  it('sends only changed fields plus the reason', () => {
    const values = { ...Object.fromEntries(fields.map((f) => [f.name, initialValue(f)])), planCode: 'growth', reason: 'Upgrade' };
    expect(buildBody(fields, values, true)).toEqual({ planCode: 'growth', reason: 'Upgrade' });
  });
  it('omits empty optional fields and keeps cleared settings', () => {
    expect(buildBody([{ name: 'title', label: 'Title', optional: true }, { name: 'taxId', label: 'Tax', keepEmpty: true }, { name: 'trialDays', label: 'Trial', kind: 'int', nullable: true }], { title: ' ', taxId: '', trialDays: '' })).toEqual({ taxId: '', trialDays: null });
  });
  it('rejects unknown keys and maps errors to fields', () => {
    expect(bodies.reason.safeParse({ reason: 'Fine', extra: 1 }).success).toBe(false);
    const money: FieldSpec = { name: 'amountKobo', label: 'Amount', kind: 'money' };
    const result = checkBody('manualInvoice', { amountKobo: 0, status: 'paid', months: 1, activate: false }, [money]);
    expect(result.ok ? '' : result.errors.amountKobo).toBe('Enter ₦0.01 or more');
  });
});

describe('permissions', () => {
  const writes = (Object.keys(platformEndpoints) as PlatformEndpoint[]).filter((k) => platformEndpoints[k].method !== 'GET');
  it('limits writes to super admins', () => {
    expect(writes.filter((k) => canCall('support', k)).sort()).toEqual(['changePassword', 'createGrant', 'revokeGrant']);
    expect(writes.filter((k) => canCall('finance', k))).toEqual(['changePassword']);
    expect(writes.every((k) => canCall('super_admin', k))).toBe(true);
  });
  it('applies role-specific reads', () => {
    expect(canCall('finance', 'runs')).toBe(false);
    expect(canCall('finance', 'invoices')).toBe(true);
    expect(canCall('support', 'invoices')).toBe(false);
    expect(canCall('support', 'user')).toBe(false);
    expect(canCall('support', 'analysis')).toBe(true);
    expect(canCall(undefined, 'me')).toBe(false);
  });
});

describe('lists and rules', () => {
  it('pages lists with and without totals', () => {
    expect(pageQuery(2, 50)).toEqual({ limit: 51, offset: 50 });
    expect(pageQuery(1, 200).limit).toBe(200);
    expect(slicePage(Array(51).fill({}), 1, 50)).toMatchObject({ hasNext: true });
    expect(slicePage(Array(51).fill({}), 1, 50).rows).toHaveLength(50);
    expect(slicePage([{ total: 120 }], 3, 50, true)).toMatchObject({ total: 120, pages: 3, hasNext: false });
  });
  it('derives statuses', () => {
    const now = Date.parse('2026-01-10T00:00:00Z');
    expect(invitationStatus({ expires_at: '2026-01-01T00:00:00Z', accepted_at: null, revoked_at: null }, now)).toBe('expired');
    expect(invitationStatus({ expires_at: '2026-02-01T00:00:00Z', accepted_at: null, revoked_at: null }, now)).toBe('pending');
    expect(invoiceTargets({ provider: 'paystack', status: 'open' })).toEqual(['void']);
    expect(invoiceTargets({ provider: 'paystack', status: 'paid' })).toEqual([]);
    expect(isStale(null, now)).toBe(true);
    expect(isStale('2026-01-09T23:50:00Z', now)).toBe(false);
  });
  it('counts AI calls and generates valid passwords', () => {
    const samples = [{ language: 'en', enabled: true }, { language: 'en', enabled: true }, { language: 'en', enabled: false }, { language: 'ha', enabled: true }];
    expect(aiCalls(samples, ['en', 'ha'], 1)).toBe(2);
    expect(aiCalls(samples, ['en'], 10)).toBe(2);
    expect(isValidPassword(generatePassword())).toBe(true);
  });
});
