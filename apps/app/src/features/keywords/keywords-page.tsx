import { PageHeader, useTitle } from '../../components/states';
import { KeywordManager } from './keyword-manager';

export default function KeywordsPage() {
  useTitle('Keywords');
  return (
    <>
      <PageHeader title="Keywords" description="Choose the words MyDigitalToma searches for and the ones it should ignore." />
      <KeywordManager />
    </>
  );
}
