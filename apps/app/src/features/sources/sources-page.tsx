import { Banner, TabPanel, Tabs } from '@mdt/ui';
import { useSearchParams } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { PageHeader, useTitle } from '../../components/states';
import { useCan } from '../../permissions/gate';
import { FacebookPages, RssFeeds, SourceGrid } from './source-manager';

type Tab = 'sources' | 'rss' | 'facebook';

export default function SourcesPage() {
  useTitle('Sources');
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = raw === 'rss' || raw === 'facebook' ? raw : 'sources';
  const feeds = useEndpoint('rssFeeds');
  const pages = useEndpoint('facebookPages');
  const write = useCan()('sources.update');
  return (
    <>
      <PageHeader title="Sources" description="Choose where MyDigitalToma looks for mentions and check that each source is working." />
      {!write && (
        <Banner tone="neutral" className="mb-5">
          You can check source health. Only owners and admins can change sources.
        </Banner>
      )}
      <Tabs<Tab>
        label="Source settings"
        value={tab}
        onValueChange={(next) => setParams(next === 'sources' ? {} : { tab: next }, { replace: true })}
        tabs={[
          { value: 'sources', label: 'Sources' },
          { value: 'rss', label: 'RSS feeds', count: feeds.data?.length },
          { value: 'facebook', label: 'Facebook pages', count: pages.data?.length },
        ]}
      >
        <TabPanel value="sources">
          <h2 className="sr-only">Source health</h2>
          <SourceGrid />
        </TabPanel>
        <TabPanel value="rss">
          <RssFeeds />
        </TabPanel>
        <TabPanel value="facebook">
          <FacebookPages />
        </TabPanel>
      </Tabs>
    </>
  );
}
