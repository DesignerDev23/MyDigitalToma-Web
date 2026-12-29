import { beforeEach, describe, expect, it } from 'vitest';
import { captureRef, loginUrl, normaliseRef, planSignupSrc, signupUrl } from './links';

const app = 'https://app.example.com';

describe('app links', () => {
  beforeEach(() => sessionStorage.clear());

  it('builds login and signup links with attribution', () => {
    expect(loginUrl(app)).toBe(`${app}/login`);
    expect(signupUrl('home-hero', null, app)).toBe(`${app}/signup?src=home-hero`);
  });

  it('builds plan-specific pricing links', () => {
    expect(signupUrl(planSignupSrc('Growth'), null, app)).toBe(`${app}/signup?src=pricing-growth`);
    expect(planSignupSrc('enterprise', 'home-pricing')).toBe('home-pricing-enterprise');
  });

  it('adds ref only for a valid referral code', () => {
    expect(signupUrl('pricing', 'ABC123', app)).toBe(`${app}/signup?src=pricing&ref=ABC123`);
    expect(signupUrl('pricing', 'not a code', app)).toBe(`${app}/signup?src=pricing`);
    expect(normaliseRef('abc')).toBeNull();
  });

  it('remembers a referral code for the session', () => {
    expect(captureRef('')).toBeNull();
    expect(captureRef('?ref=FRIEND42')).toBe('FRIEND42');
    expect(captureRef('?utm=x')).toBe('FRIEND42');
    expect(captureRef('?ref=!!')).toBe('FRIEND42');
  });
});
