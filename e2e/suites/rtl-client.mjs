// The right-to-left suite for the client app's own screens and components (PLAN F6c, design-worldwide 5 and 12.1).
// Each case opens one screen state in `en` and in each right-to-left --locale (ar-XB when none is given), at 360, 390
// and 1280 px (or --width), and checks, with the helpers of suites/rtl.mjs:
//   mirror     in each scope, an element at x with width w in en sits at W − x − w (±2 px) in ar-XB, with its
//              transform mirrored; inside LtrOnly (the logos, the V mark, the tab bar's slanted mark, the email on
//              Home, the invite code, the play button) it sits where it does in en;
//   chevrons   no chevron-forward glyph outside LtrOnly, except where en has a back chevron;
//   segmented  the Plan tab's Workouts and Sessions: the pill under the chosen one, sliding the reading way;
//   chart      the progress chart's time runs from the start edge;
// with two readings of the mirror check made here:
//   ltr text   react-native-web gives every outer Text dir="auto", so a text whose first strong letter is Latin (an
//              English sentence no catalogue has yet, a person's name) is a left-to-right paragraph in ar-XB too: the
//              runs inside it (a link in a sentence, the verified mark after a name) keep their order, and are
//              compared with en inside that Text, like LtrOnly, while the Text itself is mirrored;
//   back-arrow the stack header's back arrow is a picture React Navigation draws flipped (scaleX(-1)) in a
//              right-to-left language, so it points right there; it must be flipped in ar-XB and not in en, and is
//              otherwise placed by the mirror check;
// and its own:
//   sides      a line drawn on one side of a box (the quotes' bar, the wide sidebar's edge) is on the other side in
//              ar-XB, with the same width and colour; inside LtrOnly it stays where it is;
//   story-taps the start third of a story goes back (the left in en, the right in ar-XB) and the rest goes on;
//   day-strip  the booking day strip opens on the chosen day, in view, and asks for no more days when it first
//              draws (one request for the first fortnight's times, in ar-XB as in en); scrolled to its end (the left
//              in ar-XB) it asks for the next fortnight and its fade goes; a wide window shows every day, so it asks
//              for them all at once, the same in both.
// The shared components inside these screens (rows, cards, chips, switches) are suites/rtl.mjs's; whole screens are
// checked here because their files are F6c's, except where a screen's file is another package's (the trainer page,
// the booking page): there only the scope of F6c's component is checked.
import { ids } from '../fixtures/base.mjs';
import { fixtureId } from '../fixtures/ids.mjs';
import { launch, waitReady } from '../lib/browser.mjs';
import { isKnown, loadStates, openState, pool, serveApp } from '../lib/harness.mjs';
import { STORY_BARS } from '../lib/record.mjs';
import {
  chartCheck,
  compareSnapshots,
  directionalGlyphs,
  isRightToLeft,
  segmentedCheck,
  snapshotPage,
  TOLERANCE,
  WIDTHS,
} from './rtl.mjs';

export const name = 'rtl-client';

const near = (a, b, tol = TOLERANCE) => Math.abs(a - b) <= tol;
const r1 = (n) => Math.round(n * 10) / 10;
const pause = (ms) => new Promise((res) => setTimeout(res, ms));

// Polls fn in the page until it returns something with `done`, or gives the last value after `ms`.
async function settle(page, fn, arg, ms = 5000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < ms) {
    last = await page.evaluate(fn, arg);
    if (last?.done) return last;
    await pause(100);
  }
  return last;
}

// ---------- Left-to-right text and the back arrow ----------

// For each scope (as snapshotPage finds them, visible ones in order): the elements inside a Text with dir="auto",
// by path, with that Text's path, box and resolved direction; and the header back arrows, with their transform.
function marksInPage(scopes) {
  const visible = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.height > 0;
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
  // React Navigation's back arrow: an Image of its back-icon.png.
  const isBack = (el) =>
    !!el.querySelector(':scope > img[src*="back-icon"]') ||
    [...el.children].some((c) => /back-icon/.test(getComputedStyle(c).backgroundImage));
  const matrix = (el) => {
    const t = getComputedStyle(el).transform;
    const m = new DOMMatrixReadOnly(!t || t === 'none' ? undefined : t);
    return [m.a, m.b, m.c, m.d, m.e, m.f];
  };
  const out = {};
  for (const sel of scopes) {
    out[sel] = [];
    for (const scope of find(sel)) {
      if (!visible(scope)) continue;
      const texts = {};
      const backs = [];
      for (const el of scope.querySelectorAll('*')) {
        if (!visible(el)) continue;
        const text = el.parentElement?.closest('[dir="auto"]');
        if (text && text !== scope && scope.contains(text)) {
          const b = text.getBoundingClientRect();
          texts[pathIn(el, scope)] = { a: pathIn(text, scope), x: b.x, w: b.width, dir: getComputedStyle(text).direction };
        }
        if (isBack(el)) backs.push({ p: pathIn(el, scope), m: matrix(el) });
      }
      out[sel].push({ texts, backs });
    }
  }
  return out;
}

const IDENTITY = [1, 0, 0, 1, 0, 0];
const FLIPPED = [-1, 0, 0, 1, 0, 0];
const sameM = (m, n) => m.every((v, i) => Math.abs(v - n[i]) <= (i < 4 ? 0.01 : TOLERANCE));

// Reads the two snapshots with the marks: runs in a left-to-right Text are anchored to it (compared like LtrOnly),
// and a back arrow flipped as it should be is compared without its flip. Returns the back-arrow failures.
function readMarks(en, rtl, enMarks, rtlMarks) {
  const failures = [];
  for (const [sel, rtlScopes] of Object.entries(rtl.scopes)) {
    rtlScopes.forEach((rs, i) => {
      const es = en.scopes[sel]?.[i];
      const rm = rtlMarks[sel]?.[i];
      const em = enMarks[sel]?.[i];
      if (!es || !rm || !em) return;
      const enAt = new Map(es.items.map((it) => [it.p, it]));
      const rtlAt = new Map(rs.items.map((it) => [it.p, it]));
      for (const it of rs.items) {
        const was = enAt.get(it.p);
        const t = rm.texts[it.p];
        const u = em.texts[it.p];
        if (!was || !t || !u || t.dir !== 'ltr' || it.a !== null || was.a !== null || t.a !== u.a) continue;
        Object.assign(it, { a: t.a, ax: t.x, aw: t.w });
        Object.assign(was, { a: u.a, ax: u.x, aw: u.w });
      }
      const label = `${sel}${rtlScopes.length > 1 ? `[${i}]` : ''}`;
      const enBacks = new Map(em.backs.map((b) => [b.p, b]));
      for (const b of rm.backs) {
        const was = enBacks.get(b.p);
        enBacks.delete(b.p);
        const element = `${label} > ${b.p}`;
        if (!was) {
          failures.push({ check: 'back-arrow', element, detail: 'a back arrow here in the right-to-left page and none in en' });
          continue;
        }
        if (!sameM(was.m, IDENTITY)) failures.push({ check: 'back-arrow', element, detail: `in en the back arrow is drawn with matrix(${was.m.map(r1).join(', ')}); it points left, as drawn` });
        if (!sameM(b.m, FLIPPED)) {
          failures.push({ check: 'back-arrow', element, detail: `the back arrow is drawn with matrix(${b.m.map(r1).join(', ')}); in a right-to-left language it is flipped (scaleX(-1)) to point right` });
        } else {
          // Its place is the mirror check's; its flip is right.
          const item = rtlAt.get(b.p);
          const enItem = enAt.get(b.p);
          if (item && enItem) item.t = enItem.t;
        }
      }
      for (const b of enBacks.values()) failures.push({ check: 'back-arrow', element: `${label} > ${b.p}`, detail: 'a back arrow here in en and none in the right-to-left page' });
    });
  }
  return failures;
}

// ---------- Sides: lines drawn on one side of a box ----------

// Every visible box in the scopes whose left and right borders differ: [{ p, id, l, r, ltr }], a side being
// { w, c } or null when nothing is drawn there (no width, no style, or a transparent colour).
function sidesInPage(scopes) {
  const pathIn = (el) => {
    const p = [];
    for (let n = el; n && n !== document.body; n = n.parentElement) p.unshift([...n.parentElement.children].indexOf(n));
    return p.join('.');
  };
  const clear = (c) => c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c);
  const side = (w, style, c) => (w > 0 && style !== 'none' && style !== 'hidden' && !clear(c) ? { w, c } : null);
  const seen = new Set();
  const out = [];
  for (const sel of scopes) {
    for (const root of document.querySelectorAll(sel)) {
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const s = getComputedStyle(el);
        const l = side(parseFloat(s.borderLeftWidth), s.borderLeftStyle, s.borderLeftColor);
        const r = side(parseFloat(s.borderRightWidth), s.borderRightStyle, s.borderRightColor);
        if (JSON.stringify(l) === JSON.stringify(r)) continue;
        out.push({ p: pathIn(el), id: el.getAttribute('data-testid'), l, r, ltr: !!el.closest('[data-ltr-only]') });
      }
    }
  }
  return out;
}

const sameSide = (a, b) => (a === null ? b === null : b !== null && near(a.w, b.w, 0.5) && a.c === b.c);
const sideName = (s) => (s ? `${r1(s.w)} px ${s.c}` : 'nothing');

// Lines on one side of a box swap sides (or stay, inside LtrOnly).
export const sidesCheck = (scopes = ['body']) => ({
  name: 'sides',
  async collect(page) {
    return { failures: [], data: await page.evaluate(sidesInPage, scopes) };
  },
  judge(en, rtl) {
    if (!en || !rtl) return [];
    const failures = [];
    const at = new Map(rtl.map((b) => [b.p, b]));
    const element = (b) => (b.id ? `[data-testid="${b.id}"]` : `body > ${b.p}`);
    for (const b of en) {
      const o = at.get(b.p);
      at.delete(b.p);
      const want = b.ltr ? { l: b.l, r: b.r } : { l: b.r, r: b.l };
      if (!o) {
        failures.push({ check: 'sides', element: element(b), detail: `en draws ${sideName(b.l)} on the left and ${sideName(b.r)} on the right; the right-to-left page draws the same on both sides` });
      } else if (!sameSide(o.l, want.l) || !sameSide(o.r, want.r)) {
        failures.push({
          check: 'sides',
          element: element(b),
          detail: `left ${sideName(o.l)}, right ${sideName(o.r)}; en has left ${sideName(b.l)}, right ${sideName(b.r)}, so ${b.ltr ? 'in its LtrOnly the same' : 'mirrored'} it is left ${sideName(want.l)}, right ${sideName(want.r)}`,
        });
      }
    }
    for (const o of at.values()) {
      failures.push({ check: 'sides', element: element(o), detail: `left ${sideName(o.l)}, right ${sideName(o.r)}; en draws the same on both sides` });
    }
    return failures;
  },
});

// ---------- Story taps ----------

// The first bar's fill, in per cent of the bar, and where the page is.
function storyInPage(bars) {
  const fill = document.querySelector(bars)?.firstElementChild?.firstElementChild;
  return { fill: fill ? parseFloat(fill.style.width) : null, path: location.pathname };
}

// A tap at the left or right sixth of the screen, half way down: 'back' (the bar starts again), 'next' (Thandi's
// one story is her last, so the viewer closes) or what happened instead.
async function tapStory(page, side, width) {
  const before = await page.evaluate(storyInPage, STORY_BARS);
  const vp = page.viewportSize();
  await page.mouse.click(side === 'left' ? width / 6 : width - width / 6, vp.height / 2);
  const after = await settle(
    page,
    ([bars, was]) => {
      const fill = document.querySelector(bars)?.firstElementChild?.firstElementChild;
      const now = { fill: fill ? parseFloat(fill.style.width) : null, path: location.pathname };
      return { ...now, done: now.path !== was.path || (now.fill !== null && now.fill < was.fill - 10) };
    },
    [STORY_BARS, before],
    3000,
  );
  if (after.path !== before.path) return 'next';
  if (after.fill !== null && after.fill < before.fill - 10) return 'back';
  return `nothing (the bar at ${r1(after.fill ?? 0)} %, from ${r1(before.fill ?? 0)} %)`;
}

export const storyTapsCheck = () => ({
  name: 'story-taps',
  async collect(page, { rtl, width }) {
    const el = 'story viewer';
    // The photo's five-second timer fills the first bar; a fifth of it in, a tap on the start side starts it again.
    const going = await settle(page, (bars) => {
      const fill = document.querySelector(bars)?.firstElementChild?.firstElementChild;
      const w = fill ? parseFloat(fill.style.width) : 0;
      return { fill: w, done: w >= 20 };
    }, STORY_BARS, 10000);
    if (!going?.done) return { failures: [{ check: 'story-taps', element: el, detail: `the story's bar did not fill (at ${r1(going?.fill ?? 0)} %)` }] };
    // The start side first (going on closes the viewer): the left in en, the right in a right-to-left language.
    const start = rtl ? 'right' : 'left';
    const end = rtl ? 'left' : 'right';
    // A tap that closed the viewer leaves no story to tap on the other side.
    const taps = { [start]: await tapStory(page, start, width), [end]: null };
    if (taps[start] === 'back') taps[end] = await tapStory(page, end, width);
    const failures = [];
    if (taps[start] !== 'back') failures.push({ check: 'story-taps', element: el, detail: `a tap on the ${start} (the start side) did ${taps[start]}; it should go back` });
    if (taps[end] !== null && taps[end] !== 'next') failures.push({ check: 'story-taps', element: el, detail: `a tap on the ${end} (the end side) did ${taps[end]}; it should go on` });
    return { failures, data: taps };
  },
  // The same tap on the other side.
  judge(en, rtl) {
    if (!en || !rtl) return [];
    const failures = [];
    for (const [side, other] of [['left', 'right'], ['right', 'left']]) {
      if (rtl[side] === null || en[other] === null) continue;
      if (rtl[side] !== en[other]) failures.push({ check: 'story-taps', element: 'story viewer', detail: `a tap on the ${side} did ${rtl[side]}; in en a tap on the ${other} did ${en[other]}` });
    }
    return failures;
  },
});

// Holds the story where it is: the page's clock stops, so its photo's timer does not close the viewer before the
// screen is measured (a story lasts five seconds).
async function holdStory(page) {
  await page.locator(STORY_BARS).first().waitFor({ state: 'visible', timeout: 15000 });
  // The page's time runs on while this is sent: a moment a little ahead, read again if it has passed.
  for (let tries = 0; ; tries += 1) {
    const now = await page.evaluate(() => Date.now());
    try {
      await page.clock.pauseAt(new Date(now + 250));
      return;
    } catch (e) {
      if (tries >= 3 || !/to the past/.test(String(e.message))) throw e;
    }
  }
}

// ---------- The booking day strip ----------

const OPEN_SLOTS = 'POST /rest/v1/rpc/open_slots';

// The strip's days in order, the chosen one, the view it scrolls in (none on a wide window) and its fade.
function stripInPage(chosen) {
  const pills = [...document.querySelectorAll('[data-testid^="book-day-"]')];
  const keys = pills.map((p) => p.getAttribute('data-testid').slice('book-day-'.length));
  const pill = document.querySelector(`[data-testid="book-day-${chosen}"]`);
  let view = pill?.parentElement ?? null;
  while (view && !['auto', 'scroll'].includes(getComputedStyle(view).overflowX)) view = view.parentElement;
  if (view) view.setAttribute('data-e2e-strip', '1');
  const box = (el) => {
    const b = el.getBoundingClientRect();
    return { x: b.x, w: b.width };
  };
  const fade = view ? [...view.parentElement.children].find((c) => c !== view && /gradient/.test(getComputedStyle(c).backgroundImage)) : null;
  return {
    keys,
    pill: pill ? box(pill) : null,
    view: view ? box(view) : null,
    scrollLeft: view?.scrollLeft ?? 0,
    room: view ? view.scrollWidth - view.clientWidth : 0,
    fade: fade?.checkVisibility() ? box(fade) : null,
  };
}

// `chosen`: the day the strip opens on (the first with open times, or the link's).
export const dayStripCheck = (chosen) => ({
  name: 'day-strip',
  async collect(page, { rtl, s }) {
    const el = 'day strip';
    const failures = [];
    const asked = [];
    page.on('request', (req) => {
      if (req.method() === 'POST' && new URL(req.url()).pathname === '/rest/v1/rpc/open_slots') asked.push(req.postDataJSON());
    });
    const slots = () => s.seen.requests.filter((q) => q.startsWith(OPEN_SLOTS)).length;
    await page.locator(`[data-testid="book-day-${chosen}"]`).waitFor({ state: 'visible', timeout: 15000 });
    // Anything the first draw sets off (a scroll to the chosen day, a scroll event) has happened by now.
    await waitReady(page, s.fake, { timeout: 5000, quiet: 800 });
    const first = slots();
    const c = await page.evaluate(stripInPage, chosen);
    if (!c.pill) return { failures: [{ check: 'day-strip', element: el, detail: `no pill for ${chosen}` }] };
    const fortnights = Math.ceil(c.keys.length / 14);
    if (!c.view) {
      // A wide window shows every day, and loads every fortnight's times at once.
      if (first !== fortnights) failures.push({ check: 'day-strip', element: el, detail: `asked for open times ${first} time(s) on a wide window; it shows ${c.keys.length} days, ${fortnights} fortnights` });
      return { failures, data: { first, offset: 0, next: null } };
    }
    if (first !== 1) failures.push({ check: 'day-strip', element: el, detail: `asked for open times ${first} time(s) when it first drew; the first fortnight's times are one request, and no more days are asked for until the strip is scrolled near its end` });
    if (c.pill.x < c.view.x - 1 || c.pill.x + c.pill.w > c.view.x + c.view.w + 1) {
      failures.push({ check: 'day-strip', element: el, detail: `the chosen day ${chosen} (x ${r1(c.pill.x)} to ${r1(c.pill.x + c.pill.w)}) is not in view (x ${r1(c.view.x)} to ${r1(c.view.x + c.view.w)}, scrolled ${r1(c.scrollLeft)})` });
    }
    // Offsets count from the start edge: 0 and positive in en, 0 and negative in a right-to-left language.
    if (rtl ? c.scrollLeft > 0.5 : c.scrollLeft < -0.5) failures.push({ check: 'day-strip', element: el, detail: `scrolled ${r1(c.scrollLeft)}, past the strip's start` });
    const offset = Math.abs(c.scrollLeft);
    if (c.room > 1) {
      if (!c.fade) failures.push({ check: 'day-strip', element: el, detail: 'the strip is not at its end but shows no fade' });
      else if (rtl ? !near(c.fade.x, c.view.x) : !near(c.fade.x + c.fade.w, c.view.x + c.view.w)) {
        failures.push({ check: 'day-strip', element: el, detail: `the fade (x ${r1(c.fade.x)} to ${r1(c.fade.x + c.fade.w)}) is not at the strip's end edge (x ${r1(rtl ? c.view.x : c.view.x + c.view.w)})` });
      }
    }
    // Scrolled to its end (the left in a right-to-left language), it asks for the next fortnight and the fade goes.
    const before = asked.length;
    await page.evaluate((sign) => {
      const v = document.querySelector('[data-e2e-strip]');
      v.scrollLeft = sign * (v.scrollWidth - v.clientWidth);
    }, rtl ? -1 : 1);
    const start = Date.now();
    while (asked.length === before && Date.now() - start < 5000) await pause(100);
    const next = asked.length > before ? (asked[before]?.p_from ?? null) : null;
    if (next === null) failures.push({ check: 'day-strip', element: el, detail: 'scrolled to its end, it did not ask for more days' });
    else if (next !== c.keys[14]) failures.push({ check: 'day-strip', element: el, detail: `scrolled to its end, it asked for days from ${next}; the next fortnight starts ${c.keys[14]}` });
    await waitReady(page, s.fake, { timeout: 5000, quiet: 300 });
    const gone = await settle(page, () => {
      const v = document.querySelector('[data-e2e-strip]');
      const fade = [...v.parentElement.children].find((x) => x !== v && /gradient/.test(getComputedStyle(x).backgroundImage));
      return { done: !fade || !fade.checkVisibility(), scrollLeft: v.scrollLeft };
    });
    if (!gone.done) failures.push({ check: 'day-strip', element: el, detail: `scrolled to its end (offset ${r1(gone.scrollLeft)}), the strip still shows the fade` });
    return { failures, data: { first, offset, next } };
  },
  // The same requests, and the same distance scrolled from the start edge.
  judge(en, rtl) {
    if (!en || !rtl) return [];
    const failures = [];
    const el = 'day strip';
    if (rtl.first !== en.first) failures.push({ check: 'day-strip', element: el, detail: `asked for open times ${rtl.first} time(s) when it first drew; in en ${en.first}` });
    if (!near(rtl.offset, en.offset)) failures.push({ check: 'day-strip', element: el, detail: `opened ${r1(rtl.offset)} px from its start edge; in en ${r1(en.offset)}` });
    if (rtl.next !== en.next) failures.push({ check: 'day-strip', element: el, detail: `at its end it asked for days from ${rtl.next}; in en from ${en.next}` });
    return failures;
  },
});

// ---------- Cases ----------

// A time Sipho asked Thandi for, waiting for her answer, with a note: the Plan tab's Sessions list shows it, and
// the waiting sheet quotes the note.
const waiting = fixtureId('f6c0', 1);
const waitingFixture = {
  name: 'rtl-client-waiting',
  tables: {
    booking_requests: [
      {
        id: waiting,
        trainer_id: ids.thandi,
        user_id: ids.sipho,
        client_id: ids.linkSipho,
        starts_at: '2026-11-18T05:00:00.000Z',
        duration_minutes: 60,
        note: 'My knee is still sore, an easy one please',
        status: 'pending',
        created_at: '2026-11-16T06:00:00.000Z',
      },
    ],
  },
};

async function openWaiting(page) {
  await page.locator(`[data-testid="plan-waiting-${waiting}"]`).first().click();
  await page.locator('[data-testid="waiting-sheet"]').waitFor({ state: 'visible', timeout: 10000 });
}

const SHEET = '[role="dialog"][aria-modal="true"]';
// The pills' track: the strip's own box (on a wide window, every day in rows).
const STRIP = 'div:has(> [data-testid^="book-day-"])';
// Far enough into the first fortnight (a Friday with open times) that the strip scrolls to it at 360 and 390 px.
const LATE_DAY = '2026-11-27';

const PAGE = { scopes: ['body'], chevrons: 'page' };

export const CASES = [
  // Signed out: the logo and the V watermark (in LtrOnly), the invite code (LtrOnly), the sign-in page.
  { name: 'welcome', state: 'welcome', ...PAGE },
  { name: 'invite-link', state: 'invite-link', ...PAGE },
  { name: 'sign-in', state: 'sign-in', ...PAGE },
  // The tabs: the bottom bar with its slanted mark (LtrOnly), and at 1280 the sidebar on the start side with its
  // line on the end side.
  { name: 'home', state: 'home', ...PAGE, checks: [sidesCheck()] },
  { name: 'plan', state: 'plan', ...PAGE, checks: [sidesCheck(), segmentedCheck()] },
  {
    name: 'plan-sessions',
    state: 'plan',
    path: '/plan?view=sessions',
    fixtures: [waitingFixture],
    ...PAGE,
    checks: [sidesCheck()],
  },
  {
    name: 'waiting-sheet',
    state: 'plan',
    path: '/plan?view=sessions',
    fixtures: [waitingFixture],
    act: openWaiting,
    scopes: [SHEET],
    chevrons: [SHEET],
    checks: [sidesCheck([SHEET])],
  },
  { name: 'nutrition', state: 'nutrition', ...PAGE },
  { name: 'reels', state: 'reels', ...PAGE },
  // Screens inside the app: the stack header's back button on the start side.
  { name: 'progress', state: 'progress', ...PAGE, checks: [sidesCheck(), { name: 'chart', async collect(page, o) { return { failures: await chartCheck(page, o) }; } }] },
  { name: 'reel', state: 'reel', ...PAGE },
  { name: 'stories', state: 'stories', act: holdStory, ...PAGE },
  { name: 'story-taps', state: 'stories', checks: [storyTapsCheck()] },
  { name: 'workout', state: 'workout', ...PAGE, checks: [sidesCheck()] },
  { name: 'workout-live', state: 'workout-live', ...PAGE, checks: [sidesCheck()] },
  { name: 'workout-log', state: 'workout-log', ...PAGE, checks: [sidesCheck()] },
  // Components of F6c's on other packages' screens: the trainer's week, the booking day strip.
  { name: 'trainer-week', state: 'trainer', scopes: ['[data-testid="week"]'], chevrons: ['[data-testid="week"]'] },
  // Tuesday 17 November is the first day with open times (Monday's are inside Thandi's notice).
  { name: 'day-strip', state: 'book', scopes: [STRIP], checks: [dayStripCheck('2026-11-17')] },
  {
    name: 'day-strip-chosen',
    state: 'book',
    path: `/book?trainer=${ids.thandi}&day=${LATE_DAY}`,
    scopes: [STRIP],
    checks: [dayStripCheck(LATE_DAY)],
  },
];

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
    const marks = await s.page.evaluate(marksInPage, c.scopes ?? []);
    const rtl = dir === 'rtl';
    const data = {};
    for (const check of c.checks ?? []) {
      const res = await check.collect(s.page, { rtl, s, width });
      failures.push(...res.failures);
      data[check.name] = res.data;
    }
    return { dir, shot, marks, failures, data };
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
  if (!h.apps.includes('client')) {
    h.log('  rtl-client checks the client app only');
    return { ok: true, failures, known: [] };
  }
  const app = 'client';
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
      const jobs = cases.flatMap((c) => widths.map((width) => ({ c, width })));
      await pool(jobs, h.workers ?? 2, async ({ c, width }) => {
        const base = states.get(c.state);
        if (!base) {
          failures.push({ app, screen: c.name, width, check: 'case', element: c.state, detail: `no screen state ${c.state} in e2e/screens/${app}` });
          return;
        }
        const st = { ...base, ...(c.path ? { path: c.path } : null), ...(c.fixtures ? { fixtures: [...(base.fixtures ?? []), ...c.fixtures] } : null) };
        const start = Date.now();
        const tag = { app, screen: c.name, width };
        try {
          const en = await measure(browser, served.origin, st, c, { locale: 'en', width, codes });
          for (const f of en.failures) failures.push({ ...tag, locale: 'en', ...f });
          for (const locale of locales) {
            const other = await measure(browser, served.origin, st, c, { locale, width, codes });
            if (other.dir !== 'rtl') failures.push({ ...tag, locale, check: 'direction', element: 'html', detail: `dir is ${other.dir}, not rtl` });
            for (const f of other.failures) failures.push({ ...tag, locale, ...f });
            for (const f of readMarks(en.shot, other.shot, en.marks, other.marks)) failures.push({ ...tag, locale, ...f });
            for (const f of compareSnapshots(en.shot, other.shot)) failures.push({ ...tag, locale, ...f });
            for (const check of c.checks ?? []) {
              for (const f of check.judge?.(en.data[check.name], other.data[check.name]) ?? []) failures.push({ ...tag, locale, ...f });
            }
            if (h.verbose) {
              const brief = (d) => JSON.stringify(d, (k, v) => (k === 'sides' ? `${v?.length ?? 0} one-sided lines` : v));
              h.log(`    ${c.name}@${width} en ${brief(en.data)}; ${locale} ${brief(other.data)}`);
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
