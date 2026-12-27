import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, ScrollView, View } from 'react-native';

import { useRTL } from '@/components/dir';
import { DoctorOkSheet } from '@/components/doctor-ok-sheet';
import {
  Button,
  Card,
  EmptyState,
  Group,
  IconButton,
  ListRow,
  Notice,
  Section,
  Skeleton,
  SkeletonRows,
  StatusPill,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { langProps, locale, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { loadClientForm, loadQuestions } from '@/lib/client-health';
import { fullName } from '@/lib/clients';
import { healthQuestion } from '@/lib/content';
import { dayMonth } from '@/lib/format';
import { healthState, type HealthForm, type HealthQuestion } from '@/lib/health';
import { loadOverview } from '@/lib/overview';
import { dayFromKey, HOME_ZONE, zonedParts } from '@/lib/zones';

type Data = {
  first_name: string;
  last_name: string | null;
  linked: boolean;
  doctor_ok_on: string | null;
  form: HealthForm | null;
  questions: HealthQuestion[];
};

// A client's health form as they filled it in in Voltrix (only while the trainer coaches them), and
// the trainer's note of their doctor's OK.
export default function ClientHealth() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const zone = profile?.time_zone || HOME_ZONE;
  const today = zonedParts(new Date(), zone).day;
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [okOpen, setOkOpen] = useState(false);
  const showSkeleton = useDelayed(300);
  const loads = useRef(0);

  const load = useCallback(() => {
    const n = ++loads.current;
    return Promise.all([loadOverview(today, id), loadClientForm(id)])
      .then(async ([rows, form]) => {
        const questions = form ? ((await loadQuestions(form.version)) ?? []) : [];
        return { row: rows?.[0] ?? null, form, questions };
      })
      .then(
        ({ row, form, questions }) => {
          if (n !== loads.current) return;
          if (!row) return setFailed(true);
          setFailed(false);
          setData({
            first_name: row.first_name,
            last_name: row.last_name,
            linked: row.linked,
            doctor_ok_on: row.doctor_ok_on,
            form,
            questions,
          });
        },
        () => {
          if (n === loads.current) setFailed(true);
        },
      );
  }, [id, today]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const [news, setNews] = useState(0);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(load, 1000);
    return () => clearTimeout(timer);
  }, [load, news]);
  useChatEvents((event) => {
    if (event.type === 'news' && event.kind === 'health' && event.client_id === id) setNews((n) => n + 1);
  });

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  const header = (
    <>
      <Stack.Screen options={{ title: t('coach.records.health') }} />
      <Text variant="label" tone="secondary" numberOfLines={2}>
        {data ? fullName(data) : ' '}
      </Text>
    </>
  );

  if (!data) {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          {header}
          {failed ? (
            <Notice tone="danger" action={{ label: t('coach.records.tryAgain'), onPress: retry, loading: retrying }}>
              {t('coach.records.healthForm.loadFailed')}
            </Notice>
          ) : showSkeleton ? (
            <>
              <Skeleton height={96} radius={20} />
              <SkeletonRows count={8} />
            </>
          ) : null}
        </ScrollView>
      </View>
    );
  }

  const first = data.first_name;
  const form = data.form;
  const signedDay = form ? zonedParts(new Date(form.signed_at), zone).day : null;
  const changedDay = form ? zonedParts(new Date(form.updated_at), zone).day : null;
  const state = form && signedDay ? healthState(form, signedDay, data.doctor_ok_on) : null;
  const yes = form ? data.questions.filter((q) => form.answers[q.key] === true) : [];
  const no = form ? data.questions.filter((q) => form.answers[q.key] !== true) : [];
  const signedAgain =
    form?.needs_doctor && data.doctor_ok_on && signedDay && data.doctor_ok_on < signedDay ? signedDay : null;
  // Whether a question shows in English in a language that is not (healthQuestion): the line that says why goes above
  // the answers.
  const english = data.questions.some((q) => healthQuestion(q.key, q.question).english);

  const doctorOk = (
    <Section title={t('coach.records.doctorOk.title')}>
      <Group>
        <ListRow
          title={t('coach.records.healthForm.okRow')}
          titleLines={0}
          trailing={
            <Text variant="callout" tone={data.doctor_ok_on ? 'primary' : 'secondary'}>
              {data.doctor_ok_on ? dayMonth(dayFromKey(data.doctor_ok_on)) : t('coach.records.healthForm.addDate')}
            </Text>
          }
          onPress={() => setOkOpen(true)}
          testID="health-doctor-ok"
          last
        />
      </Group>
    </Section>
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {header}
        {failed ? (
          <Notice tone="danger" action={{ label: t('coach.records.tryAgain'), onPress: retry, loading: retrying }}>
            {t('coach.records.healthForm.refreshFailed')}
          </Notice>
        ) : null}

        {form && state ? (
          <>
            <Card style={{ gap: Spacing.two }}>
              <View style={{ alignItems: 'flex-start' }}>
                <StatusPill
                  tone={state === 'doctor' ? 'warning' : 'success'}
                  label={t('coach.records.healthForm.state', { state })}
                  testID="health-pill"
                />
              </View>
              <Text variant="footnote" tone="secondary">
                {t('coach.records.healthForm.signed', {
                  edited: changedDay && changedDay !== signedDay ? 'yes' : 'no',
                  name: form.signed_name,
                  signed: signedDay!,
                  changed: changedDay ?? '',
                })}
              </Text>
              {signedAgain ? (
                <Text variant="footnote" tone="secondary">
                  {t('coach.records.healthForm.signedAgain', { day: signedAgain })}
                </Text>
              ) : null}
            </Card>

            {english && (yes.length || no.length) ? (
              <Text variant="footnote" tone="secondary">
                {t('coach.records.healthForm.inEnglish')}
              </Text>
            ) : null}
            {yes.length ? (
              <Section title={t('coach.records.healthForm.answeredYes')}>
                <Group>
                  {yes.map((q, i) => (
                    <QuestionRow key={q.key} question={q} yes last={i === yes.length - 1} />
                  ))}
                </Group>
              </Section>
            ) : null}
            {no.length ? (
              <Section title={t('coach.records.healthForm.answeredNo')}>
                <Group>
                  {no.map((q, i) => (
                    <QuestionRow key={q.key} question={q} yes={false} last={i === no.length - 1} />
                  ))}
                </Group>
              </Section>
            ) : null}
            {form.details ? (
              <Section title={t('coach.records.healthForm.details')}>
                <Card>
                  <Text variant="callout">{t('coach.records.healthForm.quote', { details: form.details })}</Text>
                </Card>
              </Section>
            ) : null}
            {form.emergency_name || form.emergency_phone ? (
              <Section title={t('coach.records.healthForm.emergency')}>
                <Group>
                  <ListRow
                    title={t('coach.records.healthForm.contact', {
                      shape: form.emergency_name ? (form.emergency_phone ? 'both' : 'name') : 'phone',
                      name: form.emergency_name ?? '',
                      // Its groups stay together on one line: broken over two they change sides in a right-to-left
                      // language, and a number to call in an emergency must never be misread.
                      phone: (form.emergency_phone ?? '').trim().replace(/\s+/g, '\u00a0'),
                    })}
                    titleLines={0}
                    trailing={
                      form.emergency_phone ? (
                        <IconButton
                          icon="call-outline"
                          label={t('coach.records.healthForm.call', {
                            shape: form.emergency_name ? 'name' : 'phone',
                            name: form.emergency_name ?? '',
                            phone: form.emergency_phone,
                          })}
                          onPress={() =>
                            Linking.openURL(`tel:${form.emergency_phone!.replace(/\s+/g, '')}`).catch(() => {})
                          }
                        />
                      ) : null
                    }
                    last
                  />
                </Group>
              </Section>
            ) : null}
            {doctorOk}
            <Text variant="footnote" tone="secondary">
              {t('coach.records.healthForm.disclaimer', { first })}
            </Text>
          </>
        ) : data.linked ? (
          <>
            <EmptyState
              icon="medkit-outline"
              title={t('coach.records.healthForm.emptyTitle')}
              message={t('coach.records.healthForm.emptyBody', { first })}
              action={
                <Button
                  title={t('coach.records.healthForm.message', { first })}
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/chat/[id]', params: { id, name: first } })}
                />
              }
            />
            {doctorOk}
          </>
        ) : (
          <>
            {doctorOk}
            <Text variant="footnote" tone="secondary">
              {t('coach.records.healthForm.notOnApp')}
            </Text>
          </>
        )}
      </ScrollView>

      <DoctorOkSheet
        visible={okOpen}
        clientId={id}
        first={first}
        from={signedDay ?? '2020-01-01'}
        value={data.doctor_ok_on}
        onClose={() => setOkOpen(false)}
        onSaved={(day) => setData((d) => (d ? { ...d, doctor_ok_on: day } : d))}
      />
    </View>
  );
}

// A question and the client's answer. While the question shows in English in a language that is not
// (healthQuestion), the row is marked as English and the answer as the app's language; on the web, lang on a view
// would also lay out what it holds in that language's direction (react-native-web), so both keep the screen's.
function QuestionRow({ question, yes, last }: { question: HealthQuestion; yes: boolean; last: boolean }) {
  const rtl = useRTL();
  const shown = healthQuestion(question.key, question.question);
  const keepDir = shown.english ? ({ dir: rtl ? 'rtl' : 'ltr' } as const) : null;
  const own = (node: ReactNode) =>
    shown.english ? (
      <View {...langProps(locale())} {...keepDir}>
        {node}
      </View>
    ) : (
      node
    );
  const row = (
    <ListRow
      title={shown.text}
      titleLines={0}
      status={yes ? own(<StatusPill tone="warning" label={t('coach.records.healthForm.yes')} />) : undefined}
      trailing={
        !yes
          ? own(
              <Text variant="callout" tone="secondary">
                {t('coach.records.healthForm.no')}
              </Text>,
            )
          : undefined
      }
      last={last}
    />
  );
  return shown.english ? (
    <View {...langProps('en')} {...keepDir}>
      {row}
    </View>
  ) : (
    row
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
}));
