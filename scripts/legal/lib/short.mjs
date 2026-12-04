// The short legal texts as an English catalogue for translators (design-worldwide 8.2): i18n/en/legal/short.json,
// keys legal.short.<id>, one stable id per string, made from the same model as legal-content.ts, so each text is
// the same string the apps show from legal-content.ts (tests/short.test.mjs holds that):
//
// - the acceptance screen (ACCEPT_SCREEN): accept.title, accept.lead, accept.point<n>.title and .body,
//   accept.important<n>, accept.check.<age|terms|health>, accept.button, accept.declineNote;
// - What's changed (WHATS_CHANGED): whatsChanged.title, whatsChanged.point<n>;
// - the Voltrix Coach Subscribe screen's lines (SUBSCRIPTION_LINES): subscription.<name>, named below;
// - the Community Rules' short version: community.rule<n>, and community.line, the last paragraph of the Rules'
//   introduction as the apps show it beside the short version (without its pointer to a section the short version
//   doesn't show).
//
// A translation records the English it was made from, so a change to one of these texts in content/ makes the
// translations of that text stale (DESIGN 1.4). An id stays with its place: a reordered list gives the new order's
// texts to the old ids, which the same check finds.
//
// legal-content.ts and scripts/legal/out are not touched by this file; build.mjs writes and checks short.json
// beside them.

export const SHORT_FILE = 'i18n/en/legal/short.json';

// SUBSCRIPTION_LINES, in their order. A line added or taken out needs this list changed with it.
export const SUBSCRIPTION_IDS = ['trialStart', 'freeUntilPayments', 'noAutomaticCharge', 'cancel', 'noCommission', 'agreePartB'];

const LEGAL =
  'Legal text: a summary of the binding English, shown with the English one tap away. Keep the meaning exact; add or leave out nothing.';

// The last introduction paragraph of the Community Rules without a closing "(see <section>)" pointer.
export function communityLine(doc) {
  const last = doc.intro.at(-1);
  if (typeof last !== 'string' || !last) throw new Error('legal text: the Community Rules have no introduction to take the short line from');
  return last.replace(/ \(see [^()]*\)(?=\.$)/, '');
}

// Each short text: { id, text, note, fit, args? }, in catalogue order.
export function shortEntries(json) {
  const out = [];
  const add = (id, text, note, fit) => {
    const entry = { id, text, note: `${note} ${LEGAL}`, fit };
    if (text.includes('{app}')) {
      entry.args = { app: 'ltr' };
      entry.note += ' {app} is the name of the app: Voltrix or Voltrix Coach.';
    }
    out.push(entry);
  };
  const A = json.ACCEPT_SCREEN;
  const where = 'the acceptance screen (shown before someone creates an account, and when the Terms change)';
  add('accept.title', A.title, `Heading of ${where}.`, 'header');
  add('accept.lead', A.lead, 'Under the heading of the acceptance screen.', 'body');
  A.keyPoints.forEach((p, i) => {
    const n = i + 1;
    add(`accept.point${n}.title`, p.title, `Title of key point ${n} of ${A.keyPoints.length} on the acceptance screen: what matters most in the Terms.`, 'row');
    add(`accept.point${n}.body`, p.body, `Key point ${n} of ${A.keyPoints.length} on the acceptance screen, under its title “${p.title}”.`, 'body');
  });
  A.important.forEach((s, i) => {
    add(
      `accept.important${i + 1}`,
      s,
      `Point ${i + 1} of ${A.important.length} in the highlighted box “Read this before you accept” on the acceptance screen: a limit on what Voltrix is responsible for, a risk the person accepts or a cost they cover, which the law requires to stand out.`,
      'body',
    );
  });
  const CHECKS = { age: 'their age and honesty', terms: 'the Terms and the Community Rules', health: 'the Health and Safety Notice' };
  for (const c of A.checks) {
    if (!CHECKS[c.id]) throw new Error(`legal text: ACCEPT_SCREEN has a tick box '${c.id}' that lib/short.mjs doesn't know`);
    add(`accept.check.${c.id}`, c.label, `A tick box on the acceptance screen, in the person's own words: they agree about ${CHECKS[c.id]} by ticking it.`, 'body');
  }
  add('accept.button', A.button, 'The button at the foot of the acceptance screen that accepts the Terms once every box is ticked.', 'button');
  add('accept.declineNote', A.declineNote, 'Under the tick boxes of the acceptance screen.', 'body');

  const W = json.WHATS_CHANGED;
  const card = 'the card at the top of the acceptance screen for someone who accepted an earlier version';
  add('whatsChanged.title', W.title, `Heading of ${card}: what changed in this version.`, 'header');
  W.points.forEach((s, i) => add(`whatsChanged.point${i + 1}`, s, `Point ${i + 1} of ${W.points.length} in ${card} (“${W.title}”).`, 'body'));

  if (json.SUBSCRIPTION_LINES.length !== SUBSCRIPTION_IDS.length) {
    throw new Error(
      `legal text: SUBSCRIPTION_LINES has ${json.SUBSCRIPTION_LINES.length} lines and lib/short.mjs names ${SUBSCRIPTION_IDS.length}: give each line its id in SUBSCRIPTION_IDS`,
    );
  }
  json.SUBSCRIPTION_LINES.forEach((l, i) => {
    const who = l.when === 'start' ? ' Shown only to a trainer starting their free trial.' : '';
    add(
      `subscription.${SUBSCRIPTION_IDS[i]}`,
      l.text,
      `Line ${i + 1} of ${json.SUBSCRIPTION_LINES.length} on the Subscribe screen of Voltrix Coach: the subscription terms (Part B of the Terms of Service) in short.${who}`,
      'body',
    );
  });

  const community = json.LEGAL_DOCS.find((d) => d.id === 'community');
  const short = community?.blocks.find((b) => b.title === 'The short version');
  if (!short || !short.points?.length) throw new Error("legal text: the Community Rules have no 'The short version' block");
  const before = 'shown before someone’s first story or reel, with the full Community Rules one tap away';
  short.points.forEach((s, i) =>
    add(`community.rule${i + 1}`, s, `Rule ${i + 1} of ${short.points.length} in the short version of the Community Rules, ${before}.`, 'body'),
  );
  add('community.line', communityLine(community), `Under the short version of the Community Rules, ${before}.`, 'body');
  return out;
}

// short.json's text: { "<id>": { text, note, fit, args? } }, two spaces, a newline at the end.
export function buildShort(json) {
  const out = {};
  for (const e of shortEntries(json)) {
    if (out[e.id]) throw new Error(`legal text: the short text id ${e.id} is used twice`);
    out[e.id] = { text: e.text, note: e.note, fit: e.fit, ...(e.args ? { args: e.args } : {}) };
  }
  return JSON.stringify(out, null, 2) + '\n';
}
