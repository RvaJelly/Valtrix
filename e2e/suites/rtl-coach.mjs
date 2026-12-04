// The right-to-left suite for Voltrix Coach's own screens (PLAN F6b, design-worldwide 5 and 12.1). The components
// shared by both apps are checked by e2e/suites/rtl.mjs (F6a); this suite checks the coach screens around them, with
// its helpers. Each case opens one screen state of e2e/screens/coach in `en` and in each right-to-left --locale
// (ar-XB when none is given), at 360, 390 and 1280 px (or --width, and only the widths a case names), and checks:
//   mirror     in each scope (the whole page for most cases), an element at x with width w in en sits at W − x − w
//              (±2 px) in ar-XB, and its transform is the mirror image (rtl.mjs, compareSnapshots);
//   ltr-only   inside LtrOnly (the logos of the signed-out screens, the tab bar's slanted mark, the V mark) an
//              element sits where it does in en, with the same transform;
//   chevrons   no chevron-forward glyph outside LtrOnly in ar-XB except where en has chevron-back, and every
//              chevron-forward of en is a chevron-back there;
//   sidebar    on a wide window the tab sidebar sits on the start side (the left in en, the right in ar-XB) with its
//              line on its end side, against the screens, and no line on the window's edge;
//   tab mark   in the bottom bar, the open tab's slanted mark is drawn in an LtrOnly and slants as in en;
//   story taps a tap on the start third of a story goes back (the left in en, the right in ar-XB) and a tap on the
//              rest goes on;
//   time chips the session form's sideways row of start times opens scrolled to the sensible time by the same
//              distance from its start edge as in en, that time in view, a fade at each edge that has more (darkening
//              towards that edge), and the end fade gone once the row is scrolled to its end;
//   align end  the repeat's Until value is aligned to the end side (right in en, left in ar-XB);
//   day sheet  the month of the day sheet runs from the start edge, its chevrons point the reading way;
//   back arrow the stack header's back arrow (React Navigation's picture, not a glyph) is drawn mirrored in ar-XB,
//              pointing the reading way back, and not in en;
//   toggle     Settings' visibility switches (components/visibility.tsx): each knob on the mirrored side, and a press
//              moving it the other way than in en (rtl.mjs, toggleCheck); Home's ghost note, once Ghost mode is on,
//              at the start edge.
// Two things are left out of the mirror check, as they are not laid out by the screen's direction: the runs of a text
// (a nested Text, drawn inline: their order is the text's own, by its first strong letter, so English words keep
// English order until the text is translated), and the back arrow's transform, checked as above.
// Left-to-right locales passed by the gate are skipped with a line in the log (en is the reference); the client app
// is F6c's (rtl-client).
import { ids } from '../fixtures/base.mjs';
import { launch, waitReady } from '../lib/browser.mjs';
import { isKnown, loadStates, openState, pool, serveApp } from '../lib/harness.mjs';
import { compareSnapshots, directionalGlyphs, isRightToLeft, snapshotPage, toggleCheck, TOLERANCE, WIDTHS } from './rtl.mjs';

export const name = 'rtl-coach';

const near = (a, b, tol = TOLERANCE) => Math.abs(a - b) <= tol;
const r = (n) => Math.round(n * 10) / 10;

// The tab bar: the view holding the navigator's tablist of links (a Segmented's tablist has no links; each of
// the navigator's tabs sits in a view of its own in the list).
export const TAB_BAR = 'div:has(> div[role="tablist"] [role="tab"][href])';
const DIALOG = '[role="dialog"][aria-modal="true"]';

// A check that reads one page only: { name, collect } with collect returning failures.
const single = (checkName, fn) => ({ name: checkName, async collect(page, o) { return { failures: await fn(page, o) }; } });

// ---------- The tab bar ----------

// A border is drawn when it has width and a colour that is not fully transparent.
function tabBarInPage(sel) {
  const bar = document.querySelector(sel);
  if (!bar) return null;
  const b = bar.getBoundingClientRect();
  const cs = getComputedStyle(bar);
  const drawn = (w, c) => parseFloat(w) > 0 && !/^rgba\(.*,\s*0\)$/.test(c) && c !== 'transparent';
  // Each tab draws its icon twice, focused and not, and shows one of them (opacity): the focused tab's mark shows.
  const marks = [...bar.querySelectorAll('[data-ltr-only]')]
    .filter((l) => l.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    .map((l) => {
      const inner = [...l.querySelectorAll('div')].find((d) => getComputedStyle(d).transform !== 'none');
      const m = inner ? new DOMMatrixReadOnly(getComputedStyle(inner).transform) : null;
      return { skew: m ? m.c : null };
    });
  return {
    W: document.documentElement.clientWidth,
    x: b.x,
    w: b.width,
    left: drawn(cs.borderLeftWidth, cs.borderLeftColor),
    right: drawn(cs.borderRightWidth, cs.borderRightColor),
    marks,
    tabs: bar.querySelectorAll('[role="tab"][href]').length,
  };
}

// The sidebar: on the start side, its line on its end side only.
export async function sidebarCheck(page, { rtl }) {
  const el = 'sidebar';
  const s = await page.evaluate(tabBarInPage, TAB_BAR);
  if (!s) return [{ check: 'sidebar', element: el, detail: 'no tab bar on the screen' }];
  const failures = [];
  const atStart = rtl ? near(s.x + s.w, s.W) : near(s.x, 0);
  if (!atStart) failures.push({ check: 'sidebar', element: el, detail: `the sidebar spans x ${r(s.x)} to ${r(s.x + s.w)} of ${s.W}; it belongs on the ${rtl ? 'right' : 'left'} (the start side)` });
  if (s.w > s.W / 2) failures.push({ check: 'sidebar', element: el, detail: `the tab bar is ${r(s.w)} px wide: not a sidebar` });
  const line = rtl ? s.left : s.right;
  const edge = rtl ? s.right : s.left;
  if (!line) failures.push({ check: 'sidebar', element: el, detail: `no line on the sidebar's ${rtl ? 'left' : 'right'} side, against the screens` });
  if (edge) failures.push({ check: 'sidebar', element: el, detail: `a line on the sidebar's ${rtl ? 'right' : 'left'} side, the window's edge` });
  return failures;
}

// The bottom bar: one slanted mark (the open tab's), in an LtrOnly, slanting as in en.
export const tabMarkCheck = () => ({
  name: 'tab-mark',
  async collect(page) {
    const el = 'tab bar mark';
    const s = await page.evaluate(tabBarInPage, TAB_BAR);
    if (!s) return { failures: [{ check: 'tab-mark', element: el, detail: 'no tab bar on the screen' }] };
    const failures = [];
    if (s.marks.length !== 1) failures.push({ check: 'tab-mark', element: el, detail: `${s.marks.length} LtrOnly in the bar; the open tab's mark is one` });
    else if (!s.marks[0].skew) failures.push({ check: 'tab-mark', element: el, detail: 'the open tab\'s LtrOnly holds no slanted mark' });
    return { failures, data: s.marks[0]?.skew ?? null };
  },
  judge(en, rtl) {
    if (en === null || rtl === null) return [];
    return Math.sign(en) === Math.sign(rtl) && near(en, rtl, 0.01)
      ? []
      : [{ check: 'tab-mark', element: 'tab bar mark', detail: `the mark's skew is ${r(rtl)}; in en ${r(en)} (it must not flip)` }];
  },
});

// ---------- Stories ----------

// The first progress bar's fill, as a fraction, and where the page is.
function storyInPage() {
  const fill = document.querySelector('div:has(> div[style^="width:"][style$="%;"]) > div[style^="width:"]');
  const bar = fill?.parentElement;
  const b = bar?.getBoundingClientRect();
  return {
    path: location.pathname,
    fraction: fill && b?.width ? fill.getBoundingClientRect().width / b.width : null,
    W: document.documentElement.clientWidth,
    H: document.documentElement.clientHeight,
  };
}

// Taps the story at `at` (a fraction of the width, from the left) halfway down, below the header.
async function tapStory(page, at) {
  const s = await page.evaluate(storyInPage);
  await page.mouse.click(Math.round(s.W * at), Math.round(s.H * 0.5));
}

// The page's clock is stopped, then moved on in steps until the photo's bar has filled a little.
async function storyRunning(page) {
  // The clock runs on between reading it and stopping it: stop it a little ahead, and again if it got there first.
  for (let i = 0; ; i++) {
    const now = await page.evaluate(() => Date.now());
    try {
      await page.clock.pauseAt(new Date(now + 250));
      break;
    } catch (e) {
      if (i >= 3 || !/past/.test(String(e.message))) throw e;
    }
  }
  let s = await page.evaluate(storyInPage);
  for (let i = 0; i < 20 && !(s.fraction > 0.1); i++) {
    await page.clock.runFor(200);
    s = await page.evaluate(storyInPage);
  }
  return s;
}

// A tap on the start third goes back (the only story plays again from the start); a tap on the end side goes on
// (past the last story the viewer closes).
export async function storyTapsCheck(page, { rtl }) {
  const el = 'story tap zones';
  const failures = [];
  const before = await storyRunning(page);
  if (!before.path.startsWith('/stories/')) return [{ check: 'story', element: el, detail: `the story closed before the taps (at ${before.path})` }];
  if (!(before.fraction > 0.1)) return [{ check: 'story', element: el, detail: `the story's bar does not fill (${before.fraction})` }];
  const start = rtl ? 5 / 6 : 1 / 6;
  const end = rtl ? 1 / 6 : 5 / 6;
  await tapStory(page, start);
  const back = await page.evaluate(storyInPage);
  if (!back.path.startsWith('/stories/')) {
    failures.push({ check: 'story', element: el, detail: `a tap on the ${rtl ? 'right' : 'left'} third (the start) went on and closed the story; it should go back` });
    return failures;
  }
  if (!(back.fraction < before.fraction - 0.05)) {
    failures.push({ check: 'story', element: el, detail: `after a tap on the ${rtl ? 'right' : 'left'} third (the start) the bar is at ${r(back.fraction * 100)} %, was ${r(before.fraction * 100)} %; going back plays the story again from the start` });
  }
  await tapStory(page, end);
  await page.clock.resume();
  const startWait = Date.now();
  let after = await page.evaluate(storyInPage).catch(() => null);
  while (after?.path.startsWith('/stories/') && Date.now() - startWait < 5000) {
    await new Promise((res) => setTimeout(res, 100));
    after = await page.evaluate(storyInPage).catch(() => null);
  }
  if (after?.path.startsWith('/stories/')) {
    failures.push({ check: 'story', element: el, detail: `a tap on the ${rtl ? 'left' : 'right'} side (the end) did not go on past the last story` });
  }
  return failures;
}

// ---------- The session form ----------

// The sideways row of start times (a scroller of chips, on a phone) with its fades: { scrollLeft, room, view,
// chips: [{ x, w, text }], fades: [{ x, w, to }] }, or null.
function timeRowInPage() {
  const rows = [...document.querySelectorAll('div')].filter((d) => ['auto', 'scroll'].includes(getComputedStyle(d).overflowX));
  const row = rows.find((v) => [...v.querySelectorAll('[role="button"]')].some((b) => /^\d\d:\d\d$/.test(b.textContent.trim())));
  if (!row) return null;
  row.setAttribute('data-e2e-times', '1');
  const v = row.getBoundingClientRect();
  const chips = [...row.querySelectorAll('[role="button"]')].map((c) => {
    const b = c.getBoundingClientRect();
    return { x: b.x, w: b.width, text: c.textContent.trim() };
  });
  const fades = [...row.parentElement.children]
    .filter((c) => c !== row && /gradient/.test(getComputedStyle(c).backgroundImage) && c.checkVisibility())
    .map((c) => {
      const b = c.getBoundingClientRect();
      const m = /linear-gradient\(to (left|right)/.exec(getComputedStyle(c).backgroundImage);
      return { x: b.x, w: b.width, to: m ? m[1] : null };
    });
  return { scrollLeft: row.scrollLeft, room: row.scrollWidth - row.clientWidth, view: { x: v.x, w: v.width }, chips, fades };
}

// The row opened away from its start (the clock is mid-morning), the fades where there is more, each darkening
// towards its own edge; scrolled to its end, the end fade goes. Data: the distance from the start edge it opened at.
export const timeChipsCheck = () => ({
  name: 'time-chips',
  async collect(page, { rtl }) {
    const el = 'session form start times';
    const t = await page.evaluate(timeRowInPage);
    if (!t) return { failures: [{ check: 'time-chips', element: el, detail: 'no sideways row of start times on the screen' }] };
    const failures = [];
    const offset = rtl ? -t.scrollLeft : t.scrollLeft;
    if (offset <= 2) failures.push({ check: 'time-chips', element: el, detail: `the row opened at its start (offset ${r(t.scrollLeft)}); it opens at the sensible time` });
    const inView = t.chips.filter((c) => c.x >= t.view.x - 1 && c.x + c.w <= t.view.x + t.view.w + 1);
    if (!inView.length) failures.push({ check: 'time-chips', element: el, detail: 'no start time is in view' });
    const leftEdge = t.fades.find((f) => near(f.x, t.view.x));
    const rightEdge = t.fades.find((f) => near(f.x + f.w, t.view.x + t.view.w));
    if (t.fades.length !== [leftEdge, rightEdge].filter(Boolean).length) {
      failures.push({ check: 'time-chips', element: el, detail: `a fade sits away from the row's edges (${t.fades.map((f) => r(f.x)).join(', ')})` });
    }
    if (leftEdge && leftEdge.to !== 'left') failures.push({ check: 'time-chips', element: el, detail: `the fade on the left darkens to the ${leftEdge.to}` });
    if (rightEdge && rightEdge.to !== 'right') failures.push({ check: 'time-chips', element: el, detail: `the fade on the right darkens to the ${rightEdge.to}` });
    // Mid-row there is more on both sides.
    const startFade = rtl ? rightEdge : leftEdge;
    const endFade = rtl ? leftEdge : rightEdge;
    if (offset > 2 && !startFade) failures.push({ check: 'time-chips', element: el, detail: `scrolled ${r(offset)} px from its start, the row shows no fade at its start edge (the ${rtl ? 'right' : 'left'})` });
    if (offset < t.room - 2 && !endFade) failures.push({ check: 'time-chips', element: el, detail: `the row has more at its end but no fade at its end edge (the ${rtl ? 'left' : 'right'})` });
    // Scrolled to its end (left in ar-XB, where offsets are negative), the end fade goes and the start fade stays.
    await page.evaluate((rtl) => {
      const row = document.querySelector('[data-e2e-times]');
      row.scrollLeft = (rtl ? -1 : 1) * (row.scrollWidth - row.clientWidth);
    }, rtl);
    let end = null;
    for (let i = 0; i < 30; i++) {
      end = await page.evaluate(timeRowInPage);
      const atEnd = end.fades.find((f) => (rtl ? near(f.x, end.view.x) : near(f.x + f.w, end.view.x + end.view.w)));
      if (!atEnd) break;
      await new Promise((res) => setTimeout(res, 100));
    }
    const stillEnd = end.fades.find((f) => (rtl ? near(f.x, end.view.x) : near(f.x + f.w, end.view.x + end.view.w)));
    const stillStart = end.fades.find((f) => (rtl ? near(f.x + f.w, end.view.x + end.view.w) : near(f.x, end.view.x)));
    if (stillEnd) failures.push({ check: 'time-chips', element: el, detail: `scrolled to its end (offset ${r(end.scrollLeft)}), the row still shows the end fade` });
    if (!stillStart) failures.push({ check: 'time-chips', element: el, detail: `scrolled to its end (offset ${r(end.scrollLeft)}), the row shows no fade at its start edge` });
    return { failures, data: { offset } };
  },
  // The same distance from the start edge in both directions.
  judge(en, rtl) {
    if (!en || !rtl) return [];
    return near(en.offset, rtl.offset)
      ? []
      : [{ check: 'time-chips', element: 'session form start times', detail: `the row opened ${r(rtl.offset)} px from its start edge; in en ${r(en.offset)}` }];
  },
});

// Turns the repeat on, so the Until row shows.
async function repeatOn(page) {
  await page.locator('[data-testid="session-form-repeat"]').first().click();
  await page.locator('[data-testid="session-form-until"]').waitFor({ state: 'visible', timeout: 10000 });
}

// The Until value aligns to the row's end: the text-align of the row's last text (not its chevron, an icon glyph).
export async function untilAlignCheck(page, { rtl }) {
  const el = '[data-testid="session-form-until"]';
  const align = await page.evaluate((sel) => {
    const row = document.querySelector(sel);
    const texts = [...(row?.querySelectorAll('div') ?? [])].filter(
      (d) => d.children.length === 0 && d.textContent.trim() && d.checkVisibility() && !/ionicons/i.test(getComputedStyle(d).fontFamily),
    );
    const last = texts[texts.length - 1];
    return last ? getComputedStyle(last).textAlign : null;
  }, el);
  const want = rtl ? 'left' : 'right';
  if (align === want) return [];
  return [{ check: 'align', element: el, detail: `the Until value aligns ${align ?? 'nowhere'}; at the end it is ${want}` }];
}

// Repeat on, then the Until row pressed: the day sheet opens.
async function openUntil(page) {
  await repeatOn(page);
  await page.locator('[data-testid="session-form-until"]').first().click();
  await page.locator(DIALOG).last().waitFor({ state: 'visible', timeout: 10000 });
}

// ---------- Visibility ----------

// Ghost mode turned on in Settings and saved, then Home opened again (the same language): its ghost note shows.
async function ghostOnThenHome(page, s) {
  await page.locator('[data-testid="visibility-ghost"]').click();
  await waitReady(page, s.fake, { timeout: 10000, quiet: 300 });
  const home = new URL(page.url());
  home.pathname = '/';
  await page.goto(home.href);
  await page.locator('[data-testid="home-ghost-note"]').waitFor({ state: 'visible', timeout: 15000 });
}

// ---------- Cases ----------

// A case: { name, state (a state of screens/coach/*.mjs), path (optional override), widths (optional: only these),
// scopes, chevrons ('page' or scope selectors), act (steps once the screen is ready), checks (interactions, run
// after the snapshot) }.
const PAGE = { scopes: ['body'], chevrons: 'page' };
const PHONES = [360, 390];
const WIDE = [1280];

export const CASES = [
  // Signed out: the welcome screen (the watermark V placed from the end, the logo in an LtrOnly) and a sign-in page
  // (components/auth-page.tsx).
  { name: 'welcome', state: 'welcome', ...PAGE },
  { name: 'sign-in', state: 'sign-in', ...PAGE },
  // The tabs and the tab bar ((tabs)/_layout.tsx): Home on the start side of the bar, the open tab's mark not
  // flipped; on a wide window the sidebar.
  { name: 'home', state: 'home', ...PAGE },
  { name: 'tab-bar', state: 'home', widths: PHONES, scopes: [TAB_BAR], checks: [tabMarkCheck()] },
  { name: 'sidebar', state: 'home', widths: WIDE, scopes: [TAB_BAR], checks: [single('sidebar', sidebarCheck)] },
  { name: 'calendar', state: 'calendar', ...PAGE },
  { name: 'clients', state: 'clients', ...PAGE },
  { name: 'programs', state: 'programs', ...PAGE },
  // The Workouts segment: each workout's menu button over the row's end.
  {
    name: 'programs-workouts',
    state: 'programs',
    ...PAGE,
    act: async (page) => {
      await page.locator('[data-testid="programs-tabs"] [role="tab"]').nth(1).click();
      await waitReady(page, { requests: [], inflight: 0 }, { timeout: 5000, quiet: 300 });
    },
  },
  { name: 'reels', state: 'reels', ...PAGE },
  // A client's page: its header's more button, the overview (the next session's chevron, the money rows), and on a
  // wide window its two columns; the plan tab (components/client-plan.tsx and client-nutrition.tsx).
  { name: 'client', state: 'client', ...PAGE },
  { name: 'client-plan', state: 'client', path: `/clients/${ids.linkSipho}?tab=plan`, ...PAGE },
  { name: 'exercises', state: 'exercises', ...PAGE },
  { name: 'program', state: 'program', ...PAGE },
  { name: 'template', state: 'template', ...PAGE },
  { name: 'workout', state: 'workout', ...PAGE },
  { name: 'earnings', state: 'earnings', ...PAGE },
  { name: 'reel', state: 'reel', ...PAGE },
  { name: 'stories', state: 'stories', ...PAGE, checks: [single('story', storyTapsCheck)] },
  // Rows with their own button (components/row-action.tsx, needs-you-row.tsx) and the header's word button
  // (components/header-button.tsx).
  { name: 'needs-you', state: 'needs-you', ...PAGE },
  { name: 'owed', state: 'owed', ...PAGE },
  { name: 'requests', state: 'requests', ...PAGE },
  { name: 'session', state: 'session', ...PAGE },
  // The session form (components/session-form.tsx): on a phone the start times scroll sideways; on a wide window
  // they wrap. The repeat's Until row, and the day sheet it opens (components/day-pick-sheet.tsx).
  { name: 'session-new', state: 'session-new', ...PAGE },
  { name: 'time-chips', state: 'session-new', widths: PHONES, scopes: ['@hscroll'], checks: [timeChipsCheck()] },
  { name: 'until', state: 'session-new', ...PAGE, act: repeatOn, checks: [single('align', untilAlignCheck)] },
  { name: 'day-sheet', state: 'session-new', act: openUntil, scopes: [DIALOG], chevrons: [DIALOG] },
  // Settings' visibility rows (components/visibility.tsx), Ghost mode's switch pressed; and Home's ghost note, a
  // small box that starts at the start edge, its icon first.
  { name: 'visibility', state: 'settings', scopes: ['[data-testid="visibility-settings"]'], checks: [toggleCheck('visibility-ghost')] },
  { name: 'ghost-note', state: 'settings', act: ghostOnThenHome, scopes: ['div:has(> [data-testid="home-ghost-note"])'] },
];

// ---------- What the mirror check leaves out ----------

// The elements of each scope the mirror check leaves out, named as compareSnapshots names them (rtl.mjs): the runs
// of a text (inline in a Text), and the stack header's back arrow, with its transform.
function asideInPage(scopes) {
  const visible = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const pathIn = (el, root) => {
    const p = [];
    for (let n = el; n && n !== root; n = n.parentElement) p.unshift([...n.parentElement.children].indexOf(n));
    return p.join('.');
  };
  const find = (sel) => {
    if (sel === '@segmented') {
      return [...document.querySelectorAll('[role="tablist"]')].filter((t) =>
        [...t.children].some((c) => c.getAttribute('role') !== 'tab' && getComputedStyle(c).position === 'absolute'),
      );
    }
    if (sel === '@hscroll') return [...document.querySelectorAll('div')].filter((d) => ['auto', 'scroll'].includes(getComputedStyle(d).overflowX));
    return [...document.querySelectorAll(sel)];
  };
  const runs = [];
  const arrows = [];
  for (const sel of scopes) {
    const shown = find(sel).filter(visible);
    shown.forEach((scope, i) => {
      const label = `${sel}${shown.length > 1 ? `[${i}]` : ''}`;
      const name = (el) => {
        const id = el.getAttribute('data-testid');
        return `${label} ${id ? `[data-testid="${id}"]` : `> ${pathIn(el, scope)}`}`;
      };
      for (const el of scope.querySelectorAll('*')) {
        if (!visible(el)) continue;
        if (getComputedStyle(el).display === 'inline' && el.parentElement?.closest('[dir="auto"]')) runs.push(name(el));
        if (el.matches(':has(> img[src*="back-icon"])')) {
          const t = getComputedStyle(el).transform;
          const m = !t || t === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(t);
          arrows.push({ element: name(el), m: [m.a, m.b, m.c, m.d] });
        }
      }
    });
  }
  return { runs, arrows };
}

// The mirror failures of a right-to-left page against en, without the runs of texts and the back arrow's transform,
// at most `limit` of them; and the back arrow's own check: drawn as in en there, mirrored here.
function compareAside(en, rtl, { limit = 6 } = {}) {
  const runs = new Set([...en.aside.runs, ...rtl.aside.runs]);
  const arrows = new Set(rtl.aside.arrows.map((a) => a.element));
  const all = compareSnapshots(en.shot, rtl.shot, { limit: Infinity }).filter(
    (f) => !runs.has(f.element) && !(arrows.has(f.element) && /^its transform/.test(f.detail)),
  );
  const placed = all.filter((f) => f.check === 'mirror' || f.check === 'ltr-only');
  const failures = [...all.filter((f) => !placed.includes(f)), ...placed.slice(0, limit)];
  if (placed.length > limit) failures.push({ check: placed[limit].check, element: 'page', detail: `and ${placed.length - limit} more` });
  const enArrows = new Map(en.aside.arrows.map((a) => [a.element, a.m]));
  const fmt = (m) => `(${m.map(r).join(', ')})`;
  for (const { element, m } of rtl.aside.arrows) {
    const was = enArrows.get(element);
    if (!was) continue; // reported by the mirror check
    const plain = near(was[0], 1, 0.01) && near(was[1], 0, 0.01) && near(was[2], 0, 0.01) && near(was[3], 1, 0.01);
    const mirrored = near(m[0], -1, 0.01) && near(m[1], 0, 0.01) && near(m[2], 0, 0.01) && near(m[3], 1, 0.01);
    if (!plain || !mirrored) {
      failures.push({ check: 'back-arrow', element, detail: `the header's back arrow is drawn with ${fmt(m)}, in en with ${fmt(was)}: it is drawn as is in en and mirrored (-1, 0, 0, 1) right to left, pointing the reading way back` });
    }
  }
  return failures;
}

// ---------- Running ----------

async function measure(browser, origin, st, c, { locale, width, codes }) {
  const s = await openState(browser, origin, st, { locale, width, pause: false });
  try {
    const failures = [];
    if (!s.ready.ready) failures.push({ check: 'ready', element: 'page', detail: `not ready after ${s.ready.ms} ms` });
    if (c.act) {
      await c.act(s.page, s);
      await waitReady(s.page, s.fake, { timeout: 10000, quiet: 300 });
    }
    const dir = await s.page.evaluate(() => document.documentElement.dir || 'ltr');
    const shot = await snapshotPage(s.page, { scopes: c.scopes ?? [], chevrons: c.chevrons ?? null, codes });
    const aside = await s.page.evaluate(asideInPage, c.scopes ?? []);
    const rtl = dir === 'rtl';
    const data = {};
    for (const check of c.checks ?? []) {
      const res = await check.collect(s.page, { rtl });
      failures.push(...res.failures);
      data[check.name] = res.data;
    }
    return { dir, shot, aside, failures, data };
  } finally {
    await s.context.close();
  }
}

export async function run(h) {
  const widths = h.widths ?? WIDTHS;
  const asked = h.locales.filter(isRightToLeft);
  const locales = asked.length ? asked : ['ar-XB'];
  const skipped = h.locales.filter((l) => l !== 'en' && !isRightToLeft(l));
  if (skipped.length) h.log(`  ${skipped.join(', ')}: left to right, nothing to mirror (en is the reference)`);
  const failures = [];
  if (!h.apps.includes('coach')) {
    h.log('  rtl-coach checks Voltrix Coach only (--app coach); the client app is rtl-client');
    return { ok: true, failures, known: [] };
  }
  const app = 'coach';
  const browser = await launch();
  try {
    const states = new Map((await loadStates(app)).map((s) => [s.name, s]));
    const pick = h.screens
      ? new RegExp(`^(${h.screens.split(',').map((g) => g.trim().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).join('|')})$`)
      : null;
    const cases = CASES.filter((c) => !pick || pick.test(c.name));
    const codes = directionalGlyphs(app);
    const served = await serveApp(app, { log: h.verbose ? h.log : null });
    try {
      const jobs = cases.flatMap((c) => widths.filter((w) => !c.widths || c.widths.includes(w)).map((width) => ({ c, width })));
      await pool(jobs, h.workers ?? 2, async ({ c, width }) => {
        const base = states.get(c.state);
        if (!base) {
          failures.push({ app, screen: c.name, width, check: 'case', element: c.state, detail: `no screen state ${c.state} in e2e/screens/${app}` });
          return;
        }
        const st = c.path ? { ...base, path: c.path } : base;
        const start = Date.now();
        const tag = { app, screen: c.name, width };
        try {
          const en = await measure(browser, served.origin, st, c, { locale: 'en', width, codes });
          for (const f of en.failures) failures.push({ ...tag, locale: 'en', ...f });
          for (const locale of locales) {
            const other = await measure(browser, served.origin, st, c, { locale, width, codes });
            if (other.dir !== 'rtl') failures.push({ ...tag, locale, check: 'direction', element: 'html', detail: `dir is ${other.dir}, not rtl` });
            for (const f of other.failures) failures.push({ ...tag, locale, ...f });
            for (const f of compareAside(en, other)) failures.push({ ...tag, locale, ...f });
            for (const check of c.checks ?? []) {
              for (const f of check.judge?.(en.data[check.name], other.data[check.name]) ?? []) failures.push({ ...tag, locale, ...f });
            }
          }
        } catch (e) {
          failures.push({ ...tag, check: 'case', element: c.name, detail: String(e.message ?? e).split('\n')[0] });
        }
        h.log(`  ${app} ${c.name}@${width}: ${Date.now() - start} ms`);
      });
    } finally {
      await served.close();
    }
  } finally {
    await browser.close();
  }
  const known = failures.filter((f) => isKnown(h.known ?? [], f.app, f));
  return { ok: failures.length === known.length, failures: failures.filter((f) => !known.includes(f)), known };
}
