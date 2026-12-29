import { buttonClass } from '../../components/button-class';
import { ConsentSettingsButton } from '../../components/consent';
import { LegalPage, Placeholder, WhoWeAre } from '../../components/legal';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Cookie notice',
  description: 'Draft cookie and storage notice for MyDigitalToma.',
  path: '/cookies',
});

const rows = [
  ['Theme preference', 'Website, local storage', 'Necessary', 'Remembers light or dark mode.'],
  ['Cookie choice', 'Website, local storage', 'Necessary', 'Remembers whether you accepted optional cookies.'],
  ['Referral code', 'Website, session storage', 'Necessary', 'Carries a referral code you arrived with to signup. Cleared when the tab closes.'],
  ['Sign-in session', 'App, cookies', 'Necessary', 'Keeps you signed in and protects session requests.'],
  ['Analytics', 'Website', 'Optional', 'Off unless you accept. No analytics provider is currently connected.'],
];

export default function Cookies() {
  return (
    <LegalPage
      current="/cookies"
      title="Cookie notice"
      intro="What MyDigitalToma stores on your device and how to change your choice."
      sections={[
        { title: 'Who we are', body: <WhoWeAre /> },
        {
          title: 'What we store',
          body: (
            <div className="overflow-x-auto" role="region" aria-label="Stored items" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Item</th><th scope="col">Where</th><th scope="col">Type</th><th scope="col">Purpose</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ),
        },
        { title: 'App storage', body: <p>The app also remembers your last used workspace and theme on your device. The full list of storage used by the app is to be confirmed: <Placeholder>App storage inventory and durations</Placeholder>.</p> },
        {
          title: 'Your choice',
          body: (
            <>
              <p>Optional cookies rely on your consent, in line with the Nigeria Data Protection Act 2023. You can accept or reject them and change your mind at any time from the footer.</p>
              <ConsentSettingsButton className={buttonClass('secondary')} />
            </>
          ),
        },
      ]}
    />
  );
}
