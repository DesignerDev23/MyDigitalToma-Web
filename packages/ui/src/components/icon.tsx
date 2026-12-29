import {
  AtSign,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  ChartNoAxesColumn,
  Check,
  CircleAlert,
  Clock,
  CreditCard,
  Download,
  FileText,
  Filter,
  Frown,
  Globe,
  Hash,
  LayoutGrid,
  Lightbulb,
  Link2,
  LoaderCircle,
  Lock,
  Meh,
  MessageSquareText,
  Music2,
  Newspaper,
  Plus,
  Rss,
  Search,
  Settings2,
  Share2,
  Shuffle,
  Smile,
  SquarePlay,
  Users,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export const icons = {
  overview: LayoutGrid,
  mentions: MessageSquareText,
  insights: Lightbulb,
  reports: FileText,
  settings: Settings2,
  billing: CreditCard,
  search: Search,
  alert: Bell,
  positive: Smile,
  negative: Frown,
  fair: Meh,
  pending: Clock,
  mixed: Shuffle,
  chart: ChartNoAxesColumn,
  news: Newspaper,
  video: SquarePlay,
  social: Share2,
  web: Globe,
  download: Download,
  filter: Filter,
  calendar: Calendar,
  team: Users,
  bookmark: Bookmark,
  link: Link2,
  add: Plus,
  check: Check,
  lock: Lock,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

const sourceMeta: Record<string, { label: string; icon: LucideIcon }> = {
  newsapi: { label: 'Online news', icon: Newspaper },
  google_news: { label: 'Google News', icon: Search },
  rss: { label: 'RSS feeds', icon: Rss },
  youtube: { label: 'YouTube', icon: SquarePlay },
  x: { label: 'X', icon: AtSign },
  instagram: { label: 'Instagram', icon: Camera },
  facebook: { label: 'Facebook', icon: Users },
  tiktok: { label: 'TikTok', icon: Music2 },
  smart_search: { label: 'Found by search', icon: Search },
};

export function sourceInfo(code: string): { label: string; icon: LucideIcon } {
  return (
    sourceMeta[code] ?? {
      label: code.charAt(0).toUpperCase() + code.slice(1).replaceAll('_', ' '),
      icon: Hash,
    }
  );
}

export function Icon({ icon, className, size = 20, ...props }: LucideProps & { icon: LucideIcon }) {
  const Glyph = icon;
  return <Glyph aria-hidden={props['aria-label'] ? undefined : true} size={size} strokeWidth={1.75} className={cn('shrink-0', className)} {...props} />;
}

const tiles = {
  sm: 'size-8',
  md: 'size-10',
  lg: 'size-12',
} as const;

export function IconTile({
  icon,
  active,
  size = 'md',
  tone,
  className,
}: {
  icon: LucideIcon;
  active?: boolean;
  size?: keyof typeof tiles;
  tone?: 'positive' | 'negative' | 'warning' | 'neutral';
  className?: string;
}) {
  const tones = {
    positive: 'bg-positive-surface text-positive',
    negative: 'bg-negative-surface text-negative',
    warning: 'bg-warning-surface text-warning',
    neutral: 'bg-subtle text-fg',
  };
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-md border transition-colors',
        tiles[size],
        active ? 'border-transparent bg-tint text-accent-text' : tone ? cn('border-transparent', tones[tone]) : 'bg-subtle text-fg',
        className,
      )}
    >
      <Icon icon={icon} size={size === 'sm' ? 16 : size === 'lg' ? 22 : 20} />
    </span>
  );
}

export function Spinner({ className, size = 18, label }: { className?: string; size?: number; label?: string }) {
  return (
    <span role={label ? 'status' : undefined} className={cn('inline-flex', className)}>
      <LoaderCircle aria-hidden="true" size={size} strokeWidth={1.75} className="spinner" />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

export function ErrorText({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-label text-negative">
      <Icon icon={CircleAlert} size={16} className="mt-px" />
      <span>{children}</span>
    </p>
  );
}
