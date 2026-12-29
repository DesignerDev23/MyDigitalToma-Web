import { isUuid } from '@mdt/api';
import { Button, Card, EmptyState, Skeleton, SkeletonBlock, StateView } from '@mdt/ui';
import { Copy } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BackLink, TextLink, useCopy } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { formatDateTime, paragraphs } from '../../lib/labels';
import { AiNote, briefingPeriod } from './briefing-shared';

export default function BriefingDetailPage() {
  const { id } = useParams();
  const valid = isUuid(id);
  const briefing = useEndpoint('briefing', { id }, { enabled: valid });
  const timeZone = useTimeZone();
  const copy = useCopy();
  const data = briefing.data;
  const title = data?.title ?? 'Briefing';
  useTitle(title);

  const copyText = () => {
    if (!data) return;
    void copy(`${data.title}\n${briefingPeriod(data, timeZone)}\n\n${paragraphs(data.body).join('\n\n')}`, 'Briefing copied');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to="/briefings">All briefings</BackLink>
      <PageHeader
        eyebrow={data ? briefingPeriod(data, timeZone) : 'Briefing'}
        title={title}
        description={data ? `Written ${formatDateTime(data.created_at, timeZone)}` : undefined}
        actions={
          data && (
            <Button variant="secondary" icon={Copy} onClick={copyText}>
              Copy text
            </Button>
          )
        }
      />
      {!valid ? (
        <Card>
          <StateView
            kind="notFound"
            title="Briefing not found"
            action={
              <Button asChild variant="secondary">
                <Link to="/briefings">Back to briefings</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <QueryState
          query={briefing}
          skeleton={
            <SkeletonBlock label="Loading briefing" className="depth-card flex flex-col gap-4 rounded-lg p-6 sm:p-10">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className={i % 3 === 2 ? 'w-2/3' : 'w-full'} />
              ))}
            </SkeletonBlock>
          }
        >
          {(b) => {
            const body = paragraphs(b.body);
            return (
              <article aria-labelledby="briefing-body" className="depth-card rounded-lg px-6 py-8 sm:px-12 sm:py-12">
                <h2 id="briefing-body" className="sr-only">
                  Briefing text
                </h2>
                {body.length ? (
                  <div className="mx-auto flex max-w-prose flex-col gap-5 text-lead leading-relaxed text-fg-body">
                    {body.map((p, i) => (
                      <p key={i} className={i === 0 ? 'break-words text-fg' : 'break-words'}>
                        {p}
                      </p>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    compact
                    title="This briefing is empty"
                    description="Try writing a new briefing for a different period."
                    action={
                      <Button asChild variant="secondary">
                        <Link to="/briefings">Back to briefings</Link>
                      </Button>
                    }
                  />
                )}
                <footer className="mx-auto mt-10 flex max-w-prose flex-col gap-3 border-t pt-6">
                  <AiNote />
                  <TextLink to="/mentions" className="self-start">
                    Check the mentions
                  </TextLink>
                </footer>
              </article>
            );
          }}
        </QueryState>
      )}
    </div>
  );
}
