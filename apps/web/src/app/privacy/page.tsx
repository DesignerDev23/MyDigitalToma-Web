import Link from 'next/link';
import { LegalPage, Placeholder, WhoWeAre } from '../../components/legal';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Privacy notice',
  description: 'Draft privacy notice for MyDigitalToma, prepared with the Nigeria Data Protection Act 2023 in mind.',
  path: '/privacy',
});

export default function Privacy() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy notice"
      intro="How MyDigitalToma handles personal data across this website and the service."
      sections={[
        { title: 'Who we are', body: <><WhoWeAre /><p>Data Protection Officer: <Placeholder>DPO name and contact</Placeholder>.</p></> },
        {
          title: 'Personal data we handle',
          body: (
            <ul>
              <li><strong>Account data:</strong> your name, email address, password credentials and two-factor settings.</li>
              <li><strong>Session data:</strong> the device or browser and IP address associated with your sign-in sessions.</li>
              <li><strong>Workspace data:</strong> organisation details, team memberships, search words, competitors, alerts, corrections and the audit log.</li>
              <li><strong>Monitoring data:</strong> titles, excerpts, links and author names from publicly available news and social content found through your search words.</li>
              <li><strong>Billing data:</strong> billing name, address, tax ID and invoice records. Card payments are handled by Paystack.</li>
              <li><strong>Messages:</strong> anything you send to our support email.</li>
            </ul>
          ),
        },
        {
          title: 'Why we use it',
          body: (
            <p>
              We use personal data to provide the service, keep accounts secure, process payments, send service emails and notifications, and respond to support requests. The lawful bases under the Nigeria Data Protection Act 2023 (such as contract, legitimate interest, legal obligation and consent) are to be confirmed for each purpose: <Placeholder>Lawful basis for each purpose</Placeholder>.
            </p>
          ),
        },
        {
          title: 'Roles for monitoring data',
          body: <p>Whether we act as a data controller or as a data processor for customers when handling monitoring data must be confirmed: <Placeholder>Controller and processor roles</Placeholder>. Customers are responsible for using mentions lawfully.</p>,
        },
        {
          title: 'Service providers',
          body: (
            <p>
              We share data with providers that help us run the service: hosting, email delivery, sources and search providers used to find mentions, an AI provider for analysis and briefings, and Paystack for payments. The provider list and any transfers outside Nigeria are to be confirmed: <Placeholder>Providers and cross-border transfer safeguards</Placeholder>.
            </p>
          ),
        },
        { title: 'Retention', body: <p>Mention history is kept for the period set by your plan, shown on the <Link href="/pricing">pricing page</Link>. Retention for account, billing and audit records: <Placeholder>Retention periods</Placeholder>.</p> },
        {
          title: 'Your rights',
          body: (
            <>
              <p>Under the Nigeria Data Protection Act 2023 you may have the right to be informed, to access your personal data, to correct it, to request erasure, to restrict or object to processing, to data portability, to withdraw consent and not to be subject to certain solely automated decisions.</p>
              <p>You can download your account data or delete your account from your account settings. Deleting an account permanently removes every workspace you own. For other requests, email us using the address above.</p>
              <p>You may also complain to the Nigeria Data Protection Commission.</p>
            </>
          ),
        },
        { title: 'Security', body: <p>Available account controls are described on the <Link href="/security">security page</Link>. The breach notification process: <Placeholder>Breach notification procedure</Placeholder>.</p> },
        { title: 'This website', body: <p>This website does not use third-party analytics. It stores your theme and cookie choice on your device. See the <Link href="/cookies">cookie notice</Link>.</p> },
      ]}
    />
  );
}
