import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { useRTL } from '@/components/dir';
import { StickyFooter } from '@/components/sticky-footer';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Notice,
  Section,
  segmentOn,
  Skeleton,
  Text,
  TextField,
  useDelayed,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { inEnglish, langProps, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { healthQuestion } from '@/lib/content';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { allAnswered, type HealthForm, type HealthQuestion } from '@/lib/health';
import { useLeaveGuard } from '@/lib/leave-guard';
import { loadMyForm, loadQuestions, removeMyForm, saveMyForm } from '@/lib/my-health';
import { whoIs } from '@/lib/stand-ins';
import { loadTrainers, trainerTitle } from '@/lib/trainers';

const DETAILS_MAX = 1000;
const NAME_MAX = 120;
const PHONE_MAX = 30;
const SIGN_MAX = 200;

type Page =
  | { kind: 'loading' }
  | { kind: 'failed' }
  // An older database: no health form yet.
  | { kind: 'missing' }
  | { kind: 'ready'; questions: HealthQuestion[]; form: HealthForm | null };

type Draft = {
  answers: Record<string, boolean | undefined>;
  details: string;
  emergencyName: string;
  emergencyPhone: string;
};

const BLANK: Draft = { answers: {}, details: '', emergencyName: '', emergencyPhone: '' };

function draftOf(form: HealthForm | null): Draft {
  if (!form) return BLANK;
  return {
    answers: { ...form.answers },
    details: form.details ?? '',
    emergencyName: form.emergency_name ?? '',
    emergencyPhone: form.emergency_phone ?? '',
  };
}

// Who sees the form, for the words: one trainer by first name, one with no name (the server's stand-in, "Your
// trainer"), several trainers, or none yet. `name` is the first name of a named trainer.
type Who = 'named' | 'trainer' | 'many' | 'none';
type Audience = { who: Who; name: string };

function whoOf(trainers: (string | null)[]): Who {
  if (trainers.length > 1) return 'many';
  if (trainers.length === 0) return 'none';
  return trainers[0] === null ? 'trainer' : 'named';
}

function audienceOf(trainers: (string | null)[]): Audience {
  const who = whoOf(trainers);
  return { who, name: who === 'named' ? (trainers[0] ?? '') : '' };
}

// A trainer's first name, or null for a trainer with none (trainerTitle's stand-in).
function firstName(trainer: { trainer_name: string | null; business_name: string | null }): string | null {
  const title = trainerTitle(trainer);
  if (whoIs(title) !== 'named') return null;
  return title.split(' ')[0] || title;
}

function sameDraft(a: Draft, b: Draft) {
  const keys = new Set([...Object.keys(a.answers), ...Object.keys(b.answers)]);
  return (
    [...keys].every((k) => a.answers[k] === b.answers[k]) &&
    a.details.trim() === b.details.trim() &&
    a.emergencyName.trim() === b.emergencyName.trim() &&
    a.emergencyPhone.trim() === b.emergencyPhone.trim()
  );
}

// The person's health form: yes or no to each of the database's questions, anything else their trainer
// should know, an emergency contact, and their typed name as a signature. Their trainers in Voltrix
// read it while they train them. The person can change it or remove it any time.
export default function Health() {
  const { session } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState<Page>({ kind: 'loading' });
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [signed, setSigned] = useState('');
  // The trainers' first names (null for one with no name), for the words ("tell Thandi what they said"). Left out on
  // a failure.
  const [trainers, setTrainers] = useState<(string | null)[]>([]);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const showSkeleton = useDelayed(300);

  const load = useCallback(
    () =>
      Promise.all([loadQuestions(), loadMyForm(), loadTrainers().catch(() => null)]).then(
        ([questions, form, linked]) => {
          if (linked) setTrainers(linked.map(firstName));
          if (questions === null || form === undefined) return setPage({ kind: 'missing' });
          setPage({ kind: 'ready', questions, form });
          setDraft(draftOf(form));
        },
        () => setPage((p) => (p.kind === 'ready' ? p : { kind: 'failed' })),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const form = page.kind === 'ready' ? page.form : null;
  const changed = page.kind === 'ready' && (!sameDraft(draft, draftOf(form)) || signed.trim().length > 0);
  useLeaveGuard(changed && !saving && !removing);

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  if (page.kind !== 'ready') {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {page.kind === 'loading' ? (
          showSkeleton ? (
            <View style={{ gap: Spacing.tight }} accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
              <Skeleton width="80%" height={14} radius={7} />
              <Skeleton width="60%" height={14} radius={7} />
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} width="100%" height={112} radius={Radius.large} />
              ))}
            </View>
          ) : null
        ) : page.kind === 'failed' ? (
          <Notice tone="danger" action={{ label: t('client.progress.tryAgain'), onPress: retry, loading: retrying }}>
            {t('client.progress.health.loadFailed')}
          </Notice>
        ) : (
          <EmptyState
            icon="medkit-outline"
            title={t('client.progress.health.missingTitle')}
            message={t('client.progress.health.missingBody')}
          />
        )}
      </ScrollView>
    );
  }

  const { questions } = page;
  const anyYes = questions.some((q) => draft.answers[q.key] === true);
  const audience = audienceOf(trainers);
  const ready = allAnswered(draft.answers, questions) && signed.trim().length >= 2;
  // The questions as this build words them, or the server's English until the language is native (DESIGN 7.7).
  const shown = questions.map((q) => healthQuestion(q.key, q.question));
  const english = shown.some((s) => s.english);

  function answer(key: string, value: boolean) {
    setDraft((d) => ({ ...d, answers: { ...d.answers, [key]: value } }));
    setError(null);
  }

  async function save() {
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      const answers: Record<string, boolean> = {};
      for (const q of questions) answers[q.key] = draft.answers[q.key] === true;
      await saveMyForm({
        answers,
        details: draft.details.trim(),
        emergencyName: draft.emergencyName.trim(),
        emergencyPhone: draft.emergencyPhone.trim(),
        signedName: signed.trim(),
      });
      haptic.success();
      if (audience.who === 'many') toast(t('client.progress.health.saved'));
      else toast(t('client.progress.health.savedFor', audience));
      leave();
    } catch (e) {
      haptic.warning();
      setError(plainError(e, t('client.progress.health.saveFailed')));
      setSaving(false);
    }
  }

  async function remove() {
    if (!session || removing) return;
    const sure = await confirm(
      t('client.progress.health.removeTitle'),
      t('client.progress.health.removeBody'),
      t('client.progress.health.removeAction'),
    );
    if (!sure) return;
    setRemoving(true);
    setError(null);
    try {
      await removeMyForm(session.user.id);
      toast(t('client.progress.health.removed'));
      leave();
    } catch (e) {
      haptic.warning();
      setError(plainError(e, t('client.progress.health.removeFailed')));
      setRemoving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: Spacing.two }}>
          <Text variant="footnote" tone="secondary">
            {t('client.progress.health.size', { count: questions.length, minutes: 2 })}
          </Text>
          <Text variant="callout" tone="secondary">
            {t('client.progress.health.intro')}
          </Text>
          {form ? (
            <Text variant="footnote" tone="secondary" testID="health-signed">
              {t('client.progress.health.signed', { name: form.signed_name, date: new Date(form.signed_at) })}
            </Text>
          ) : null}
          {english ? (
            <Text variant="footnote" tone="secondary">
              {t('client.progress.health.inEnglish')}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: Spacing.tight }}>
          {questions.map((q, i) => (
            <Question
              key={q.key}
              text={shown[i].text}
              english={shown[i].english}
              number={i + 1}
              value={draft.answers[q.key]}
              onChange={(v) => answer(q.key, v)}
              testID={`health-q-${q.key}`}
            />
          ))}
        </View>

        {anyYes ? (
          <View testID="health-yes">
            <Notice tone="warning">{t('client.progress.health.answeredYes', audience)}</Notice>
          </View>
        ) : null}

        <TextField
          label={t('client.progress.health.details')}
          optional
          value={draft.details}
          onChangeText={(text) => setDraft((d) => ({ ...d, details: text.slice(0, DETAILS_MAX) }))}
          placeholder={t('client.progress.health.detailsPlaceholder')}
          multiline
          maxLength={DETAILS_MAX}
          testID="health-details"
          style={styles.multiline}
        />

        <Section title={t('client.progress.health.emergency')}>
          <View style={{ gap: Spacing.three }}>
            <TextField
              label={t('client.progress.health.emergencyName')}
              value={draft.emergencyName}
              onChangeText={(text) => setDraft((d) => ({ ...d, emergencyName: text.slice(0, NAME_MAX) }))}
              autoCapitalize="words"
              autoComplete="off"
              maxLength={NAME_MAX}
              testID="health-emergency-name"
            />
            <TextField
              label={t('client.progress.health.emergencyPhone')}
              value={draft.emergencyPhone}
              onChangeText={(text) => setDraft((d) => ({ ...d, emergencyPhone: text.slice(0, PHONE_MAX) }))}
              keyboardType="phone-pad"
              autoComplete="off"
              maxLength={PHONE_MAX}
              testID="health-emergency-phone"
            />
          </View>
        </Section>

        <View style={{ gap: Spacing.two }}>
          <TextField
            label={t('client.progress.health.sign')}
            value={signed}
            onChangeText={(text) => setSigned(text.slice(0, SIGN_MAX))}
            autoCapitalize="words"
            autoComplete="name"
            maxLength={SIGN_MAX}
            testID="health-sign"
          />
          <Text variant="footnote" tone="secondary">
            {t('client.progress.health.notAdvice')}
          </Text>
        </View>

        {form ? (
          <Pressable
            accessibilityRole="button"
            onPress={remove}
            disabled={removing}
            testID="health-remove"
            style={({ pressed }) => [
              styles.remove,
              Platform.OS === 'web' && { cursor: 'pointer' },
              pressed && { opacity: 0.6 },
            ]}>
            <Text variant="callout" tone="danger" style={{ ...fontOf('textMedium') }}>
              {t('client.progress.health.remove', { busy: removing ? 'yes' : 'no' })}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <StickyFooter>
        <ErrorText testID="health-error">{error}</ErrorText>
        <Button
          title={t('client.progress.health.save')}
          onPress={save}
          loading={saving}
          disabled={!ready}
          testID="health-save"
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}

// One question and its answer. While the questions show in English (DESIGN 7.7) the card is English as a whole, the
// question, its number and the answer choices, marked as English and kept in the app's direction.
function Question({
  text,
  english,
  number,
  value,
  onChange,
  testID,
}: {
  text: string;
  english: boolean;
  number: number;
  value: boolean | undefined;
  onChange: (value: boolean) => void;
  testID: string;
}) {
  const rtl = useRTL();
  const words = () => ({
    label: t('client.progress.health.question', { number }),
    no: t('client.progress.health.no'),
    yes: t('client.progress.health.yes'),
  });
  const card = (
    <Card style={{ gap: Spacing.three }}>
      <Text variant="body">{text}</Text>
      <YesNo value={value} onChange={onChange} words={english ? inEnglish(words) : words()} testID={testID} />
    </Card>
  );
  if (!english) return card;
  const keepDir = { dir: rtl ? 'rtl' : 'ltr' } as const;
  return (
    <View {...langProps('en')} {...keepDir}>
      {card}
    </View>
  );
}

// No or Yes, nothing chosen until answered: a segmented control's look, each side its own button for
// screen readers and tests ("-no", "-yes").
function YesNo({
  value,
  onChange,
  words,
  testID,
}: {
  value: boolean | undefined;
  onChange: (value: boolean) => void;
  words: { label: string; no: string; yes: string };
  testID: string;
}) {
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={words.label} testID={testID}>
      {([false, true] as const).map((v) => {
        const selected = value === v;
        const word = v ? words.yes : words.no;
        return (
          <Pressable
            key={v ? 'yes' : 'no'}
            accessibilityRole="radio"
            accessibilityLabel={word}
            accessibilityState={{ checked: selected }}
            testID={`${testID}-${v ? 'yes' : 'no'}`}
            onPress={() => {
              if (selected) return;
              haptic.select();
              onChange(v);
            }}
            style={[styles.option, Platform.OS === 'web' && { cursor: 'pointer' }]}>
            {({ pressed }) => (
              <View
                style={[
                  styles.optionInner,
                  selected ? segmentOn() : pressed ? { backgroundColor: Colors.tintPressed } : null,
                ]}>
                <Text
                  variant="callout"
                  tone={selected ? 'primary' : 'secondary'}
                  style={{ ...fontOf(selected ? 'textSemi' : 'textMedium') }}>
                  {word}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.section,
    gap: Spacing.section,
  },
  multiline: {
    minHeight: 104,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
  // The segmented control's track, 44 high for the finger, at the card's right edge.
  track: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    width: 168,
    padding: 3,
    borderRadius: Radius.medium,
    backgroundColor: Colors.tint,
  },
  option: {
    flex: 1,
  },
  optionInner: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  remove: {
    minHeight: 44,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
}));
