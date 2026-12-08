// The emails the hook writes in English, for every kind, mode and shape of call: recorded from handler.ts as it
// was before Release C (the commit before PLAN.md V2), so the English tests hold the localized hook to today's
// words, HTML and plain text, byte for byte (docs/worldwide/DESIGN.md 7.3). handler.test.ts reads
// golden-english.json; this writes it, and with --check says whether it still matches.
//   node supabase/functions/send-email/golden-english.mjs [--check]
// The cases are shared with handler.test.ts through goldenCases().
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const URL_ = 'https://project.supabase.example';
const ME = 'tess@example.test';
const NEW = 'tess.new@example.test';
const CODE = '12345678';
const CODE_NEW = '87654321';
const HASH = 'hash-made-up-aaaaaaaaaaaaaaaa';
const HASH_NEW = 'hash-made-up-bbbbbbbbbbbbbbbb';
const REDIRECT = 'voltrixcoach://';

export const GOLDEN_URL = URL_;

// Every kind the hook knows, a few it doesn't, with and without a code or a link, and addresses and links the
// HTML must escape.
export function goldenCases() {
  const data = (kind, extra = {}) => ({
    email_action_type: kind,
    token: CODE,
    token_hash: HASH,
    redirect_to: REDIRECT,
    token_new: '',
    token_hash_new: '',
    ...extra,
  });
  const cases = [];
  for (const kind of ['signup', 'recovery', 'magiclink', 'email', 'invite', 'reauthentication', 'new_kind', 'password_changed_notification']) {
    cases.push([kind, { user: { email: ME }, email_data: data(kind) }]);
    cases.push([`${kind}, no code`, { user: { email: ME }, email_data: data(kind, { token: '' }) }]);
    cases.push([`${kind}, no link`, { user: { email: ME }, email_data: data(kind, { token_hash: '' }) }]);
    cases.push([`${kind}, no redirect`, { user: { email: ME }, email_data: data(kind, { redirect_to: '' }) }]);
  }
  cases.push(['email_change, secure', { user: { email: ME, new_email: NEW }, email_data: data('email_change', { token_new: CODE_NEW, token_hash_new: HASH_NEW }) }]);
  cases.push(['email_change, single', { user: { email: ME, new_email: NEW }, email_data: data('email_change') }]);
  cases.push(['email_change, odd address', { user: { email: ME, new_email: "o'brien&co@example.test" }, email_data: data('email_change', { token_new: CODE_NEW, token_hash_new: HASH_NEW }) }]);
  cases.push(['email_change, no new address', { user: { email: ME }, email_data: data('email_change') }]);
  cases.push(['signup, escaped link', { user: { email: ME }, email_data: data('signup', { token_hash: 'x"&<y>', redirect_to: 'https://a.example/?q="<b>"' }) }]);
  cases.push(['signup, not an address', { user: { email: 'not an address' }, email_data: data('signup') }]);
  cases.push(['signup, short code', { user: { email: ME }, email_data: data('signup', { token: '123' }) }]);
  return cases;
}

// One call's emails as kept in the golden: the address, the subject and the plain text as they are, the HTML as its
// SHA-256 (the same for every language but its words, so the text shows the words and the hash holds the rest).
// The html tag's dir="ltr", which Release C adds beside lang, is left out first: English is otherwise unchanged.
export function kept(result) {
  if (!result || !('emails' in result)) return result;
  return {
    emails: result.emails.map((m) => ({
      to: m.to,
      subject: m.subject,
      text: m.text,
      html: createHash('sha256').update(m.html.replace('<html lang="en" dir="ltr">', '<html lang="en">')).digest('hex'),
    })),
  };
}

export function record(emailsFor) {
  const out = [];
  for (const [name, payload] of goldenCases()) {
    for (const mode of ['link', 'both', 'code']) out.push({ case: name, mode, result: kept(emailsFor(payload, mode, URL_)) });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { emailsFor } = await import('./handler.ts');
  const file = new URL('./golden-english.json', import.meta.url);
  const now = JSON.stringify(record(emailsFor), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    const same = readFileSync(file, 'utf8') === now;
    console.log(same ? 'golden-english.json: the same' : 'golden-english.json: different');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, now);
  console.log('golden-english.json written');
}
