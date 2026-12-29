import type { FeatureSlug, Step } from './features';

export const solutionSlugs = ['businesses', 'agencies', 'public-institutions', 'ngos'] as const;
export type SolutionSlug = (typeof solutionSlugs)[number];

export interface WorkflowStep extends Step {
  action: string;
  outcome: string;
}

export interface Solution {
  slug: SolutionSlug;
  name: string;
  short: string;
  headline: string;
  lead: string;
  challenges: Step[];
  scenario: string;
  workflow: WorkflowStep[];
  features: FeatureSlug[];
}

export const solutions: Solution[] = [
  {
    slug: 'businesses',
    name: 'Businesses',
    short: 'Follow what customers and the press say about your brand.',
    headline: 'Hear the market while you can still respond.',
    lead: 'Keep your brand, products and branches in one record, and see where customers are pleased or frustrated.',
    challenges: [
      { title: 'Scattered feedback', body: 'Comments about service sit across news sites, video and social posts.' },
      { title: 'Late surprises', body: 'A complaint that grows over a weekend is often the first thing a manager hears on Monday.' },
      { title: 'Guesswork on rivals', body: 'It is hard to tell whether a competitor is truly louder or just louder in one place.' },
    ],
    scenario: 'A food distributor launches in a new city.',
    workflow: [
      { title: 'Set up the launch', body: 'Track the brand and the new product name. Exclude an unrelated business with a similar name.', action: 'Track “Sahel Harvest”, Exclude “harvest fair”', outcome: 'Cleaner results from the first collection' },
      { title: 'Watch for trouble', body: 'Create a negative-spike alert and a watched-word alert for refunds.', action: 'Alerts: negative spike, watched word “refund”', outcome: 'Owners and admins are emailed if complaints rise' },
      { title: 'Check social reaction', body: 'Run a smart search on Instagram and TikTok after the launch event.', action: 'Search for mentions on Instagram and TikTok', outcome: 'New posts saved as Found by search' },
      { title: 'Compare with a rival', body: 'Add the main competitor in that city and compare share of voice.', action: 'Compare over the last 30 days', outcome: 'Share of voice and net sentiment side by side' },
      { title: 'Report to leadership', body: 'Generate the monthly PDF report for the management meeting.', action: 'Create the monthly PDF report', outcome: 'A shared record of the launch month' },
    ],
    features: ['monitoring', 'alerts', 'competitors', 'reports'],
  },
  {
    slug: 'agencies',
    name: 'Agencies',
    short: 'Run a separate workspace for each client and send clear reports.',
    headline: 'One workspace per client. Every report on file.',
    lead: 'Keep each client’s coverage, team and billing separate, and move between them from a single account.',
    challenges: [
      { title: 'Manual clipping', body: 'Account teams spend hours copying links into documents.' },
      { title: 'Mixed-up clients', body: 'Shared spreadsheets make it easy to blend one client’s coverage with another’s.' },
      { title: 'Proving the work', body: 'Clients want to see what happened during the month their campaign ran.' },
    ],
    scenario: 'A PR agency onboards a new client campaign.',
    workflow: [
      { title: 'Open a client workspace', body: 'Create a workspace with the client’s brand name, website and industry.', action: 'New workspace for the client', outcome: 'Coverage, settings and billing kept apart' },
      { title: 'Invite the right people', body: 'Add the account lead as an analyst and the client’s marketing head as a viewer.', action: 'Invite an analyst and a viewer', outcome: 'The client can read without changing settings' },
      { title: 'Clean up the results', body: 'Correct any misread sentiment and tag posts linked to the campaign.', action: 'Correct sentiment and add a campaign tag', outcome: 'Reviewed mentions with corrections marked' },
      { title: 'Brief the client', body: 'Generate a 7-day briefing ahead of the weekly call.', action: 'Generate a 7-day briefing on demand', outcome: 'A quick written summary to talk through' },
      { title: 'Deliver month end', body: 'Switch on automatic monthly reports and export mentions matching a campaign search term to XLSX.', action: 'Monthly PDF plus an XLSX export', outcome: 'A summary and the underlying rows' },
    ],
    features: ['monitoring', 'ai-analysis', 'briefings', 'reports'],
  },
  {
    slug: 'public-institutions',
    name: 'Public institutions',
    short: 'Track coverage of programmes, policies and public services.',
    headline: 'Understand how public work is being received.',
    lead: 'Follow reporting on your institution and its programmes across news and social, in the languages people use.',
    challenges: [
      { title: 'Many programmes', body: 'Each department has initiatives whose coverage is followed separately, if at all.' },
      { title: 'Language gaps', body: 'Discussion in Hausa, Yoruba, Igbo and Pidgin is easy to miss in English-only roundups.' },
      { title: 'Accountability inside the team', body: 'Supervisors need to know who changed what in a shared workspace.' },
    ],
    scenario: 'An agency launches a new public service programme.',
    workflow: [
      { title: 'Define the programme', body: 'Track the programme’s formal name and the shorter name people use.', action: 'Track the official and everyday names', outcome: 'Both forms of the name are collected' },
      { title: 'Add trusted feeds', body: 'Add RSS feeds from outlets that regularly cover your sector.', action: 'Add sector RSS feeds', outcome: 'Sector coverage enters the record' },
      { title: 'Read the tone', body: 'Use insights to see sentiment, topics and languages across coverage.', action: 'Open insights and filter negative mentions', outcome: 'The concerns drawing attention are visible' },
      { title: 'Escalate carefully', body: 'Set a watched-word alert for a sensitive issue and verify each mention at the source.', action: 'Watched-word alert and manual review', outcome: 'Responses rest on the original coverage' },
      { title: 'Keep an internal trail', body: 'Give staff roles that fit their duties and review the audit log.', action: 'Assign roles and check the audit log', outcome: 'Workspace changes are traceable' },
    ],
    features: ['monitoring', 'ai-analysis', 'alerts', 'reports'],
  },
  {
    slug: 'ngos',
    name: 'NGOs',
    short: 'Follow the issues you work on and show your reach.',
    headline: 'Keep a record of the issues you champion.',
    lead: 'Track coverage of your organisation, campaigns and causes, and bring evidence to partners and funders.',
    challenges: [
      { title: 'Small teams', body: 'Communications is often one or two people covering the whole country.' },
      { title: 'Local voices', body: 'Community discussion happens on Facebook pages and in local languages.' },
      { title: 'Funder reporting', body: 'Partners ask for a clear account of media attention around a project.' },
    ],
    scenario: 'A nonprofit runs a health awareness campaign.',
    workflow: [
      { title: 'Name the campaign', body: 'Track the campaign hashtag and your organisation’s name.', action: 'Track the campaign hashtag', outcome: 'Instagram hashtag posts and news are collected' },
      { title: 'Include community pages', body: 'Add public Facebook pages that discuss the communities you serve.', action: 'Add community Facebook pages', outcome: 'Local discussion supplements keyword collection' },
      { title: 'Save what matters', body: 'Bookmark strong stories and tag them by region.', action: 'Bookmark and tag by region', outcome: 'A shortlist for the programme team' },
      { title: 'Prepare for partners', body: 'Generate a 30-day briefing before a partner update.', action: 'Generate a 30-day briefing', outcome: 'A starting summary of the month' },
      { title: 'Share the evidence', body: 'Export campaign mentions to CSV alongside the monthly PDF report.', action: 'CSV export and monthly PDF', outcome: 'Material ready for a funder report' },
    ],
    features: ['monitoring', 'smart-search', 'briefings', 'reports'],
  },
];

export const solutionNav = solutions.map(({ slug, name, short }) => ({ slug, name, short }));
export const getSolution = (slug: string) => solutions.find((s) => s.slug === slug);
