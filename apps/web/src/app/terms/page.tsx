import Link from 'next/link';
import { LegalPage, Placeholder, WhoWeAre } from '../../components/legal';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Terms of service',
  description: 'Draft terms of service for MyDigitalToma.',
  path: '/terms',
});

export default function Terms() {
  return (
    <LegalPage
      current="/terms"
      title="Terms of service"
      intro="The draft terms for using MyDigitalToma."
      sections={[
        { title: 'About these terms', body: <><WhoWeAre /><p>These terms would govern use of the MyDigitalToma website and workspace.</p></> },
        { title: 'Accounts', body: <p>You must give accurate details, verify your email and keep your sign-in details secure. Workspace owners and admins are responsible for the people they invite and the roles they assign.</p> },
        { title: 'The service', body: <p>MyDigitalToma collects mentions of your search words from supported sources, analyses them and lets you review and report on them. Available sources, allowances, collection frequency and history depend on your <Link href="/pricing">plan</Link>.</p> },
        { title: 'Coverage and AI analysis', body: <p>Coverage is not complete. Mentions depend on what third-party sources make available. AI analysis and briefings can be wrong and should be checked before you rely on them. Links in mentions lead to third-party content that we do not control.</p> },
        { title: 'Acceptable use', body: <p>You agree to use the service and any mentions lawfully, including in line with the Nigeria Data Protection Act 2023. You must not use the service to harass individuals, infringe others’ rights or interfere with its operation. Detailed acceptable-use rules: <Placeholder>Acceptable use policy</Placeholder>.</p> },
        {
          title: 'Fees and payment',
          body: (
            <ul>
              <li>Plans are billed monthly in naira through Paystack.</li>
              <li>Changing plans starts a new full-price monthly payment without proration.</li>
              <li>Add-ons may be one-time or monthly.</li>
              <li>Cancelling a paid plan ends renewal at the close of the current period.</li>
              <li>When a subscription expires or is cancelled, monitoring pauses and existing records remain readable.</li>
              <li>Refunds and price changes: <Placeholder>Refund and price change terms</Placeholder>.</li>
            </ul>
          ),
        },
        { title: 'Your data', body: <p>How personal data is handled is described in the <Link href="/privacy">privacy notice</Link>. Where we process personal data on your behalf, the processing terms are: <Placeholder>Data processing terms</Placeholder>.</p> },
        { title: 'Suspension and termination', body: <p>We may suspend accounts that breach these terms. You may delete your account at any time, which permanently deletes every workspace you own. <Placeholder>Suspension and termination details</Placeholder>.</p> },
        { title: 'Liability and governing law', body: <p>Warranties and limitation of liability: <Placeholder>Liability terms</Placeholder>. Governing law and disputes: <Placeholder>Nigerian governing law clause to be confirmed</Placeholder>.</p> },
      ]}
    />
  );
}
