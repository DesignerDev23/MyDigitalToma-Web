import type { AppNotification, Subscription } from '@mdt/api';
import { describe, expect, it } from 'vitest';
import { safeNext } from '../features/auth/auth-layout';
import { billingNotice } from '../shell/billing-banner';
import { breadcrumbsFor } from '../shell/navigation';
import { notificationTarget } from '../shell/notifications';
import { allPermissions, hasPermission } from './permissions';

describe('permissions', () => {
  it('gives owners and admins everything', () => {
    expect(allPermissions.every((p) => hasPermission('owner', p) && hasPermission('admin', p))).toBe(true);
  });
  it('lets analysts work but not manage', () => {
    expect(hasPermission('analyst', 'mentions.write')).toBe(true);
    expect(hasPermission('analyst', 'reports.write')).toBe(true);
    for (const p of ['org.update', 'billing.manage', 'sources.update', 'audit.read', 'members.invite'] as const) expect(hasPermission('analyst', p)).toBe(false);
  });
  it('keeps viewers read-only', () => {
    expect(hasPermission('viewer', 'mentions.read')).toBe(true);
    expect(hasPermission('viewer', 'invitations.read')).toBe(false);
    expect(allPermissions.filter((p) => hasPermission('viewer', p)).every((p) => p.endsWith('.read'))).toBe(true);
    expect(hasPermission(undefined, 'org.read')).toBe(false);
  });
});

describe('navigation safety', () => {
  const note = (type: string, metadata: Record<string, unknown>) => ({ id: 'x', type, title: 't', body: null, metadata, read_at: null, created_at: '' }) as AppNotification;
  const id = '11111111-1111-4111-8111-111111111111';

  it('routes notifications and keeps only known internal paths', () => {
    expect(notificationTarget(note('alert', { mentionId: id }))).toBe(`/mentions/${id}`);
    expect(notificationTarget(note('report.ready', { reportId: id }))).toBe(`/reports/${id}`);
    expect(notificationTarget(note('billing.payment_failed', { url: 'https://old.example/billing?action=update-payment' }))).toBe('/billing?action=update-payment');
    expect(notificationTarget(note('billing.payment_failed', { url: null }))).toBe('/billing');
    expect(notificationTarget(note('billing.expired', { url: 'javascript:alert(1)' }))).toBe('/billing');
    expect(notificationTarget(note('platform.announcement', {}))).toBeNull();
    expect(notificationTarget(note('something.new', { url: 'https://evil.example/phish' }))).toBeNull();
  });

  it('only returns to internal paths after sign in', () => {
    expect(safeNext('/billing?x=1')).toBe('/billing?x=1');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
  });

  it('builds breadcrumbs and billing notices', () => {
    expect(breadcrumbsFor(`/billing/invoices/${id}`).map((c) => c.label)).toEqual(['Billing', 'Invoices', 'Invoice']);
    expect(breadcrumbsFor(`/mentions/${id}`).map((c) => c.label)).toEqual(['Monitor', 'Mentions', 'Mention']);
    const sub = { status: 'past_due', cancel_at_period_end: false } as Subscription;
    expect(billingNotice(sub)?.to).toBe('/billing?action=update-payment');
    expect(billingNotice({ ...sub, status: 'active' })).toBeNull();
  });
});
