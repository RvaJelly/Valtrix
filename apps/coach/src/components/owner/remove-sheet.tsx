import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import {
  CheckRow,
  Footnote,
  isSensitive,
  MULTILINE,
  OwnerMedia,
  ownerProblem,
  ReasonChips,
  ToggleRow,
  useAfterClose,
  useShown,
} from '@/components/owner/parts';
import type { SuspendStart } from '@/components/owner/suspend-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, Notice, Text, TextField } from '@/components/ui';
import { Colors, Radius, Spacing, themed } from '@/constants/theme';
import { dayMonthShort, inEnglish } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { curly, firstName, ownerAction, ownerClearProfileText, type ProfileField } from '@/lib/owner';
import { ownerConfirm } from '@/lib/owner-confirm';
import { reason, reasonFromReports, type ReasonCode } from '@/lib/owner-rules';

// The Remove sheet (design 8.8): a reel, a story, a comment or a profile photo, with the reason the person
// reads, and a copy kept for the police when the law asks for one. Clear profile text is here too.
// Identical in both apps.

export type RemoveTarget = {
  kind: 'reel' | 'story' | 'comment' | 'photo';
  // The post or comment (a photo: the person).
  id: string;
  personId: string;
  name: string | null;
  mediaPath?: string | null;
  mediaType?: 'image' | 'video' | null;
  avatarUrl?: string | null;
  text?: string | null;
  createdAt?: string | null;
  // What it was reported for, and how many people reported it.
  reasons?: string[];
  reporters?: number;
};

const NOUN = { reel: 'reel', story: 'story', comment: 'comment', photo: 'profile photo' } as const;
const DONE = { comment: 'Comment removed', photo: 'Photo removed' } as const;
// A copy for the police: always for child safety, offered for these.
const COPY_OFFERED: ReasonCode[] = ['sexual', 'violence', 'legal'];
const SAPS =
  'The law requires a report to the police (SAPS) and the Film and Publication Board. The copy is kept privately for them.';

function startCode(target: RemoveTarget): ReasonCode | null {
  if (!target.reasons?.length) return null;
  const code = reasonFromReports(target.reasons);
  return reason(code)?.content ? code : null;
}

export function RemoveSheet({
  target,
  onClose,
  onDone,
  onFollowUp,
}: {
  target: RemoveTarget | null;
  onClose: () => void;
  // It was removed (or was already gone). `followUp`: the Suspend sheet opens next.
  onDone?: (target: RemoveTarget, followUp: boolean) => void;
  // After a child-safety removal: the Suspend sheet, filled in.
  onFollowUp?: (start: SuspendStart) => void;
}) {
  const { shown, key } = useShown(target);
  if (!shown) return null;
  return (
    <RemoveBody key={key} visible={!!target} target={shown} onClose={onClose} onDone={onDone} onFollowUp={onFollowUp} />
  );
}

function RemoveBody({
  visible,
  target,
  onClose,
  onDone,
  onFollowUp,
}: {
  visible: boolean;
  target: RemoveTarget;
  onClose: () => void;
  onDone?: (target: RemoveTarget, followUp: boolean) => void;
  onFollowUp?: (start: SuspendStart) => void;
}) {
  const toast = useToast();
  const after = useAfterClose();
  const noun = NOUN[target.kind];
  const first = firstName(target.name);
  const [code, setCode] = useState<ReasonCode | null>(() => startCode(target));
  const [words, setWords] = useState(() => {
    const c = startCode(target);
    return c ? curly(reason(c)?.removed ?? '') : '';
  });
  const [edited, setEdited] = useState(false);
  const [keepCopy, setKeepCopy] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A step that didn't finish: 'copy' (nothing was removed) or 'cleanup' (removed, a file is left).
  const [unfinished, setUnfinished] = useState<'copy' | 'cleanup' | null>(null);

  const post = target.kind === 'reel' || target.kind === 'story';
  const copyLocked = code === 'child_safety';
  const copyOffered = post && !!target.mediaPath && (copyLocked || (!!code && COPY_OFFERED.includes(code)));
  const sensitive = isSensitive([...(target.reasons ?? []), ...(code ? [code] : [])]);

  function choose(next: ReasonCode) {
    setCode(next);
    setError(null);
    if (!edited) setWords(curly(reason(next)?.removed ?? ''));
  }

  async function remove() {
    if (!code) {
      haptic.error();
      setError('Choose why.');
      return;
    }
    if (words.trim().length < 3) {
      haptic.error();
      setError(`Write what ${first} will see: a sentence about why.`);
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('action', `Remove this ${noun}`))) return;
    setBusy(true);
    setError(null);
    try {
      const keep = copyOffered && (copyLocked || keepCopy);
      const reply =
        target.kind === 'comment'
          ? await ownerAction('remove_comment', { comment: target.id, reason_code: code, reason: words.trim() })
          : target.kind === 'photo'
            ? await ownerAction('remove_photo', { person: target.personId, reason_code: code, reason: words.trim() })
            : await ownerAction<{ again?: boolean }>('remove_post', {
                post: target.id,
                reason_code: code,
                reason: words.trim(),
                keep_copy: keep,
              });
      if (reply.pending.includes('hold_copy')) {
        haptic.error();
        setUnfinished('copy');
      } else {
        onDone?.(target, code === 'child_safety' && !!onFollowUp && !reply.pending.length);
        if (reply.pending.length) {
          haptic.warning();
          setUnfinished('cleanup');
        } else {
          haptic.success();
          const again = (reply.result as { again?: boolean } | undefined)?.again;
          if (code === 'child_safety' && onFollowUp) {
            const start: SuspendStart = {
              personId: target.personId,
              code: 'child_safety',
              length: 'lifted',
              notice: SAPS,
            };
            after.later(() => onFollowUp(start));
          }
          onClose();
          toast(
            again
              ? 'Already removed. Clean-up finished.'
              : target.kind === 'comment' || target.kind === 'photo'
                ? DONE[target.kind]
                : `${target.kind === 'reel' ? 'Reel' : 'Story'} removed. ${first} was told why.`,
          );
        }
      }
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  const reporters = target.reporters ?? 0;
  const button = unfinished ? 'Try again' : `Remove ${noun}`;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={after.onClosed}
      title={`Remove this ${noun}`}
      footer={
        <>
          <ErrorText testID="remove-error">{error}</ErrorText>
          <Button
            title={button}
            variant="destructive"
            size="large"
            loading={busy}
            onPress={remove}
            testID="remove-confirm"
          />
          {unfinished ? null : <Footnote style={{ textAlign: 'center' }}>This can’t be undone.</Footnote>}
        </>
      }>
      <View style={styles.item}>
        {post ? (
          <OwnerMedia
            path={target.mediaPath}
            type={target.mediaType}
            sensitive={sensitive}
            height={96}
            style={styles.thumb}
          />
        ) : target.kind === 'photo' && target.avatarUrl ? (
          <Image
            source={{ uri: target.avatarUrl }}
            style={styles.thumb}
            blurRadius={sensitive ? 40 : 0}
            accessibilityLabel="Their profile photo"
          />
        ) : null}
        <View style={{ flex: 1, gap: Spacing.one }}>
          {target.text ? (
            <Text variant="callout" numberOfLines={3}>
              {`“${target.text}”`}
            </Text>
          ) : null}
          <Text variant="footnote" tone="secondary">
            {[target.name, target.createdAt ? inEnglish(() => dayMonthShort(new Date(target.createdAt!))) : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </View>

      {unfinished === 'copy' ? (
        <Notice tone="danger">Couldn’t save the copy, so nothing was removed. Try again.</Notice>
      ) : unfinished === 'cleanup' ? (
        <Notice tone="warning">Removed. The file will be cleaned up when you try again.</Notice>
      ) : null}

      <ReasonChips value={code} onChange={choose} content />
      <View style={{ gap: Spacing.two }}>
        <TextField
          label={`What ${first} will see`}
          value={words}
          onChangeText={(text) => {
            setWords(text);
            setEdited(true);
            setError(null);
          }}
          multiline
          style={MULTILINE}
          maxLength={500}
          testID="remove-words"
        />
        {words.trim() ? (
          <Footnote>{`${first} will see: “We removed your ${noun}. Why: ${words.trim()}”`}</Footnote>
        ) : null}
      </View>
      {reporters > 0 ? (
        <Footnote>
          {reporters === 1
            ? 'The person who reported it will hear it was removed.'
            : `${reporters} people who reported it will hear it was removed.`}
        </Footnote>
      ) : null}
      {copyOffered ? (
        <ToggleRow
          title="Keep a copy for the police"
          subtitle="Saved privately. Only Voltrix’s server can open it."
          value={copyLocked || keepCopy}
          onChange={setKeepCopy}
          disabled={copyLocked}
          testID="remove-keep-copy"
        />
      ) : null}
    </Sheet>
  );
}

// ---------- Clear profile text ----------

const FIELDS: { value: ProfileField; label: string; trainer?: boolean }[] = [
  { value: 'full_name', label: 'Name' },
  { value: 'business_name', label: 'Business name', trainer: true },
  { value: 'bio', label: 'Bio', trainer: true },
  { value: 'specialties', label: 'Specialties', trainer: true },
];

export type ClearTarget = { personId: string; name: string | null; trainer: boolean };

export function ClearProfileSheet({
  target,
  onClose,
  onDone,
}: {
  target: ClearTarget | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { shown, key } = useShown(target);
  if (!shown) return null;
  return <ClearBody key={key} visible={!!target} target={shown} onClose={onClose} onDone={onDone} />;
}

function ClearBody({
  visible,
  target,
  onClose,
  onDone,
}: {
  visible: boolean;
  target: ClearTarget;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const first = firstName(target.name);
  const fields = FIELDS.filter((f) => target.trainer || !f.trainer);
  const [chosen, setChosen] = useState<ProfileField[]>([]);
  const [code, setCode] = useState<ReasonCode | null>(null);
  const [words, setWords] = useState('');
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function clear() {
    if (!chosen.length) {
      haptic.error();
      setError('Choose what to clear.');
      return;
    }
    if (!code) {
      haptic.error();
      setError('Choose why.');
      return;
    }
    if (words.trim().length < 3) {
      haptic.error();
      setError(`Write what ${first} will see: a sentence about why.`);
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('action', 'Clear profile text'))) return;
    setBusy(true);
    setError(null);
    try {
      await ownerClearProfileText(target.personId, chosen, code, words);
      haptic.success();
      onClose();
      onDone?.();
      toast('Profile text cleared');
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Clear profile text"
      footer={
        <>
          <ErrorText testID="clear-error">{error}</ErrorText>
          <Button
            title="Clear"
            variant="destructive"
            size="large"
            loading={busy}
            onPress={clear}
            testID="clear-confirm"
          />
        </>
      }>
      <Group style={{ backgroundColor: Colors.tint }}>
        {fields.map((f, i) => (
          <CheckRow
            key={f.value}
            title={f.label}
            checked={chosen.includes(f.value)}
            onPress={() => {
              setError(null);
              setChosen((list) => (list.includes(f.value) ? list.filter((x) => x !== f.value) : [...list, f.value]));
            }}
            last={i === fields.length - 1}
            testID={`clear-${f.value}`}
          />
        ))}
      </Group>
      {chosen.includes('business_name') ? (
        <Footnote>They’ll be asked to choose a new business name next time they open Voltrix Coach.</Footnote>
      ) : null}
      <ReasonChips
        value={code}
        onChange={(next) => {
          setCode(next);
          setError(null);
          if (!edited) setWords(curly(reason(next)?.removed ?? ''));
        }}
        content
      />
      <TextField
        label={`What ${first} will see`}
        value={words}
        onChangeText={(text) => {
          setWords(text);
          setEdited(true);
          setError(null);
        }}
        multiline
        style={MULTILINE}
        maxLength={500}
        testID="clear-words"
      />
    </Sheet>
  );
}

const styles = themed(() => ({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  thumb: {
    width: 72,
    height: 96,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    backgroundColor: Colors.tint,
  },
}));
