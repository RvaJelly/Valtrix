// WhatsApp invites: turning a typed phone number into the digits wa.me wants (lib/phone.ts), and the message a
// trainer sends a client so they get the app and connect, in the language the trainer picks for it (its peek
// messages, design-worldwide 9.2).
import type { Dir, Peek } from '@/i18n/runtime';
import { fmt } from '@/i18n/runtime';
import type { AppStatus } from '@/lib/clients';
import { whatsappNumber } from '@/lib/phone';

// The Voltrix app for Android, always the newest build, and roughly how big it is in megabytes (78.6 MB in October
// 2026), so a client on prepaid data can wait for Wi-Fi.
export const ANDROID_APK = 'https://github.com/RvaJelly/valtrix/releases/latest/download/voltrix.apk';
export const ANDROID_APK_MB = 80;
// Set when an iPhone build exists; the message then links it.
export const IPHONE_LINK: string | null = null;

// Countries and their calling codes, South Africa first. `name` is the country's name in the app language.
type CallingCode = { readonly country: string; readonly name: string; readonly code: string };

const calling = ({ country, code }: { country: string; code: string }): CallingCode => ({
  country,
  code,
  get name() {
    return fmt().regionName(country);
  },
});

export const CALLING_CODES: readonly CallingCode[] = [
  { country: 'ZA', code: '27' },
  { country: 'NA', code: '264' },
  { country: 'BW', code: '267' },
  { country: 'ZW', code: '263' },
  { country: 'LS', code: '266' },
  { country: 'SZ', code: '268' },
  { country: 'MZ', code: '258' },
  { country: 'ZM', code: '260' },
  { country: 'KE', code: '254' },
  { country: 'NG', code: '234' },
  { country: 'GB', code: '44' },
  { country: 'IE', code: '353' },
  { country: 'US', code: '1' },
  { country: 'CA', code: '1' },
  { country: 'AU', code: '61' },
  { country: 'NZ', code: '64' },
  { country: 'AE', code: '971' },
  { country: 'DE', code: '49' },
  { country: 'NL', code: '31' },
  { country: 'PT', code: '351' },
].map(calling);

export function countryOf(country: string) {
  return CALLING_CODES.find((c) => c.country === country) ?? CALLING_CODES[0];
}

// The digits for a wa.me link ("27825550101"), or null when the number can't be one (lib/phone.ts). A number without
// its country code is taken to be from the trainer's country. With null the invite sheet asks for a number, or
// WhatsApp asks who to send it to.
export function waNumber(phone: string | null, country: string): string | null {
  return whatsappNumber(phone, country);
}

// Opens a chat with the number, or lets WhatsApp ask who to send it to.
export function waLink(number: string | null, text: string): string {
  return `https://wa.me/${number ?? ''}?text=${encodeURIComponent(text)}`;
}

// A plain chat with no message.
export function waChat(number: string): string {
  return `https://wa.me/${number}`;
}

export type InviteMessage = {
  // The client's first name.
  first: string;
  // The trainer's first name (null when the account has none), and their business when it isn't just their own name.
  trainerFirst: string | null;
  business: string | null;
  // The code as the database gives it (8 characters).
  code: string;
  // The email on the client, if any.
  email: string | null;
  status: AppStatus;
  // Where invite links start, "https://getvoltrix.app/i/" (config/links.js, INVITE_BASE), once the invite page is
  // live; null until then, and the message keeps the download links and the code.
  inviteBase?: string | null;
};

// The words of the message's language: its peek messages (runtime's peek(), design-worldwide 1.12), and its direction.
export type InviteWords = Peek;

// How long a shared invite code works (the database's rule; INVITE_DAYS in lib/clients.ts).
const CODE_DAYS = 30;

// "K7QM-2XJ9" (the same as formatCode in lib/invite-code).
function shown(code: string) {
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4, 8)}` : clean;
}

// Where invite links start, when it is one: an https address ending in /i/ ("https://getvoltrix.app/i/").
export function inviteBaseOf(base: unknown): string | null {
  const start = typeof base === 'string' ? base.trim() : '';
  return /^https:\/\/[a-z0-9.-]+\/i\/$/i.test(start) ? start : null;
}

// The trainer's invite link, "https://getvoltrix.app/i/K7QM2XJ9?l=zu" (the code without its dash, and the message's
// language for the invite page and the client app to suggest, design-worldwide 9.2), or null without a usable start
// or code.
export function inviteLink(base: unknown, code: string, language?: string | null): string | null {
  const start = inviteBaseOf(base);
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!start || clean.length !== 8) return null;
  return language ? `${start}${clean}?l=${encodeURIComponent(language)}` : `${start}${clean}`;
}

// Text already rendered with its isolation marks, as it leaves the app: kept only for the invite sheet
// (components/invite-sheet.tsx), which turns the preview into the message with it; the message itself is
// inviteMessage(), written with the words' plain (t.plain's rule, design-worldwide 1.7). It goes once the sheet calls
// inviteMessage().
export function plainText(text: string, dir: Dir): string {
  const held = text.replace(/\u2066([^\u2066-\u2069]*)\u2069/g, (_, inner: string) =>
    dir === 'rtl' && inner ? `\u200e${inner}\u200e` : inner,
  );
  return held.replace(/[\u2066-\u2069]/g, '');
}

// The message for the client as the invite sheet shows it, in plain words with curly apostrophes, no emoji and no
// exclamation marks, in the language of `words`, its names and values isolated as on any screen (design-worldwide
// 1.7). Built from what is on screen when the trainer presses the button. With an invite link, one tap gets the app and
// opens the invite (the invite page, getvoltrix.app/i/...); the code stays in it for anyone who has to type it.
export function invitePreview(words: InviteWords, input: InviteMessage): string {
  return written(words, input, 'shown');
}

// The message as it leaves the app (WhatsApp, the clipboard, the share sheet): the preview's words with the words'
// plain (design-worldwide 1.7), so no isolation marks, and in a right-to-left language each left-to-right value (a link,
// the code, an email) held in place with LRM on both sides.
export function inviteMessage(words: InviteWords, input: InviteMessage): string {
  return written(words, input, 'plain');
}

function written(
  words: InviteWords,
  { first, trainerFirst, business, code, email, status, inviteBase }: InviteMessage,
  as: 'shown' | 'plain',
): string {
  // The words' t as the sheet shows the message, or their plain as it leaves the app.
  const t = as === 'plain' ? words.plain : words.t;
  const trainer = trainerFirst?.trim() || null;
  const from =
    trainer && business && business.trim() && business.trim().toLowerCase() !== trainer.toLowerCase();
  // The first sentence, in the trainer's voice, opens each of the three messages (one message each, never a piece):
  // `from` picks it, with the trainer's name and business, the name alone, or "your trainer".
  const named = trainer ?? '';
  const company = from ? business!.trim() : '';
  const formatted = shown(code);
  // The invite page and the client app suggest the message's language; a pseudo-language is for testing only.
  const language = /-X[AB]$/.test(words.locale) ? null : words.locale;
  const link = inviteLink(inviteBase, code, language);
  // Someone who has Voltrix already (invited with their account's email, or who declined or left before)
  // only needs to open it: no download or sign-up steps.
  const again = status === 'declined' || status === 'left';
  let text: string;
  if ((status === 'invited' && email) || again) {
    text = t('coach.clients.invite.message.accept', {
      from: from ? 'business' : trainer ? 'named' : 'unknown',
      first,
      trainer: named,
      business: company,
      again: again ? 'yes' : 'no',
      by: link ? 'link' : 'code',
      link: link ?? '',
      code: formatted,
    });
  } else if (link) {
    text = t('coach.clients.invite.message.link', {
      from: from ? 'business' : trainer ? 'named' : 'unknown',
      first,
      trainer: named,
      business: company,
      link,
      code: formatted,
      days: CODE_DAYS,
    });
  } else {
    // An email with no Voltrix account yet can also take the invite by signing up with it. Without an email on the
    // client, the message says signing up takes one (a client known by phone may not expect it).
    text = t('coach.clients.invite.message.download', {
      from: from ? 'business' : trainer ? 'named' : 'unknown',
      first,
      trainer: named,
      business: company,
      size: ANDROID_APK_MB,
      apk: ANDROID_APK,
      iphone: IPHONE_LINK ? 'link' : 'none',
      iphoneLink: IPHONE_LINK ?? '',
      connect: email && status === 'not_on_app' ? 'signUp' : email ? 'confirm' : 'none',
      email: email ?? '',
      code: formatted,
      days: CODE_DAYS,
    });
  }
  return text;
}
