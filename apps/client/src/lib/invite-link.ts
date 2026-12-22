// A trainer's invite link, getvoltrix.app/i/K7QM2XJ9, read the same way wherever it reaches the app: the link
// itself (a phone opening it, or Voltrix on the web at /i/K7QM2XJ9), the Play Store's install referrer after an
// install from the invite page, or text pasted on Welcome or Home. Only the code and the language the trainer's
// message was written in are kept. No runtime imports beyond the code rules, so it can be checked on its own.

import type { Key } from '@/i18n/runtime';
import { codeFromLink } from '@/lib/invite-code';

// As long as an invite code lasts (invite_by_code: 30 days). A code kept for longer is dropped.
export const INVITE_DAYS = 30;

// What Welcome and Home say after a link whose code is cut short or mistyped (the invite page's own words), as a key.
export const BROKEN_INVITE: Key = 'client.start.invite.broken';

export type InviteFrom = 'link' | 'referrer' | 'paste';

// An invite waiting for the person to be signed in, kept across sign-up, the email link and the Terms.
export type PendingInvite = {
  code: string;
  // When it arrived (ms).
  at: number;
  // The invite page's language (?l=af), when the trainer's message named one; for the language picker.
  lang: string | null;
  from: InviteFrom;
};

// What a link holds: an invite, a link that looks like an invite but whose code is cut short or mistyped
// ("broken"), or nothing to do with invites (null).
export type LinkInvite = { kind: 'invite'; code: string; lang: string | null } | { kind: 'broken' } | null;

const SITE_HOST = /^(?:www\.)?getvoltrix\.app$/i;

// A language tag as the invite page writes it (en, af, pt-BR, zh-Hant), as written; else null.
export function languageOf(value: string | null | undefined): string | null {
  const tag = String(value ?? '').trim();
  return /^[a-z]{2,3}(-[a-z0-9]{1,8}){0,3}$/i.test(tag) ? tag : null;
}

// The part after /i/ and the ?l= value, as Expo Router hands them to app/i/[...code].tsx
// (every part after /i/; only the first is the code).
export function inviteFromParts(
  part: string | string[] | null | undefined,
  lang?: string | string[] | null,
): LinkInvite {
  const first = Array.isArray(part) ? part[0] : part;
  const code = codeFromLink(first);
  if (!code) return { kind: 'broken' };
  return { kind: 'invite', code, lang: languageOf(Array.isArray(lang) ? lang[0] : lang) };
}

function queryValue(query: string, name: string): string | null {
  for (const pair of query.replace(/^[?#]/, '').split('&')) {
    const at = pair.indexOf('=');
    const key = at < 0 ? pair : pair.slice(0, at);
    if (key !== name) continue;
    try {
      return decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' '));
    } catch {
      return null;
    }
  }
  return null;
}

// A whole address a phone opens: https://getvoltrix.app/i/K7QM2XJ9?l=af (also with www., any case) or
// voltrix://i/K7QM2XJ9. Anything else, like a sign-in link from an email (voltrix://?token_hash=...), is null.
export function inviteFromUrl(url: string | null | undefined): LinkInvite {
  const text = String(url ?? '').trim();
  const m = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)(\?[^#]*)?/i.exec(text);
  if (!m) return null;
  const scheme = m[1].toLowerCase();
  const host = m[2];
  let path = m[3];
  if (scheme === 'voltrix') {
    // voltrix://i/K7QM2XJ9 puts "i" where a website's name goes; voltrix:///i/K7QM2XJ9 doesn't.
    path = host ? `/${host}${path}` : path;
  } else if (!((scheme === 'https' || scheme === 'http') && SITE_HOST.test(host))) {
    return null;
  }
  const at = /^\/i(?:\/|$)/i.exec(path);
  if (!at) return null;
  return inviteFromParts(path.slice(at[0].length).split('/')[0], queryValue(m[4] ?? '', 'l'));
}

// The Play Store's install referrer after an install from the invite page: "invite=K7QM2XJ9&l=af" (see
// playLink in site/src/invite.js). Play hands it back as written, though some installs pass it still encoded
// once more ("invite%3DK7QM2XJ9%26l%3Daf"). An install from anywhere else (utm_source=google-play,
// utm_medium=organic) or a referrer with a broken code is null: there's nothing to show for it.
export function inviteFromReferrer(referrer: string | null | undefined): { code: string; lang: string | null } | null {
  let text = String(referrer ?? '').trim();
  if (!text) return null;
  if (!/(?:^|&)invite=/.test(text) && /invite%3D/i.test(text)) {
    try {
      text = decodeURIComponent(text);
    } catch {
      return null;
    }
  }
  const code = codeFromLink(queryValue(text, 'invite'));
  if (!code) return null;
  return { code, lang: languageOf(queryValue(text, 'l')) };
}

// A pending invite as kept on the phone (JSON), or null when there is none, it isn't one, or it is older
// than an invite code lasts.
export function readPending(raw: string | null | undefined, now: number): PendingInvite | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const code = typeof v.code === 'string' ? codeFromLink(v.code) : null;
  const at = typeof v.at === 'number' && Number.isFinite(v.at) ? v.at : null;
  if (!code || at === null) return null;
  if (at > now + 24 * 60 * 60 * 1000 || now - at > INVITE_DAYS * 24 * 60 * 60 * 1000) return null;
  const from: InviteFrom = v.from === 'referrer' || v.from === 'paste' ? v.from : 'link';
  return { code, at, lang: languageOf(typeof v.lang === 'string' ? v.lang : null), from };
}
