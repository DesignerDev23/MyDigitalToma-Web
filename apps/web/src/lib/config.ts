// Next.js inlines NEXT_PUBLIC_* values only when each one is referenced literally.
const clean = (value: string | undefined) => value?.trim() ?? '';
const url = (value: string | undefined, fallback: string) => (clean(value) || fallback).replace(/\/+$/, '');

function social(label: string, value: string | undefined) {
  const href = clean(value);
  if (!href) return null;
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? { label, href: parsed.href } : null;
  } catch {
    return null;
  }
}

const legalDetail = (value: string | undefined, placeholder: string) => {
  const text = clean(value);
  return { text: text || `[${placeholder}]`, missing: !text };
};

export const site = {
  name: 'MyDigitalToma',
  tagline: 'Every mention, on record.',
  description:
    'MyDigitalToma is Nigeria-first media monitoring. Search news and social media for your brand, understand each mention and share monthly reports.',
  siteUrl: url(process.env.NEXT_PUBLIC_SITE_URL, 'https://mydigitaltoma.com'),
  appUrl: url(process.env.NEXT_PUBLIC_APP_URL, 'https://app.mydigitaltoma.com'),
  apiUrl: url(process.env.NEXT_PUBLIC_API_URL, 'https://mydigitaltoma-app-qlv8u.ondigitalocean.app/api/v1'),
  supportEmail: clean(process.env.NEXT_PUBLIC_SUPPORT_EMAIL) || 'support@mydigitaltoma.com',
  legal: {
    name: legalDetail(process.env.NEXT_PUBLIC_LEGAL_NAME, 'Registered company name'),
    address: legalDetail(process.env.NEXT_PUBLIC_LEGAL_ADDRESS, 'Registered address'),
    registration: legalDetail(process.env.NEXT_PUBLIC_REGISTRATION_NUMBER, 'Registration number'),
  },
  social: [
    social('X', process.env.NEXT_PUBLIC_SOCIAL_X),
    social('LinkedIn', process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN),
    social('Facebook', process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK),
    social('Instagram', process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM),
    social('YouTube', process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE),
  ].filter((s): s is { label: string; href: string } => s !== null),
};

export const absoluteUrl = (path: string) => `${site.siteUrl}${path === '/' ? '' : path}`;

export const mailto = (subject?: string) =>
  `mailto:${site.supportEmail}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
