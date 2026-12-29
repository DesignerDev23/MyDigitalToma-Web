import type { LimitKey } from '../lib/plans';

export const featureSlugs = ['monitoring', 'ai-analysis', 'alerts', 'competitors', 'smart-search', 'briefings', 'reports'] as const;
export type FeatureSlug = (typeof featureSlugs)[number];

export interface Step {
  title: string;
  body: string;
}

export interface Feature {
  slug: FeatureSlug;
  name: string;
  short: string;
  headline: string;
  lead: string;
  sampleIntro: string;
  steps: Step[];
  capabilities: Step[];
  notes: string[];
  limits: LimitKey[];
  limitIntro: string;
  related: FeatureSlug[];
  guide: string;
}

export const features: Feature[] = [
  {
    slug: 'monitoring',
    name: 'Monitoring',
    short: 'Track the words that matter and filter out the noise.',
    headline: 'Choose what to follow. Keep the record.',
    lead: 'Add the names, products and phrases you care about. MyDigitalToma searches for mentions across your chosen sources and files each one in your workspace.',
    sampleIntro: 'Move words between Track and Exclude to see which sample mentions would be kept.',
    steps: [
      { title: 'Add search words', body: 'Put brand names, products and people in Track. Put phrases that create false matches in Exclude.' },
      { title: 'Turn on sources', body: 'Enable the sources your plan includes, add RSS feeds and list Facebook pages to watch.' },
      { title: 'Collection runs on its own', body: 'The workspace searches automatically at the frequency your plan sets. You can also start a collection yourself.' },
      { title: 'Review the record', body: 'Filter mentions by date, source, sentiment, topic or tag, and bookmark the ones worth keeping close.' },
    ],
    capabilities: [
      { title: 'Track and Exclude', body: 'Only Track words count towards your search-word limit. Exact-phrase matching is on by default.' },
      { title: 'Feeds you trust', body: 'Built-in RSS feeds come ready to use, and you can add your own public feeds.' },
      { title: 'Facebook and Instagram', body: 'Facebook pages you add supplement keyword-based Facebook collection. Instagram coverage uses hashtags built from your tracked words.' },
      { title: 'Collection history', body: 'See each run, how many mentions it saved and any warnings from a source.' },
    ],
    notes: [
      'Results are cached for 30 minutes, so repeating a manual collection straight away will not find more.',
      'No service finds everything said online. Coverage depends on what each source makes available.',
    ],
    limits: ['search_words', 'monthly_mentions', 'check_frequency_minutes', 'allowed_sources', 'history_retention_days'],
    limitIntro: 'Your plan sets how many words you can track, how many mentions are saved, how often collection runs and which sources are available.',
    related: ['ai-analysis', 'alerts', 'smart-search'],
    guide: 'search-words',
  },
  {
    slug: 'ai-analysis',
    name: 'AI analysis',
    short: 'Sentiment, topic, language and a summary for each mention.',
    headline: 'Understand a mention before you open it.',
    lead: 'Each saved mention is analysed automatically, so your team can scan a busy week and go straight to what needs attention.',
    sampleIntro: 'Pick a sample mention and correct its sentiment or relevance the way an analyst would.',
    steps: [
      { title: 'A mention is saved', body: 'New mentions wait briefly as pending while analysis picks them up.' },
      { title: 'AI reads the text', body: 'Analysis assigns sentiment, a topic, the language, relevance, a short summary and the entities named.' },
      { title: 'Your team checks', body: 'If a result looks wrong, correct the sentiment, topic, language, relevance or summary.' },
      { title: 'Corrections stay marked', body: 'Corrected fields are labelled as manually corrected, and each mention keeps its correction history.' },
    ],
    capabilities: [
      { title: 'Four sentiments', body: 'Positive, negative, neutral and mixed stay distinct in filters and corrections.' },
      { title: 'Local languages', body: 'English, Hausa, Nigerian Pidgin, Yoruba and Igbo are recognised, with Other for the rest.' },
      { title: 'Relevance', body: 'Mentions judged irrelevant are muted so they do not crowd out the useful ones.' },
      { title: 'Entities and summary', body: 'See the people, places and organisations named, plus a one-line summary.' },
    ],
    notes: ['AI analysis can be wrong, especially with sarcasm, mixed languages or missing context. Check important mentions against the original.'],
    limits: ['monthly_mentions', 'search_words', 'history_retention_days'],
    limitIntro: 'Analysis runs on the mentions your workspace collects. Your plan sets how many mentions are saved and how long history is kept.',
    related: ['monitoring', 'alerts', 'briefings'],
    guide: 'getting-started',
  },
  {
    slug: 'alerts',
    name: 'Alerts',
    short: 'Hear about a watched word or a spike in negative coverage.',
    headline: 'Know when a story turns.',
    lead: 'Set up alerts for the phrases you watch most closely and for sudden rises in negative coverage. Alerts arrive in the app and by email.',
    sampleIntro: 'Switch between the two alert types and adjust the rule to see when it would fire.',
    steps: [
      { title: 'Pick an alert type', body: 'Choose a watched word or a negative spike.' },
      { title: 'Set the rule', body: 'Enter the phrase to watch, or the number of negative mentions that counts as a spike.' },
      { title: 'Choose delivery', body: 'Turn in-app notifications and email on or off for each alert.' },
      { title: 'Follow up', body: 'Review alert history and open the mention that triggered a watched-word alert.' },
    ],
    capabilities: [
      { title: 'Watched word', body: 'Fires once for each mention from the last two days that contains your phrase.' },
      { title: 'Negative spike', body: 'Fires at most once a day when negative mentions in the last 24 hours reach your threshold and exceed the previous 24 hours.' },
      { title: 'In-app notifications', body: 'Fired alerts appear in the workspace notification bell.' },
      { title: 'Email to owners and admins', body: 'Email alerts go to the workspace owners and admins.' },
    ],
    notes: ['Alerts are checked about every minute against mentions already collected, so timing also depends on your plan’s collection frequency.'],
    limits: ['check_frequency_minutes', 'monthly_mentions', 'seats'],
    limitIntro: 'Alerts work from collected mentions. Collection frequency shapes how soon new coverage is available to check.',
    related: ['ai-analysis', 'monitoring', 'briefings'],
    guide: 'getting-started',
  },
  {
    slug: 'competitors',
    name: 'Competitors',
    short: 'Compare share of voice and net sentiment.',
    headline: 'See your place in the conversation.',
    lead: 'Add the brands you measure yourself against and compare how often each of you is mentioned and in what tone.',
    sampleIntro: 'Change the comparison window and see how each brand’s share of voice and net sentiment move.',
    steps: [
      { title: 'Add a competitor', body: 'Give it a name and up to eight phrases people use for it.' },
      { title: 'Collect their mentions', body: 'Start a collection for that competitor. It runs in the background.' },
      { title: 'Compare', body: 'Look at share of voice, change on the previous period, net sentiment, sources and top topics.' },
      { title: 'Read the coverage', body: 'Open a competitor’s mentions and filter them by sentiment or source.' },
    ],
    capabilities: [
      { title: 'Share of voice', body: 'Each brand’s percentage of all mentions in the comparison.' },
      { title: 'Net sentiment', body: 'A score from −100 to 100 that balances positive and negative coverage.' },
      { title: 'Flexible window', body: 'Compare over 1 to 365 days, across all sources or just one.' },
      { title: 'Trend lines', body: 'Daily mention counts for you and each competitor on one chart.' },
    ],
    notes: [
      'Competitor mentions use your workspace’s monthly mention allowance.',
      'Competitor collection starts when you request it and has a 30-minute cooldown per competitor.',
    ],
    limits: ['competitors', 'monthly_mentions', 'allowed_sources'],
    limitIntro: 'The number of competitors you can follow depends on your plan. Their mentions count towards the same monthly allowance as yours.',
    related: ['monitoring', 'ai-analysis', 'reports'],
    guide: 'billing',
  },
  {
    slug: 'smart-search',
    name: 'Smart search',
    short: 'Search Facebook, Instagram and TikTok on demand.',
    headline: 'Look further on social.',
    lead: 'Run a smart search when you want to look for public posts on Facebook, Instagram or TikTok. What it finds is saved with the rest of your mentions.',
    sampleIntro: 'Choose where to search and run a sample search.',
    steps: [
      { title: 'Enter a search', body: 'Type a query, or leave it empty to use up to five of your tracked words.' },
      { title: 'Choose sites', body: 'Search Facebook, Instagram, TikTok or any mix of the three.' },
      { title: 'Search for mentions', body: 'The search runs while you wait. It can take a minute or more.' },
      { title: 'Find the results', body: 'Results appear in Mentions labelled Found by search and can be filtered by how they were found.' },
    ],
    capabilities: [
      { title: 'TikTok through search', body: 'Smart search is how TikTok mentions reach your workspace.' },
      { title: 'Same record', body: 'Results sit beside your other mentions and go through the same analysis.' },
      { title: 'Search history', body: 'Past searches show the query, the sites and how many mentions were saved.' },
      { title: 'Credit based', body: 'Each smart search uses one credit from your monthly allowance.' },
    ],
    notes: ['Smart search only reaches publicly available posts and will not return everything posted on a platform.'],
    limits: ['smart_searches_per_month', 'monthly_mentions'],
    limitIntro: 'Each plan includes a monthly number of smart searches.',
    related: ['monitoring', 'ai-analysis', 'alerts'],
    guide: 'sources',
  },
  {
    slug: 'briefings',
    name: 'Briefings',
    short: 'An on-demand summary of the last 1 to 30 days.',
    headline: 'A briefing when you ask for one.',
    lead: 'Choose a period and generate a written briefing from recent coverage before a meeting or at the end of a campaign.',
    sampleIntro: 'Pick a period and generate a sample briefing.',
    steps: [
      { title: 'Choose a period', body: 'Any length from 1 to 30 days. The default is 7.' },
      { title: 'Generate on demand', body: 'Briefings are created when someone on your team requests one.' },
      { title: 'AI writes the summary', body: 'The briefing draws on up to 40 recent mentions from that period.' },
      { title: 'Return to it later', body: 'Past briefings are kept in the workspace with their titles and periods.' },
    ],
    capabilities: [
      { title: 'Written for reading', body: 'A plain-text narrative of what was said during the period.' },
      { title: 'Your timing', body: 'Briefings have no fixed schedule; you decide when to create one.' },
      { title: 'Credit based', body: 'Each briefing uses one briefing credit.' },
      { title: 'History', body: 'The latest 50 briefings remain listed for reference.' },
    ],
    notes: ['Briefings are AI-written and can be wrong. Read them alongside the mentions they summarise.'],
    limits: ['ai_briefings_per_month', 'monthly_mentions'],
    limitIntro: 'Briefing credits are included according to your plan.',
    related: ['ai-analysis', 'reports', 'alerts'],
    guide: 'reports',
  },
  {
    slug: 'reports',
    name: 'Reports and exports',
    short: 'Monthly PDF reports and CSV or XLSX exports.',
    headline: 'Hand over a record people can read.',
    lead: 'Turn a month of coverage into a PDF report, or export mentions to a spreadsheet for your own analysis.',
    sampleIntro: 'Preview a sample export and see which rows a filter would include.',
    steps: [
      { title: 'Pick a month', body: 'Generate a monthly PDF report for the current month or an earlier one.' },
      { title: 'Automate it', body: 'Owners and admins can switch on automatic monthly reports, which are emailed to them when ready.' },
      { title: 'Export the detail', body: 'Create a CSV or XLSX file filtered by sentiment, source or a search term.' },
      { title: 'Download', body: 'Reports and exports stay listed in the workspace for later download.' },
    ],
    capabilities: [
      { title: 'PDF reports', body: 'A monthly view of your coverage, ready to share.' },
      { title: 'CSV and XLSX', body: 'Up to 5,000 mentions per export.' },
      { title: 'Useful columns', body: 'Source, title, excerpt, link, author, date, sentiment, topic, language and how the mention was found.' },
      { title: 'Export credits', body: 'Each export uses one export credit.' },
    ],
    notes: ['Exports support sentiment, source and search filters. Other mention filters, such as tags or dates, do not carry over.'],
    limits: ['exports_per_month', 'history_retention_days', 'seats'],
    limitIntro: 'Your plan sets how many exports you can create each month and how much history is kept.',
    related: ['briefings', 'competitors', 'monitoring'],
    guide: 'reports',
  },
];

export const featureNav = features.map(({ slug, name, short }) => ({ slug, name, short }));

export const getFeature = (slug: string) => features.find((f) => f.slug === slug);
