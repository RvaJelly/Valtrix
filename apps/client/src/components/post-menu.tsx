import { useRef, useState } from 'react';

import { useAfterClose } from '@/components/owner/parts';
import { RemoveSheet, type RemoveTarget } from '@/components/owner/remove-sheet';
import { SuspendSheet, type SuspendStart } from '@/components/owner/suspend-sheet';
import { ReportFlow } from '@/components/report-sheet';
import { Sheet } from '@/components/sheet';
import { Button, ErrorText, Group, IconTile, ListRow, type IconName } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useAccountStatus } from '@/lib/account-status';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { authorName, blockPerson, deletePost } from '@/lib/posts';
import { whoOf } from '@/lib/social';

type Post = {
  id: string;
  author_id: string;
  author_name: string | null;
  is_mine: boolean;
  media_path: string;
  media_type?: 'image' | 'video' | null;
  caption?: string | null;
  created_at?: string;
};

type Props = {
  post: Post | null;
  kind: 'story' | 'reel';
  onClose: () => void;
  // The post should disappear from what the person sees: deleted, reported or its author blocked.
  onRemoved: (post: Post, why: 'deleted' | 'reported' | 'blocked') => void;
};

// The "..." menu on a story or reel: delete your own, or report or block someone else. A sheet of
// grouped rows; the actions that remove something are red. Report opens the report form in the same
// sheet (components/report-sheet.tsx). The owner also sees Remove and Suspend (design 8.15), which open
// the Owner centre's sheets once this one has gone.
export function PostMenu({ post, kind, onClose, onRemoved }: Props) {
  const { owner } = useAccountStatus();
  const after = useAfterClose();
  const [removing, setRemoving] = useState<{ target: RemoveTarget; post: Post } | null>(null);
  const [suspending, setSuspending] = useState<SuspendStart | null>(null);
  // A post the owner removed leaves the view once the sheets after it have closed (the reel page closes
  // itself when its reel goes).
  const gone = useRef<{ post: Post; waiting: boolean } | null>(null);
  const finishGone = () => {
    const done = gone.current;
    gone.current = null;
    if (done) onRemoved(done.post, 'deleted');
  };
  const [step, setStep] = useState<'menu' | 'report'>('menu');
  // The report went in: closing the sheet now takes the post away.
  const [reported, setReported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shownFor, setShownFor] = useState<string | null>(null);
  // Keeps the last post on screen while the sheet slides away.
  const [lastPost, setLastPost] = useState(post);
  if (post && post !== lastPost) setLastPost(post);
  const current = post ?? lastPost;
  // Sentences about the author have a whole sentence for one without a name. The Owner centre's sheets are English
  // (decision 19) and take the name as before.
  const named = { who: whoOf(current?.author_name), name: current?.author_name ?? '' };
  const ownerName = current ? authorName(current) : '';

  // Start at the top of the menu each time it opens for a post.
  if (post && post.id !== shownFor) {
    setShownFor(post.id);
    setStep('menu');
    setReported(false);
    setError(null);
  }
  if (!post && shownFor !== null) setShownFor(null);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(plainError(e, t('shared.social.actionFailed')));
    }
    setBusy(false);
  }

  async function remove() {
    if (!post || busy) return;
    const sure = await confirm(
      t('shared.social.deleteAsk.title', { kind }),
      t('shared.social.deleteAsk.message', { kind }),
      t('shared.social.deleteAsk.confirm'),
    );
    if (!sure) return;
    await run(async () => {
      await deletePost(post);
      onRemoved(post, 'deleted');
    });
  }

  async function block() {
    if (!post || busy) return;
    const sure = await confirm(
      t('shared.social.block.title', named),
      t('shared.social.block.messagePosts', named),
      t('shared.social.block.confirm'),
    );
    if (!sure) return;
    await run(async () => {
      await blockPerson(post.author_id);
      onRemoved(post, 'blocked');
    });
  }

  function finishReport() {
    if (post) onRemoved(post, 'reported');
  }

  // Owner: the menu closes, then the Remove or Suspend sheet opens.
  function ownerRemove() {
    if (!post) return;
    const target: RemoveTarget = {
      kind,
      id: post.id,
      personId: post.author_id,
      name: ownerName,
      mediaPath: post.media_path,
      mediaType: post.media_type ?? null,
      text: post.caption ?? null,
      createdAt: post.created_at ?? null,
    };
    const removed = post;
    after.later(() => setRemoving({ target, post: removed }));
    onClose();
  }

  function ownerSuspend() {
    if (!post) return;
    const personId = post.author_id;
    after.later(() => setSuspending({ personId }));
    onClose();
  }

  return (
    <>
      <Sheet visible={!!post} onClose={reported ? finishReport : onClose} onClosed={after.onClosed}>
        {step === 'menu' && current ? (
          <Group>
            {current.is_mine ? (
              <Option
                icon="trash-outline"
                label={busy ? t('shared.social.menu.deleting') : t('shared.social.menu.delete')}
                danger
                onPress={remove}
                last
              />
            ) : (
              <>
                <Option
                  icon="flag-outline"
                  label={t('shared.social.menu.report')}
                  danger
                  onPress={() => setStep('report')}
                />
                <Option
                  icon="hand-left-outline"
                  label={t('shared.social.block.row', named)}
                  danger
                  onPress={block}
                  last
                />
              </>
            )}
          </Group>
        ) : null}
        {step === 'menu' && current && owner && !current.is_mine ? (
          <Group style={{ marginTop: Spacing.two }} testID="post-menu-owner">
            <Option
              icon="trash-outline"
              label={t('shared.social.owner.removePost', { kind })}
              danger
              onPress={ownerRemove}
              testID="post-menu-owner-remove"
            />
            <Option
              icon="pause-circle-outline"
              label={t('shared.social.owner.suspend', named)}
              danger
              onPress={ownerSuspend}
              last
              testID="post-menu-owner-suspend"
            />
          </Group>
        ) : null}
        {step === 'report' && current ? (
          <ReportFlow
            target={{ kind, id: current.id, personId: current.author_id, name: named.name }}
            onCancel={onClose}
            onSent={() => setReported(true)}
            onDone={finishReport}
            onBlocked={() => {
              if (post) onRemoved(post, 'blocked');
            }}
          />
        ) : (
          <>
            <ErrorText>{error}</ErrorText>
            <Button title={t('shared.social.cancel')} variant="ghost" onPress={onClose} disabled={busy} />
          </>
        )}
      </Sheet>
      <RemoveSheet
        target={removing?.target ?? null}
        onClose={() => {
          setRemoving(null);
          if (!gone.current?.waiting) finishGone();
        }}
        onDone={(_, followUp) => {
          if (removing) gone.current = { post: removing.post, waiting: followUp };
        }}
        onFollowUp={setSuspending}
      />
      <SuspendSheet
        start={suspending}
        onClose={() => {
          setSuspending(null);
          finishGone();
        }}
      />
    </>
  );
}

function Option({
  icon,
  label,
  danger,
  onPress,
  last,
  testID,
}: {
  icon?: IconName;
  label: string;
  danger?: boolean;
  onPress: () => void;
  last?: boolean;
  testID?: string;
}) {
  return (
    <ListRow
      title={label}
      // A name, or a translation, may take more than one line; none is cut.
      titleLines={0}
      titleTone={danger ? 'danger' : undefined}
      leading={icon ? <IconTile icon={icon} color={danger ? Colors.danger : undefined} /> : undefined}
      chevron={false}
      accessibilityLabel={label}
      onPress={onPress}
      compact
      last={last}
      testID={testID}
    />
  );
}
