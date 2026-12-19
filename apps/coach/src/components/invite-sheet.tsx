import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useEffect, useEffectEvent, useState } from 'react';
import { Linking, Platform, Share, View } from 'react-native';

import { LanguageList } from '@/components/language-list';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Card, Group, ListRow, Notice, Skeleton, Text, TextField, TextLink } from '@/components/ui';
import { Colors, Spacing, themed } from '@/constants/theme';
import { fmt, langProps, languageName, locale, peek, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { connectedRefusal, INVITE_DAYS, inviteAgain, type AppStatus } from '@/lib/clients';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { formatCode } from '@/lib/invite-code';
import { askForPush } from '@/lib/push';
import { callRpc } from '@/lib/rpc';
import { supabase } from '@/lib/supabase';
import { inviteBaseOf, inviteMessage, invitePreview, waLink, waNumber, type InviteMessage, type InviteWords } from '@/lib/whatsapp';

// Where invite links start once the invite page is live (config/links.js, INVITE_BASE); until then null, and the
// message keeps the download links and the code.
const INVITE_BASE = inviteBaseOf(Constants.expoConfig?.extra?.inviteBase);

// The example in the empty number field: a South African mobile number, written as it is there, in every country
// (lib/phone.ts has no example numbers by country).
const EXAMPLE_NUMBER = '082 555 0101';

export type InviteClient = {
  id: string;
  first_name: string;
  email: string | null;
  phone: string | null;
  app_status: AppStatus;
};

// Opens a link outside the app straight from the button press: a browser only lets a new tab open
// before anything is awaited.
export function openOutside(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url).catch(() => {});
}

// Invite a client on WhatsApp: a ready message with the app and an 8-character code they enter in
// Voltrix. Getting the code changes nothing, so opening and closing the sheet does nothing; the
// invite counts as sent once the trainer opens WhatsApp, copies the message or shares it.
// `added` is the version shown right after adding the client.
export function InviteSheet({
  client,
  added,
  onClose,
  onShared,
  onConnected,
}: {
  client: InviteClient | null;
  added?: boolean;
  onClose: () => void;
  // The invite went out (the page can show "Invite sent").
  onShared?: () => void;
  // The client turned out to be connected already: the page loads again.
  onConnected?: () => void;
}) {
  // The sheet keeps showing its client while it slides away.
  const [shown, setShown] = useState(client);
  if (client && client !== shown) setShown(client);
  return (
    <Sheet
      visible={!!client}
      onClose={onClose}
      title={
        shown
          ? t(added ? 'coach.clients.invite.added' : 'coach.clients.invite.title', { first: shown.first_name })
          : undefined
      }>
      {shown ? (
        <InviteBody
          key={shown.id}
          client={shown}
          added={added}
          visible={!!client}
          onClose={onClose}
          onShared={onShared}
          onConnected={onConnected}
        />
      ) : null}
    </Sheet>
  );
}

function InviteBody({
  client,
  added,
  visible,
  onClose,
  onShared,
  onConnected,
}: {
  client: InviteClient;
  added?: boolean;
  visible: boolean;
  onClose: () => void;
  onShared?: () => void;
  onConnected?: () => void;
}) {
  const toast = useToast();
  const { profile } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [typed, setTyped] = useState('');
  const [asking, setAsking] = useState(false);
  // The message's language (design-worldwide 9.2): the app language at first, or another the trainer picks for this
  // client, and its words (its peek messages; English when that language has none).
  const [language, setLanguage] = useState(locale);
  const [words, setWords] = useState<InviteWords | null>(null);
  const [choosing, setChoosing] = useState(false);
  const connected = useEffectEvent(() => {
    onClose();
    onConnected?.();
  });

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    callRpc<string>('invite_code', { p_client: client.id }).then(
      (answer) => {
        if (!alive) return;
        if (answer.missing) setError(t('coach.clients.invite.notReady'));
        else setCode(answer.data);
      },
      (e) => {
        if (!alive) return;
        // Connected already, by the refusal's key: the page loads again.
        if (connectedRefusal(e)) return connected();
        setError(plainError(e, t('coach.clients.invite.failed')));
      },
    );
    return () => {
      alive = false;
    };
  }, [client.id, attempt, visible]);

  useEffect(() => {
    let alive = true;
    peek(language)
      .then((p) => p ?? peek('en'))
      .then((p) => {
        if (alive) setWords(p);
      });
    return () => {
      alive = false;
    };
  }, [language]);

  const trainerFirst = profile?.full_name?.trim().split(/\s+/)[0] || profile?.business_name?.trim() || null;
  const country = profile?.country ?? 'ZA';
  // As shown, with its names isolated; what leaves the app is the same message written plain (inviteMessage).
  const input: InviteMessage | null = code
    ? {
        first: client.first_name,
        trainerFirst,
        business: profile?.business_name ?? null,
        code,
        email: client.email,
        status: client.app_status,
        inviteBase: INVITE_BASE,
      }
    : null;
  const preview = input && words ? invitePreview(words, input) : '';
  const message = input && words ? inviteMessage(words, input) : '';
  const savedPhone = client.phone?.trim() || null;
  const phone = savedPhone ?? (typed.trim() || null);
  const digits = waNumber(phone, country);
  const notWhatsApp = !!phone && !digits;
  const askAgain = (client.app_status === 'declined' || client.app_status === 'left') && !!client.email;

  // Counts the invite as sent, in the background.
  function shared() {
    // Just shared an invite: the moment hearing that they joined makes sense.
    askForPush('invite');
    callRpc('invite_shared', { p_client: client.id }).then(
      () => onShared?.(),
      () => {},
    );
  }

  function openWhatsApp() {
    // Only once the message is written (its language's words can arrive after the code).
    if (!message || notWhatsApp) return;
    // Opened first, before anything else (a browser only allows it straight away).
    openOutside(waLink(digits, message));
    shared();
    if (!savedPhone && typed.trim()) {
      supabase
        .from('clients')
        .update({ phone: typed.trim().slice(0, 30) })
        .eq('id', client.id)
        .then(({ error }) => {
          if (error) {
            toast(t('coach.clients.invite.numberNotSaved', { first: client.first_name, sentence: plainError(error) }));
          }
        });
    }
    onClose();
    toast(t('coach.clients.invite.opened'));
  }

  async function copy() {
    if (!message) return;
    haptic.tap();
    await Clipboard.setStringAsync(message);
    shared();
    toast(t('coach.clients.invite.copied'));
  }

  async function share() {
    if (!message) return;
    try {
      const result = await Share.share({ message });
      if (result.action === Share.sharedAction) shared();
    } catch {
      // Closed without sharing.
    }
  }

  async function showOnHome() {
    setAsking(true);
    try {
      await inviteAgain(client.id);
      haptic.success();
      onShared?.();
      onClose();
      toast(t('coach.clients.invite.sentHome', { first: client.first_name }));
    } catch (e) {
      toast(plainError(e, t('coach.clients.invite.sendFailed')));
    }
    setAsking(false);
  }

  if (error) {
    return (
      <View testID="invite-sheet" style={{ gap: Spacing.three }}>
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.clients.invite.tryAgain'),
            onPress: () => {
              setError(null);
              setAttempt((a) => a + 1);
            },
          }}>
          {error}
        </Notice>
        {added ? <Button title={t('coach.clients.invite.notNow')} variant="ghost" onPress={onClose} /> : null}
      </View>
    );
  }

  // Picking the message's language: the list in place of the message, until one is picked.
  if (choosing) {
    return (
      <View testID="invite-languages" style={{ gap: Spacing.three }}>
        <LanguageList
          selected={language}
          suggested={[...new Set([locale(), 'en'])]}
          onSelect={(code) => {
            setLanguage(code);
            setChoosing(false);
          }}
        />
        <Button title={t('coach.clients.invite.language.done')} variant="ghost" onPress={() => setChoosing(false)} />
      </View>
    );
  }

  return (
    <View testID="invite-sheet" style={{ gap: Spacing.three }}>
      <Text variant="callout" tone="secondary">
        {t('coach.clients.invite.intro', { by: INVITE_BASE ? 'link' : 'code', first: client.first_name })}
      </Text>
      <Group style={{ backgroundColor: Colors.tint }}>
        <ListRow
          title={t('coach.clients.invite.language.label')}
          subtitle={languageName(language)}
          onPress={() => setChoosing(true)}
          compact
          last
          testID="invite-language"
        />
      </Group>
      <Card style={styles.message}>
        {message && words ? (
          // In the message's language and its direction (design-worldwide 2.2), which may differ from the app's: only
          // the preview takes them, not the sheet around it.
          <Text
            testID="invite-message"
            variant="callout"
            selectable
            {...langProps(words.locale)}
            {...(Platform.OS === 'web' ? ({ dir: words.dir } as object) : null)}
            style={Platform.OS === 'web' ? null : { writingDirection: words.dir }}>
            {preview}
          </Text>
        ) : (
          <View accessible accessibilityLabel={t('coach.clients.invite.loading')} style={{ gap: Spacing.two }}>
            <Skeleton width="90%" height={12} radius={6} />
            <Skeleton width="100%" height={12} radius={6} />
            <Skeleton width="80%" height={12} radius={6} />
            <Skeleton width="60%" height={12} radius={6} />
          </View>
        )}
      </Card>
      {savedPhone ? null : (
        <TextField
          label={t('coach.clients.invite.number.label')}
          optional
          value={typed}
          onChangeText={setTyped}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder={t('coach.clients.invite.number.placeholder', { number: EXAMPLE_NUMBER })}
          maxLength={30}
          error={
            notWhatsApp ? t('coach.clients.invite.number.bad', { country: fmt().regionName(country) }) : null
          }
          testID="invite-number"
        />
      )}
      {!phone ? (
        <Text variant="footnote" tone="secondary">
          {t('coach.clients.invite.askWho')}
        </Text>
      ) : null}
      <View style={{ gap: Spacing.tight }}>
        <Button
          title={t('coach.clients.invite.open')}
          icon="logo-whatsapp"
          onPress={openWhatsApp}
          disabled={!message || notWhatsApp}
          testID="invite-open"
        />
        <Button
          title={t('coach.clients.invite.copy')}
          variant="secondary"
          onPress={copy}
          disabled={!message}
          testID="invite-copy"
        />
        {Platform.OS === 'web' ? null : (
          <Button
            title={t('coach.clients.invite.share')}
            variant="ghost"
            icon="share-outline"
            onPress={share}
            disabled={!message}
            testID="invite-share"
          />
        )}
        {askAgain ? (
          <TextLink
            label={asking ? t('coach.clients.invite.sending') : t('coach.clients.invite.home')}
            onPress={() => {
              if (!asking) showOnHome();
            }}
            testID="invite-home"
          />
        ) : null}
        {added ? <Button title={t('coach.clients.invite.notNow')} variant="ghost" onPress={onClose} /> : null}
      </View>
      {code ? (
        <Text variant="footnote" tone="secondary">
          {t('coach.clients.invite.code', { code: formatCode(code), days: INVITE_DAYS })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  message: {
    backgroundColor: Colors.tint,
  },
}));
