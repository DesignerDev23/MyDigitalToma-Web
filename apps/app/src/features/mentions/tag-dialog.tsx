import type { Mention } from '@mdt/api';
import { Button, Dialog, TagEditor } from '@mdt/ui';
import { useState } from 'react';
import { mentionTitle } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { useKnownTags, useTags } from './mention-data';

export function TagsField({ mention, onSaved }: { mention: Mention; onSaved?: () => void }) {
  const [draft, setDraft] = useState(mention.tags);
  const known = useKnownTags();
  const tags = useTags(mention.id);
  const write = useCan()('mentions.write');
  if (!write) {
    return mention.tags.length ? (
      <ul className="flex flex-wrap gap-2" aria-label="Tags">
        {mention.tags.map((t) => (
          <li key={t} className="rounded-sm bg-tint px-2.5 py-1 text-label text-fg">
            #{t}
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-label text-fg-muted">No tags.</p>
    );
  }
  const dirty = draft.join('\n') !== mention.tags.join('\n');
  return (
    <div className="flex flex-col gap-3">
      <TagEditor value={draft} onChange={setDraft} suggestions={known} max={20} maxLength={40} loading={tags.pending} error={tags.error} />
      {(dirty || onSaved) && (
        <div className="flex justify-end gap-2">
          {onSaved ? (
            <Button variant="secondary" size="sm" onClick={onSaved}>
              Cancel
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setDraft(mention.tags)} disabled={tags.pending}>
              Reset
            </Button>
          )}
          <Button
            size="sm"
            disabled={!dirty}
            loading={tags.pending}
            onClick={async () => {
              if (await tags.save(draft)) onSaved?.();
            }}
          >
            Save tags
          </Button>
        </div>
      )}
    </div>
  );
}

export function TagDialog({ mention, onClose }: { mention: Mention | null; onClose: () => void }) {
  return (
    <Dialog open={!!mention} onOpenChange={(o) => !o && onClose()} title="Edit tags" description={mention ? mentionTitle(mention) : undefined}>
      {mention && <TagsField key={mention.id} mention={mention} onSaved={onClose} />}
    </Dialog>
  );
}
