import { Reveal } from '@mdt/ui/motion';
import { LegalDetail } from '../../components/footer';
import { ClosingCta, Eyebrow, PageHero } from '../../components/layout';
import { site } from '../../lib/config';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'About',
  description: 'Why MyDigitalToma exists, the principles behind it and the team building it.',
  path: '/about',
});

const principles = [
  ['Start from here', 'Pricing in naira, Paystack checkout and analysis that recognises Hausa, Nigerian Pidgin, Yoruba and Igbo alongside English.'],
  ['Keep the source attached', 'Every mention links back to where it came from, so anyone on the team can check the original.'],
  ['Be plain about limits', 'Coverage is not complete and AI analysis can be wrong. We say so and give you the controls to correct results.'],
  ['Respect the people in the workspace', 'Clear roles, protected sign-in, and the ability to download your data or delete your account.'],
];

const team = [
  { name: 'Ramadan Yusuf', initials: 'RY', role: 'Founder' },
  { name: 'Musa Abdulkadir', initials: 'MA', role: 'Co-founder and CTO' },
];

export default function About() {
  return (
    <>
      <PageHero eyebrow="About" title="A record of what is said." lead="MyDigitalToma helps organisations in Nigeria follow public coverage of their work and keep it in one place." crumbs={[['/', 'Home']]} />
      <section aria-labelledby="purpose" className="page-container section grid12 gap-y-8">
        <div className="lg:col-span-4">
          <Eyebrow>Purpose</Eyebrow>
          <h2 id="purpose" className="sr-only">Purpose</h2>
        </div>
        <p className="font-display text-section font-semibold tracking-tight text-fg lg:col-span-8 lg:text-title">
          Public conversation happens across many outlets and in several languages. We built MyDigitalToma so that following it, understanding it and reporting on it can happen in a single workspace.
        </p>
      </section>
      <section aria-labelledby="principles" className="section border-y border-border-warm bg-subtle">
        <div className="page-container">
          <h2 id="principles" className="mb-12 text-title tracking-tight">Principles</h2>
          <ol className="grid gap-x-12 gap-y-10 md:grid-cols-2">
            {principles.map(([t, b], i) => (
              <li key={t} className="grid grid-cols-[3rem_1fr] gap-4 border-t pt-6">
                <span className="font-display text-section font-semibold text-accent-text">0{i + 1}</span>
                <div>
                  <h3 className="text-card-title">{t}</h3>
                  <p className="mt-2 text-fg-soft">{b}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section aria-labelledby="team" className="page-container section grid12 gap-y-10">
        <div className="space-y-4 lg:col-span-4">
          <Eyebrow>Team</Eyebrow>
          <h2 id="team" className="text-title tracking-tight">The founders</h2>
        </div>
        <ul className="grid gap-5 sm:grid-cols-2 lg:col-span-8">
          {team.map((p, i) => (
            <li key={p.name}>
              <Reveal delay={i * 0.1} className="depth-card flex h-full flex-col gap-8 rounded-xl p-8">
                <span aria-hidden="true" data-theme="dark" data-surface="ink" className="brand-gradient relative grid size-24 place-items-center rounded-xl font-display text-title font-semibold text-fg">
                  {p.initials}
                  <span className="absolute -top-1 -right-1 size-4 rounded-full bg-signal ring-4 ring-card" />
                </span>
                <div>
                  <h3 className="text-section">{p.name}</h3>
                  <p className="mt-1 text-fg-soft">{p.role}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="company" className="page-container pb-20">
        <h2 id="company" className="eyebrow mb-4 font-sans">Company details</h2>
        <dl className="grid gap-4 border-t border-border-warm pt-4 sm:grid-cols-3">
          <div><dt className="text-label text-fg-muted">Legal name</dt><dd className="mt-1 text-fg"><LegalDetail detail={site.legal.name} /></dd></div>
          <div><dt className="text-label text-fg-muted">Address</dt><dd className="mt-1 text-fg"><LegalDetail detail={site.legal.address} /></dd></div>
          <div><dt className="text-label text-fg-muted">Registration number</dt><dd className="mt-1 text-fg"><LegalDetail detail={site.legal.registration} /></dd></div>
        </dl>
      </section>
      <ClosingCta src="about" />
    </>
  );
}
