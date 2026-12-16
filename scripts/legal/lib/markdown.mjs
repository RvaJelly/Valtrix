// The Markdown drafts for Ryan and the attorney: the same words as the apps (from the same model), plus the
// legal basis under each clause, the build notes, the Business details box and the acceptance screen's build
// spec. These notes appear only here, never in the apps.
import { countGateWords, curly } from './model.mjs';

// What the apps show in a contact line while BUSINESS.email is empty (legal-document.tsx, ContactLine).
const CONTACT_NULL = 'Voltrix is in private testing. Contact details will be shown here before public launch.';

// Returns { 'terms-of-service.md': text, ... } for out/.
export function renderMarkdown(model) {
  const { json, docs, content } = model;
  const { TERMS_VERSION, TERMS_UPDATED, BUSINESS } = content;
  const ACCEPT_SCREEN = json.ACCEPT_SCREEN;
  const STATUS =
    `> **Final text for attorney review.** Version ${TERMS_VERSION} (${TERMS_UPDATED}). Generated from the same source as legal-content.json and legal-content.ts, so the wording is exactly what the apps show.\n` +
    '>\n' +
    "> Blocks marked **IMPORTANT** are shown in a highlighted box in the app: the terms the Consumer Protection Act s49 says must be drawn to the reader's attention (limits on liability or risk, risks the user accepts, indemnities, facts the user confirms). *Legal basis* lines and **Ryan / build** notes appear only here, not in the app. **SHIPS WITH** means the sentence is true only if that item is in the same release.\n";

  function mdDoc(d, extraTop = '') {
    const lines = [`# ${curly(d.title)}`, '', STATUS, ''];
    if (extraTop) lines.push(extraTop, '');
    for (const p of d.intro) lines.push(curly(p), '');
    for (const b of d.blocks) {
      const isPart = b.key?.startsWith('part');
      lines.push(`${isPart ? '##' : '###'} ${curly(b.title)}`, '');
      const body = [];
      if (b.important) body.push('**IMPORTANT (CPA s49: drawn to attention)**', '');
      for (const p of b.paragraphs ?? []) body.push(curly(p), '');
      for (const p of b.points ?? []) body.push(`- ${curly(p)}`);
      if (b.points?.length) body.push('');
      while (body.length && body[body.length - 1] === '') body.pop();
      if (b.important) lines.push(...body.map((l) => (l ? `> ${l}` : '>')), '');
      else lines.push(...body, '');
      if (b.contact) lines.push('*[Contact line: how to reach us, from Business details; see the box at the top]*', '');
      if (b.basis) lines.push(`*Legal basis:* ${b.basis}`, '');
      if (b.flag) lines.push(`**Ryan / build:** ${b.flag}`, '');
    }
    return lines.join('\n');
  }

  const shown = (v) => (v === null ? 'null' : `"${v}"`);
  // What a contact line shows today, in words.
  const contactToday = BUSINESS.email
    ? [BUSINESS.email, BUSINESS.phone, BUSINESS.website].filter(Boolean).join(', then ') +
      (BUSINESS.phone ? '' : ' (no phone yet)')
    : 'no email yet';
  const businessBox = [
    '> **Business details** (a card at the top of the Terms and in the Privacy Policy, rendered from `BUSINESS`). Filled in on 12 October 2026 from the CIPC registration details Ryan gave; the email and the website were filled in on 16 December 2026, once the getvoltrix.app mailbox and website worked. Still empty: the address (withheld, see its row) and the phone, until Voltrix has a business number.',
    '>',
    '> | Field | In the agreed format? | Value today | Needed before anyone outside the test group sees the gate |',
    '> |---|---|---|---|',
    `> | Full legal name and status | yes (\`name\`) | ${shown(BUSINESS.name)} (renamed from CIPC's number name, K2026807973 (South Africa) (Pty) Ltd, on 12 October 2026; the registration number stays the same) | yes (ECTA s43(1)(a)) |`,
    `> | Registration number | yes (\`registration\`) | ${shown(BUSINESS.registration)} | yes, now that Voltrix is a company (ECTA s43(1)(f)) |`,
    `> | Physical address, also for legal documents | yes (\`address\`) | ${shown(BUSINESS.address)} (withheld since 16 December 2026: the registered office is the owner's home and is never shown; an address for service, filed at CIPC, replaces it before public launch) | yes (ECTA s43(1)(b), (g)) |`,
    `> | Email address | yes (\`email\`) | ${shown(BUSINESS.email)} | yes (ECTA s43(1)(c); Apple 1.2) |`,
    `> | Information Officer | yes (\`informationOfficer\`) | ${shown(BUSINESS.informationOfficer)} | yes (POPIA s55-56) |`,
    `> | Phone number | yes (\`phone\`) | ${shown(BUSINESS.phone)} | yes (ECTA s43(1)(b)) |`,
    `> | Website | yes (\`website\`) | ${shown(BUSINESS.website)} | yes once one exists (ECTA s43(1)(c)) |`,
    '> | Directors and place of registration | **no: add before public launch** | n/a | yes, now that Voltrix is a company (ECTA s43(1)(f)) |',
    '>',
    '> Until the name, address and email are all filled in, the card ends with one line (test builds only). While the name and the email are in and only the address is missing (as now, the address withheld): "Voltrix is in private testing. Our registered address will be shown here before public launch." While the name and the address are in and only the email is missing: "Voltrix is in private testing. Our contact details will be shown here before public launch." Otherwise (the name missing, or the address and the email both missing): "Voltrix is in private testing. Our business and contact details will be shown here before public launch." The details already filled in show above it.',
    '>',
    `> **Contact lines.** Every section that sends people to us (marked *[Contact line]* below; also the Help page and the Privacy Policy) ends with a contact line built from \`BUSINESS\`: the email address as a link, then the phone number and website when they are set. Today: ${contactToday}. While \`email\` is empty it says: "${CONTACT_NULL}" Nothing else needs to change when the phone is filled in.`,
    '>',
    '> The Android workflow writes a warning on a test-group build (so test builds still ship) and refuses a build marked `public` (for people outside the test group) while `name`, `address` or `email` is empty. The repository is public, so test downloads are public too: their links go only to the named test group.',
  ].join('\n');

  const [termsDoc, healthDoc, communityDoc] = docs;

  // Acceptance screen.
  const a = ACCEPT_SCREEN;
  const gateWords = countGateWords(a);
  const accept = [
    '# Acceptance screen and subscription summary',
    '',
    STATUS,
    '',
    '## How it works (build spec)',
    '',
    'The order and behaviour below are part of the legal design: they are what makes the acceptance provable (CPA s49(2)-(5); ECTA s11(3), s13, s15, s20; *Tourvest v Murti* [2026] ZASCA 8 paras 23, 33-34, 62-66).',
    '',
    '1. **Welcome first.** A new install opens on the Welcome screen. "Create your account" (in Voltrix Coach, "Start your 14-day free trial") leads to this screen, then the sign-up form. "Sign in" goes straight to the sign-in form. Nobody can reach the rest of the app, or create an account through the app, without accepting.',
    '2. **Only the person signing up.** A tick made while signed out is kept in memory only, for the sign-up that follows in the same flow, for at most 15 minutes (after that the sign-up form shows this screen again, with a line under the heading: "It’s been more than 15 minutes, so please tick the boxes again."). It is never credited to an existing account at sign-in. After sign-in, any account whose `profiles.terms_version` is older than the current version sees this screen with empty boxes.',
    '3. **Current version from the server.** `public.current_terms_version()` (anon and authenticated) reads the `private.settings` row `terms_version`. A build that knows only an older version shows "Please update {app} to continue" (Android: a link to the latest APK; web: Reload; signed in: Sign out too). If the function is missing (an older database) or the server can\'t be reached, the app uses the version it was built with, so nobody is locked out. Publishing a new version: add it to `private.terms_versions` when the builds that carry it ship (from then on, sign-ups on those builds are recorded), give the notice, then set the settings row on the day it takes effect. A build whose version the server hasn\'t published yet still lets people in: `accept_terms` answers VT001, and the phone keeps the record and sends it once the version is published. Recommended: the server refuses posting, commenting, training requests, health-form saves and booking while the version is out of date.',
    '4. **Boxes start unticked.** The button stays disabled until all three are ticked; under it the app shows "x of 3 ticked", and the decline note sits under the boxes. Until the Health and Safety Notice has been opened, tapping the health box opens it (hint: "Tap to read the Notice. Closing it ticks this box."), and closing the Notice ticks the box: that tap is the assent. After that the box toggles normally. No forced scrolling.',
    '5. **The box is always visible.** The `important` lines sit in the highlighted box above the ticks, never behind a tap (CPA s49(4)(a)). The box heading in the code stays "Read this before you accept".',
    '6. **Read in full:** Terms of Service, Health and Safety Notice, Community Rules, Privacy Policy. Each opens the full text in the app, with its version date at the top.',
    '7. **Signed-in people can leave from here:** "Not your account? Sign out", **Delete my account** (same confirm flow as Settings), and in Voltrix Coach, once billing exists, **Manage subscription** (CPA reg 44(4)(c)(vi): free to dissolve immediately; POPIA s24).',
    `8. **Header:** "Version ${TERMS_UPDATED}" on this screen and at the top of every document; Help says "You accepted the version of ${TERMS_UPDATED} on <date>".`,
    "9. **What is recorded** (server function, server time): version, app, platform, the three boxes, the phone's time. Only a published version is recorded (one listed in `private.terms_versions`, or the current one); any other is refused (VT001), so the records hold real versions only. `hold_terms_proof()` (owner only) keeps a record past the 3-year tidy-up while a complaint, dispute or claim is open. Recommended additions: app version, the documents opened, and the SHA-256 and full text of what was shown, kept with each version's `private.terms_versions` row.",
    '10. **Offline:** an acceptance made offline is kept on the phone and sent when the connection returns (on start, on sign-in and when the app comes back to the front). If the server record has not arrived within 24 hours, this screen shows again until it is sent, with a line under the heading saying why ("You agreed on this phone more than a day ago, but it hasn’t reached us yet. Connect to the internet, then tick the boxes and tap Agree and continue."); if sending fails again, a line above the button says so. At sign-up the server records the acceptance with the new account, and the phone also sends its copy as soon as the account is signed in. Against an older database without `accept_terms`, the phone\'s record stands.',
    "11. **What's changed** (built in Release B): `WHATS_CHANGED` holds a title, 1 to 4 plain lines and `from`, the version it compares with. Someone signed in whose last accepted version is `from` or later, and older than this one, sees it at the top of this screen, under the heading, with the day this version takes effect. A new sign-up never sees it. Each new version writes its own (or leaves `points` empty to show none).",
    '',
    `## Copy (${gateWords} words, about ${Math.round((gateWords / 238) * 60)} seconds to read in full; the bold titles scan in about 15)`,
    '',
    `**Title:** ${a.title}`,
    '',
    `**Lead:** ${a.lead}`,
    '',
    '**Key points**',
    '',
    ...a.keyPoints.map((k) => `- **${k.title}.** ${k.body}`),
    '',
    '**Box: "Read this before you accept"**',
    '',
    ...a.important.map((s) => `- ${s}`),
    '',
    '**Tick boxes (all unticked)**',
    '',
    ...a.checks.map((c) => `- [ ] \`${c.id}\`: ${c.label}`),
    '',
    `**What's changed** (only for people who accepted the version of ${json.WHATS_CHANGED.from} or later)`,
    '',
    `${json.WHATS_CHANGED.title}`,
    '',
    ...json.WHATS_CHANGED.points.map((s) => `- ${s}`),
    '',
    `These changes take effect on ${TERMS_UPDATED}.`,
    '',
    `**Button:** ${a.button}`,
    '',
    `**Decline note:** ${a.declineNote}`,
    '',
    '*Legal basis:* CPA s49(1)-(5) and s58 (risk, liability, indemnity and acknowledgement terms shown conspicuously, before agreement, with an adequate chance to understand; specific assent to the risk of serious injury or death by a separate tick); s48(2)(d)(ii) and *Tourvest* paras 15, 46-48 (a cross-reference to terms elsewhere does not draw them to attention, so the negligence exclusion, the cap, the lost-profits exclusion and the carve-outs are on this screen); s4(4)(b) (no "nothing takes away your rights" line that could cancel them); s5(2)(b) (sole-proprietor trainers are consumers: their own-business, safety, POPIA and indemnity terms are in the box); s39(2) (age); s31 (no pre-ticked boxes); ECTA s11(3), s13(5), s20(d), s22; Google Play UGC (terms accepted before users can post); Apple 1.2.',
    '',
    '## Subscription summary (Voltrix Coach Subscribe screen)',
    '',
    'A short list near the button, with two links under it: "Subscription terms" (Terms Part B) and "Privacy Policy" (Apple 3.1.2 and Schedule 2; Google Play Subscriptions). True for free periods as built on test2: no card, nothing charged, the price shown and agreement asked before any charge.',
    '',
    'Each line says when it applies: **start** lines only for a trainer starting their free trial (they contain the word "trial"), **always** lines for everyone. In code: `SUBSCRIPTION_LINES: { text, when: \'start\' | \'always\' }[]`, plus `SUBSCRIPTION_SUMMARY` (the texts) for the Subscribe screen on main, which hides lines containing "trial" once a trial has ended. **Merge note (test2), a release gate:** don\'t release this branch without the test2 merge, because this branch\'s Subscribe screen still shows the card-payment wording ("No charge until <date>, then $50 a month until you cancel"). `git merge-tree` shows four conflicts: (1) `subscribe-view.tsx`: take test2\'s screen and render `SUBSCRIPTION_LINES` there, the `start` lines only while `mode === \'start\'` and the `always` lines in every mode, with the "Subscription terms" (Terms Part B; section 47 is the subscription) and "Privacy Policy" links; (2) Coach `(auth)/sign-up.tsx`: keep both this branch\'s TermsGate, ticks and `rememberSignUp` (still only when `identities.length` shows a new account) and test2\'s "You already have an account" screen; (3) Coach `lib/files.ts`: both sides add `progress-photos`, take either; (4) Voltrix `settings/index.tsx`: keep both sides\' rows.',
    '',
    'When card payments open, a new version adds the plan name, the line "No charge until <date>, then <price> a month until you cancel", and a final confirm step with a way to go back (ECTA s43(2), s20(e)).',
    '',
    ...json.SUBSCRIPTION_LINES.map((l) => `- **${l.when}:** ${l.text}`),
    '',
    '*Legal basis:* ECTA s43(1)(i), (k), (n), (q), (r), s43(2), s44; CPA s31 (no charge without positive agreement; price changes only with agreement), s34 (free offer), s41, s50(2)(b), reg 44(3)(h); Google Play Subscriptions policy; Apple 3.1.2 and Schedule 2.',
    '',
    '**Ryan / build:** the 7-day refund needs a refund route (Play Console refunds; direct refunds for Apple and Paystack). Remove "get paid" and "Cancel in a few taps" from the paywall, and use a rand price in `PRICE_LABEL`.',
    '',
  ].join('\n');

  // The Privacy Policy: the words from the app format (json.PRIVACY), the notes from the model's privacy (with
  // their references resolved). A note on one point sits under it, indented.
  const P = json.PRIVACY;
  const notes = (o, indent = '') => {
    const lines = [];
    if (o.basis) lines.push(`${indent}*Legal basis:* ${o.basis}`);
    if (o.flag) lines.push(`${indent}**Ryan / build:** ${o.flag}`);
    return lines;
  };
  const R = P.responsible;
  const fill = (sentence) =>
    sentence
      .split('{name}')
      .join(BUSINESS.name ?? 'Voltrix')
      .split('{registration}')
      .join(BUSINESS.registration ?? '')
      .split('{address}')
      .join(BUSINESS.address ?? '')
      .split('{informationOfficer}')
      .join(BUSINESS.informationOfficer ?? '');
  const who = [
    BUSINESS.registration ? R.whoRegistered : R.who,
    BUSINESS.address ? R.address : null,
    BUSINESS.informationOfficer ? R.officer : null,
  ]
    .filter((x) => x !== null)
    .map(fill)
    .join(' ');
  const privacyLines = [
    `# ${P.title}`,
    '',
    STATUS.trimEnd(),
    '>',
    `> The Privacy Policy isn't ticked on the acceptance screen: the screen, sign-up, Settings and Help link to it, and the website shows the same words. It shows the version line of the Terms ("Version ${TERMS_UPDATED}") and the Business details card (see the box at the top of terms-of-service.md). A change that matters to people is announced in the app before it takes effect (its last section); scripts/legal/README.md says when a change needs a new version.`,
    '',
    ...P.intro.flatMap((x) => [x, '']),
    '*[Version line, then the Business details card]*',
    '',
  ];
  P.sections.forEach((section, i) => {
    const from = model.privacy.sections[i];
    privacyLines.push(`### ${section.title}`, '');
    if (section.intro) privacyLines.push(section.intro, '');
    section.points.forEach((x, j) => {
      privacyLines.push(`- ${x}`);
      const point = from.points[j];
      if (typeof point !== 'string') privacyLines.push(...notes(point, '  - '));
    });
    privacyLines.push('');
    for (const line of section.after ?? []) privacyLines.push(line, '');
    if (section.contact) {
      privacyLines.push('*[Contact line: how to reach us, from Business details; see the box at the top]*', '');
    }
    const sectionNotes = notes(from);
    if (sectionNotes.length) privacyLines.push(...sectionNotes.flatMap((l) => [l, '']));
  });
  privacyLines.push(
    `### ${R.title}`,
    '',
    who,
    '',
    R.ask,
    '',
    '*[Contact line: how to reach us, from Business details; see the box at the top]*',
    '',
    R.trainers,
    '',
    R.regulator,
    '',
    ...R.regulatorLines.map((x) => `- ${x}`),
    '',
    "**Ryan / build:** the first paragraph is built from `BUSINESS` with these sentences, leaving out a sentence whose detail is empty (without a name it says Voltrix). The Information Regulator's details each show on their own line, a size smaller.",
    '',
    ...[R.who, R.whoRegistered, R.address, R.officer].map((x) => `- ${x}`),
    '',
    '### Our other documents',
    '',
    '*[Links to the Terms of Service, the Health and Safety Notice and the Community Rules]*',
    '',
  );

  const out = {
    'terms-of-service.md': mdDoc(termsDoc, businessBox),
    'health-and-safety.md': mdDoc(healthDoc),
    'community-rules.md': mdDoc(communityDoc),
    'acceptance-screen.md': accept,
    'privacy-policy.md': privacyLines.join('\n'),
  };
  // The attorney's notes follow the same rule as the app text: no em dash (lib/model.mjs checks the app text).
  for (const [name, text] of Object.entries(out)) {
    const line = text.split('\n').findIndex((l) => l.includes('—'));
    if (line >= 0) {
      throw new Error(`legal text: an em dash in ${name}, line ${line + 1} (use a comma, a colon or two sentences)`);
    }
  }
  return out;
}
