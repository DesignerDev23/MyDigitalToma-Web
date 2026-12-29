import {
  ArrowRight,
  AtSign,
  Bell,
  Briefcase,
  Building2,
  Camera,
  CreditCard,
  Download,
  UserX,
  FileText,
  HandHeart,
  History,
  KeyRound,
  Landmark,
  LifeBuoy,
  Mail,
  MonitorSmartphone,
  Music2,
  Newspaper,
  Radar,
  Rss,
  Scale,
  ScanSearch,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  SquarePlay,
  Users,
  type LucideIcon,
} from 'lucide-react';

// Shared (non-client) module: icons are chosen by name, never passed across the client boundary.
const map = {
  monitoring: Radar,
  'ai-analysis': Sparkles,
  alerts: Bell,
  competitors: Scale,
  'smart-search': ScanSearch,
  briefings: ScrollText,
  reports: FileText,
  businesses: Building2,
  agencies: Briefcase,
  'public-institutions': Landmark,
  ngos: HandHeart,
  newsapi: Newspaper,
  google_news: Search,
  rss: Rss,
  youtube: SquarePlay,
  x: AtSign,
  instagram: Camera,
  facebook: Users,
  tiktok: Music2,
  arrow: ArrowRight,
  key: KeyRound,
  sessions: MonitorSmartphone,
  roles: Users,
  audit: History,
  shield: ShieldCheck,
  mail: Mail,
  billing: CreditCard,
  help: LifeBuoy,
  search: Search,
  download: Download,
  remove: UserX,
} satisfies Record<string, LucideIcon>;

export type Glyph = keyof typeof map;

export const isGlyph = (name: string): name is Glyph => name in map;

export function SiteIcon({ name, size = 20, className }: { name: Glyph | string; size?: number; className?: string }) {
  const Icon = isGlyph(name) ? map[name] : Search;
  return <Icon aria-hidden="true" size={size} strokeWidth={1.75} className={className ? `shrink-0 ${className}` : 'shrink-0'} />;
}

export function Tile({ name, className = '' }: { name: Glyph | string; className?: string }) {
  return (
    <span className={`inline-grid size-10 shrink-0 place-items-center rounded-md bg-tint text-accent-text ${className}`}>
      <SiteIcon name={name} />
    </span>
  );
}
