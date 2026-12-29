export interface SourceOption {
  code: string;
  label: string;
  note?: string;
}

export const sources: SourceOption[] = [
  { code: 'newsapi', label: 'Online news' },
  { code: 'google_news', label: 'Google News' },
  { code: 'rss', label: 'RSS' },
  { code: 'youtube', label: 'YouTube' },
  { code: 'x', label: 'X' },
  { code: 'instagram', label: 'Instagram' },
  { code: 'facebook', label: 'Facebook' },
  { code: 'tiktok', label: 'TikTok', note: 'Available through smart search' },
];

const labels = new Map(sources.map((s) => [s.code, s.label]));

export function sourceLabel(code: string) {
  return labels.get(code) ?? code.charAt(0).toUpperCase() + code.slice(1).replaceAll('_', ' ');
}

export const languages = {
  en: 'English',
  ha: 'Hausa',
  pcm: 'Nigerian Pidgin',
  yo: 'Yoruba',
  ig: 'Igbo',
} as const;

export type LanguageCode = keyof typeof languages;

export type SentimentValue = 'positive' | 'negative' | 'neutral' | 'mixed';
export const sentimentValues: SentimentValue[] = ['positive', 'negative', 'neutral', 'mixed'];
