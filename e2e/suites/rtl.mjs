// The right-to-left suite (PLAN F6a, design-worldwide 5 and 12.1) for the parts identical in both apps. Each case
// opens one screen state in `en` and in each right-to-left --locale (ar-XB when none is given), at 360, 390 and
// 1280 px (or --width), and checks:
//   mirror     in each scope the case names (a component of components/*.tsx shared by both apps, found by test id
//              or role), an element at x with width w in en sits at W − x − w (±2 px) in ar-XB, W and x measured in
//              the scope, and its transform is the mirror image (a rotation turns the other way, a translateX
//              changes sign, the origin moves to the other side); an element whose width changed with its text
//              keeps its start edge, its end edge or its centre mirrored;
//   ltr-only   inside LtrOnly (data-ltr-only: the V mark's bars, the logo, the email code boxes, the play button)
//              an element sits where it does in en, relative to its LtrOnly, with the same transform;
//   chevrons   no chevron-forward glyph outside LtrOnly in ar-XB, except a back chevron (chevron-back in en, which
//              points the way back, to the right, in a right-to-left language); every chevron-forward of en is a
//              chevron-back there;
//   segmented  the pill sits under the chosen segment, and choosing another slides it the reading way (to the left
//              for a later segment in ar-XB);
//   toggle     each switch's knob sits at the mirror of its place in en (at the end when on, at the start when off),
//              and pressing one moves its knob the other way than in en (the web has no aria-checked to read);
//   chart      the line chart's time runs from the start edge (oldest point on the right in ar-XB), with its value
//              labels on the start side; the calorie ring and the macro bars are mirrored by the mirror check;
//   chips      the chosen chip is scrolled into view, the fade sits at the end edge, and it goes once the row is
//              scrolled to its end.
// The screen files around these components are F6b's and F6c's (rtl-coach, rtl-client), so the checks stay inside
// the scopes, except the chevrons of screens whose every chevron is drawn here (`chevrons: 'page'`). The owner centre
// (decision 19: English, so left to right in every language, DESIGN 5.4) is checked whole by the ltr-only check: its
// first page, a sheet opened in it, which wraps itself in LtrOnly again because a Modal is drawn outside the page, a
// toast raised in it, which the provider draws outside the page too, and an urgent report's alert, a toast in its
// English raised outside it.
//
// The helpers (snapshotPage, compareSnapshots, toggleCheck, segmentedCheck, chartCheck, chipsCheck) are exported for
// those suites. A check is { name, collect(page, { rtl }) → { failures, data }, judge(enData, rtlData) → failures }.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadFixtures } from '../fake/server.mjs';
import { ids } from '../fixtures/base.mjs';
import { raiseUrgentReport } from '../fixtures/shared-blocks.mjs';
import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { isKnown, loadStates, openState, pool, serveApp, stateUrl } from '../lib/harness.mjs';
import { appDir } from '../lib/paths.mjs';

export const name = 'rtl';

export const WIDTHS = [360, 390, 1280];
// How far an edge may be from where the mirror puts it.
export const TOLERANCE = 2;

const RTL_LANGUAGES = /^(ar|fa|he|ps|ckb|ur|yi|dv|sd|ug)(-|$)/;
export const isRightToLeft = (locale) => locale === 'ar-XB' || RTL_LANGUAGES.test(locale);

// ---------- In the page ----------

// What a page shows of the scopes and the chevrons: { W, scopes: { [selector]: [{ x, w, items }] }, glyphs }.
// A scope selector is CSS, or '@segmented' (a Segmented's tablist: it holds the sliding pill) or '@hscroll' (a
// view that scrolls sideways). Items are the scope's visible elements, by their path of child indexes.
function snapshotInPage({ scopes, glyphRoots, codes }) {
  const visible = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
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
  const transformOf = (el) => {
    const s = getComputedStyle(el);
    if (!s.transform || s.transform === 'none') return null;
    const m = new DOMMatrixReadOnly(s.transform);
    // The origin is measured in the element's own box (offsetWidth), not in its turned bounding box.
    return { m: [m.a, m.b, m.c, m.d, m.e, m.f], ox: parseFloat(s.transformOrigin), ow: el.offsetWidth };
  };
  const out = { W: document.documentElement.clientWidth, scopes: {}, glyphs: [] };
  for (const sel of scopes) {
    out.scopes[sel] = [];
    for (const scope of find(sel)) {
      const sr = visible(scope);
      if (!sr) continue;
      const items = [];
      for (const el of scope.querySelectorAll('*')) {
        const r = visible(el);
        if (!r) continue;
        // The LtrOnly the element draws in: its own parent's, or the scope when the scope is in one.
        const ltr = el.parentElement?.closest('[data-ltr-only]');
        let anchor = null;
        if (ltr && (ltr === scope || ltr.contains(scope))) anchor = scope;
        else if (ltr && scope.contains(ltr)) anchor = ltr;
        const ar = anchor ? anchor.getBoundingClientRect() : null;
        items.push({
          p: pathIn(el, scope),
          x: r.x,
          w: r.width,
          id: el.getAttribute('data-testid'),
          a: anchor ? pathIn(anchor, scope) : null,
          ax: ar?.x ?? null,
          aw: ar?.width ?? null,
          t: transformOf(el),
          // An icon's glyph: the font draws it the same in every direction, so its own rotation (the hang-up
          // phone's 135 degrees) is part of the drawing and is not mirrored.
          g: !el.children.length && /ionicons/i.test(getComputedStyle(el).fontFamily),
        });
      }
      out.scopes[sel].push({ x: sr.x, w: sr.width, id: scope.getAttribute('data-testid'), items });
    }
  }
  const roots = glyphRoots === 'page' ? [document.body] : glyphRoots.flatMap((sel) => find(sel));
  const seen = new Set();
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (seen.has(el) || el.children.length) continue;
      seen.add(el);
      const text = el.textContent;
      if (!text || text.length !== 1) continue;
      const name = codes[text.charCodeAt(0)];
      if (!name || !/ionicons/i.test(getComputedStyle(el).fontFamily) || !visible(el)) continue;
      out.glyphs.push({ p: pathIn(el, document.body), name, ltr: !!el.closest('[data-ltr-only]') });
    }
  }
  return out;
}

// ---------- Comparing en with a right-to-left locale ----------

const near = (a, b, tol = TOLERANCE) => Math.abs(a - b) <= tol;

// The mirror image of a 2D transform [a, b, c, d, e, f] about a vertical axis.
const mirrorMatrix = ([a, b, c, d, e, f]) => [a, -b, -c, d, -e, f];
const sameMatrix = (m, n) =>
  m.every((v, i) => (i < 4 ? Math.abs(v - n[i]) <= 0.01 : Math.abs(v - n[i]) <= TOLERANCE));
const IDENTITY = [1, 0, 0, 1, 0, 0];

// Where an item of the right-to-left page should sit, from the en item: mirrored in the scope, or where it was in
// its LtrOnly. Returns a reason it is not there, or null.
function placeProblem(en, rtl, enScope, rtlScope) {
  if (en.a !== null) {
    // In an LtrOnly: the same place in it, and the same transform.
    if (rtl.a === null) return 'is in an LtrOnly in en and not in the right-to-left page';
    const enX = en.x - en.ax;
    const rtlX = rtl.x - rtl.ax;
    if (!near(enX, rtlX)) return `sits at ${r(rtlX)} in its LtrOnly; in en at ${r(enX)} (it must not flip)`;
    const m = en.t?.m ?? IDENTITY;
    const n = rtl.t?.m ?? IDENTITY;
    if (!sameMatrix(m, n)) return `its transform is ${fmtM(n)}; in en ${fmtM(m)} (it must not flip)`;
    return null;
  }
  if (rtl.a !== null) return 'is in an LtrOnly in the right-to-left page and not in en';
  const enX = en.x - enScope.x;
  const rtlX = rtl.x - rtlScope.x;
  const W = rtlScope.w;
  const mirrored = W - enX - en.w;
  if (near(en.w, rtl.w)) {
    if (!near(rtlX, mirrored)) return `x ${r(rtlX)}, width ${r(rtl.w)} in a scope ${r(W)} wide; mirrored from en (x ${r(enX)}, width ${r(en.w)}) it is x ${r(mirrored)}`;
  } else {
    // A box sized by its text: its start edge, its end edge or its centre is mirrored.
    const start = near(rtlX + rtl.w, W - enX);
    const end = near(rtlX, mirrored);
    const centre = near(rtlX + rtl.w / 2, W - enX - en.w / 2);
    if (!start && !end && !centre) {
      return `x ${r(rtlX)} to ${r(rtlX + rtl.w)} in a scope ${r(W)} wide; en x ${r(enX)} to ${r(enX + en.w)} mirrored is ${r(mirrored)} to ${r(W - enX)} (neither edge nor the centre matches)`;
    }
  }
  if (en.g) return null;
  const m = en.t?.m ?? IDENTITY;
  const n = rtl.t?.m ?? IDENTITY;
  if (!sameMatrix(mirrorMatrix(m), n)) return `its transform is ${fmtM(n)}; the mirror of en's ${fmtM(m)} is ${fmtM(mirrorMatrix(m))}`;
  if (en.t && rtl.t && !near(rtl.t.ox, rtl.t.ow - en.t.ox, 1)) {
    return `its transform's origin is ${r(rtl.t.ox)} px from the left; mirrored from en it is ${r(rtl.t.ow - en.t.ox)}`;
  }
  return null;
}

const r = (n) => Math.round(n * 10) / 10;
const fmtM = (m) => `matrix(${m.map((v) => r(v)).join(', ')})`;

// The mirror and ltr-only failures of one page against en: [{ check, element, detail }].
export function compareSnapshots(en, rtl, { limit = 6 } = {}) {
  const failures = [];
  for (const [sel, enScopes] of Object.entries(en.scopes)) {
    const rtlScopes = rtl.scopes[sel] ?? [];
    if (enScopes.length !== rtlScopes.length) {
      failures.push({ check: 'mirror', element: sel, detail: `${enScopes.length} shown in en, ${rtlScopes.length} in the right-to-left page` });
      continue;
    }
    if (!enScopes.length) {
      failures.push({ check: 'mirror', element: sel, detail: 'nothing on the screen matches this scope' });
      continue;
    }
    enScopes.forEach((enScope, i) => {
      const rtlScope = rtlScopes[i];
      const label = `${sel}${enScopes.length > 1 ? `[${i}]` : ''}`;
      const byPath = new Map(rtlScope.items.map((it) => [it.p, it]));
      let missing = 0;
      const problems = [];
      for (const it of enScope.items) {
        const other = byPath.get(it.p);
        if (!other) {
          missing += 1;
          continue;
        }
        const why = placeProblem(it, other, enScope, rtlScope);
        if (why) problems.push({ check: it.a !== null ? 'ltr-only' : 'mirror', element: `${label} ${it.id ? `[data-testid="${it.id}"]` : `> ${it.p}`}`, detail: why });
      }
      // Text of another length may add or drop a wrapper here and there; a different screen does not pass.
      if (missing > Math.max(2, enScope.items.length * 0.1)) {
        failures.push({ check: 'mirror', element: label, detail: `${missing} of ${enScope.items.length} elements of en have no counterpart in the right-to-left page` });
      }
      failures.push(...problems.slice(0, limit));
      if (problems.length > limit) failures.push({ check: problems[limit].check, element: label, detail: `and ${problems.length - limit} more` });
    });
  }
  // Chevrons: a forward chevron in a right-to-left page only where en has a back chevron.
  const family = (name) => (/^chevron-forward/.test(name) ? 'forward' : /^chevron-back/.test(name) ? 'back' : null);
  const enAt = new Map(en.glyphs.map((g) => [g.p, g]));
  const rtlAt = new Map(rtl.glyphs.map((g) => [g.p, g]));
  for (const g of rtl.glyphs) {
    if (g.ltr || family(g.name) !== 'forward') continue;
    const was = enAt.get(g.p);
    if (was && family(was.name) === 'back') continue;
    failures.push({ check: 'chevrons', element: `body > ${g.p}`, detail: `${g.name} outside LtrOnly (en: ${was?.name ?? 'nothing there'})` });
  }
  for (const g of en.glyphs) {
    if (g.ltr || family(g.name) !== 'forward') continue;
    const now = rtlAt.get(g.p);
    if (now && family(now.name) === 'back') continue;
    if (now && family(now.name) === 'forward') continue; // reported above
    failures.push({ check: 'chevrons', element: `body > ${g.p}`, detail: `en's ${g.name} is ${now?.name ?? 'gone'} in the right-to-left page; it should be its chevron-back` });
  }
  return failures;
}

// The chevron, arrow and caret glyphs of Ionicons by code point, from the app's own copy of the font's map.
export function directionalGlyphs(app) {
  const file = join(appDir(app), 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');
  if (!existsSync(file)) throw new Error(`no Ionicons glyph map at ${file} (npm ci in apps/${app})`);
  const map = JSON.parse(readFileSync(file, 'utf8'));
  const codes = {};
  for (const [glyph, code] of Object.entries(map)) if (/^(chevron|arrow|caret)-(forward|back)/.test(glyph)) codes[code] = glyph;
  return codes;
}

export async function snapshotPage(page, { scopes = [], chevrons = null, codes }) {
  return page.evaluate(snapshotInPage, { scopes, glyphRoots: chevrons === 'page' ? 'page' : (chevrons ?? []), codes });
}

// ---------- Interactions ----------

// Polls fn in the page until it returns something truthy, or gives the last value after `ms`.
async function settle(page, fn, arg, ms = 3000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < ms) {
    last = await page.evaluate(fn, arg);
    if (last?.done) return last;
    await new Promise((res) => setTimeout(res, 100));
  }
  return last;
}

// Each switch's knob against its track: [{ id, dim, knob (its centre minus the track's centre) }]. The web drops
// accessibilityState (react-native-web 0.21 reads aria-* props only), so a switch's state is read from en: the
// right-to-left page must show every knob on the other side, and a press must move it the other way.
function switchesInPage() {
  return [...document.querySelectorAll('[role="switch"]')]
    .filter((s) => s.checkVisibility())
    .map((s) => {
      const track = s.firstElementChild;
      const knob = track?.firstElementChild;
      if (!track || !knob) return null;
      const t = track.getBoundingClientRect();
      const k = knob.getBoundingClientRect();
      return { id: s.getAttribute('data-testid'), dim: Number(getComputedStyle(s).opacity) < 0.9, knob: k.x + k.width / 2 - (t.x + t.width / 2) };
    })
    .filter(Boolean);
}

async function knobsAtRest(page, index) {
  let last = null;
  for (let i = 0; i < 20; i++) {
    const now = await page.evaluate(switchesInPage);
    if (last && near(last[index].knob, now[index].knob, 0.5) && !near(now[index].knob, 0, 1)) return now;
    last = now;
    await new Promise((res) => setTimeout(res, 100));
  }
  return last;
}

// The knobs, then the one named (or the first that is not dimmed) pressed: { failures, data: { before, index, moved } }.
export const toggleCheck = (press = null) => ({
  name: 'toggle',
  async collect(page) {
    const before = await page.evaluate(switchesInPage);
    if (!before.length) return { failures: [{ check: 'toggle', element: '[role="switch"]', detail: 'no switch on the screen' }] };
    const index = press ? before.findIndex((s) => s.id === press) : before.findIndex((s) => !s.dim);
    if (index < 0) return { failures: [{ check: 'toggle', element: press ?? '[role="switch"]', detail: 'no switch to press' }] };
    await page.locator('[role="switch"]').filter({ visible: true }).nth(index).click();
    const start = Date.now();
    let after = await page.evaluate(switchesInPage);
    while (near(after[index].knob, before[index].knob, 1) && Date.now() - start < 3000) {
      await new Promise((res) => setTimeout(res, 100));
      after = await page.evaluate(switchesInPage);
    }
    after = await knobsAtRest(page, index);
    const moved = after[index].knob - before[index].knob;
    const failures = Math.abs(moved) < 5 ? [{ check: 'toggle', element: switchName(before[index], index), detail: 'pressing it did not move its knob' }] : [];
    return { failures, data: { before, index, moved } };
  },
  // Every knob on the other side of its track, and the pressed one moving the other way.
  judge(en, rtl) {
    const failures = [];
    if (!en || !rtl) return failures;
    en.before.forEach((s, i) => {
      const o = rtl.before[i];
      if (!o) return;
      if (!near(o.knob, -s.knob)) failures.push({ check: 'toggle', element: switchName(s, i), detail: `its knob sits ${r(o.knob)} px from the track's centre; in en ${r(s.knob)}, so the mirror is ${r(-s.knob)}` });
    });
    if (Math.abs(rtl.moved) < 5 || Math.sign(rtl.moved) === Math.sign(en.moved)) {
      failures.push({ check: 'toggle', element: switchName(en.before[en.index], en.index), detail: `pressed, its knob moved ${r(rtl.moved)} px; in en ${r(en.moved)}, so it should move ${r(-en.moved)}` });
    }
    return failures;
  },
});

const switchName = (s, i) => (s.id ? `[data-testid="${s.id}"]` : `[role="switch"][${i}]`);

// The Segmented's tabs and pill: { tabs: [{ x, w, dim }], pill: { x, w } }.
function segmentedInPage(pick = null) {
  const list = [...document.querySelectorAll('[role="tablist"]')].find((t) =>
    [...t.children].some((c) => c.getAttribute('role') !== 'tab' && getComputedStyle(c).position === 'absolute'),
  );
  if (!list) return null;
  const tabEls = [...list.querySelectorAll('[role="tab"]')];
  if (pick !== null) tabEls[pick].setAttribute('data-e2e-pick', 'segment');
  const tabs = tabEls.map((t) => {
    const b = t.getBoundingClientRect();
    return { x: b.x, w: b.width, dim: t.getAttribute('aria-disabled') === 'true' };
  });
  const p = [...list.children].find((c) => c.getAttribute('role') !== 'tab' && getComputedStyle(c).position === 'absolute').getBoundingClientRect();
  return { tabs, pill: { x: p.x, w: p.width } };
}

const centre = (b) => b.x + b.w / 2;
// The segment under the pill (the chosen one: the web drops aria-selected), or -1 when the pill is between two.
const chosen = (s) => s.tabs.findIndex((t) => near(centre(t), centre(s.pill)));

// The pill under a segment; the segment furthest from it chosen: { failures, data: { from, to, moved } }.
export const segmentedCheck = () => ({
  name: 'segmented',
  async collect(page) {
    const el = '@segmented';
    const before = await page.evaluate(segmentedInPage, null);
    if (!before) return { failures: [{ check: 'segmented', element: el, detail: 'no Segmented with a pill on the screen' }] };
    const from = chosen(before);
    if (from < 0) return { failures: [{ check: 'segmented', element: el, detail: `the pill (centre ${r(centre(before.pill))}) is under no segment` }] };
    const others = before.tabs.map((t, i) => i).filter((i) => i !== from);
    const to = others.reduce((a, b) => (Math.abs(b - from) > Math.abs(a - from) ? b : a));
    await page.evaluate(segmentedInPage, to);
    await page.click('[data-e2e-pick="segment"]');
    // A new theme draws the app again: the pill is back once the row is measured.
    const start = Date.now();
    let after = await page.evaluate(segmentedInPage, null);
    while ((!after || chosen(after) !== to) && Date.now() - start < 5000) {
      await new Promise((res) => setTimeout(res, 100));
      after = await page.evaluate(segmentedInPage, null);
    }
    if (!after) return { failures: [{ check: 'segmented', element: el, detail: `after choosing segment ${to + 1}, no Segmented with a pill is left` }] };
    const failures = [];
    if (chosen(after) !== to) {
      failures.push({ check: 'segmented', element: el, detail: `after choosing segment ${to + 1}, the pill (centre ${r(centre(after.pill))}) is not under it (centre ${r(centre(after.tabs[to]))})` });
    }
    return { failures, data: { from, to, moved: centre(after.pill) - centre(before.pill) } };
  },
  // The same segment chosen at the start, and the pill sliding the other way.
  judge(en, rtl) {
    if (!en || !rtl) return [];
    const failures = [];
    const el = '@segmented';
    if (en.from !== rtl.from) failures.push({ check: 'segmented', element: el, detail: `segment ${rtl.from + 1} is chosen; in en segment ${en.from + 1}` });
    // A later segment lies towards the end: right in en, left here.
    const later = en.to > en.from;
    if (later !== en.moved > 0) failures.push({ check: 'segmented', element: el, detail: `in en the pill moved ${r(en.moved)} px to segment ${en.to + 1} from ${en.from + 1}` });
    if (!near(rtl.moved, -en.moved)) failures.push({ check: 'segmented', element: el, detail: `choosing segment ${rtl.to + 1} moved the pill ${r(rtl.moved)} px; in en ${r(en.moved)}, so it should move ${r(-en.moved)}` });
    return failures;
  },
});

// A check that reads one page only: { name, collect } with collect returning failures.
const single = (checkName, fn) => ({ name: checkName, async collect(page, o) { return { failures: await fn(page, o) }; } });

// The line chart: oldest point on the start side, value labels on the start side.
function chartInPage() {
  const chart = document.querySelector('[data-testid="line-chart"]');
  if (!chart) return null;
  const frame = chart.firstElementChild;
  const [gutter, plot] = frame.children;
  const dots = [...plot.querySelectorAll('div')].filter((d) => {
    const b = d.getBoundingClientRect();
    return Math.round(b.width) === 6 && Math.round(b.height) === 6;
  });
  const g = gutter.getBoundingClientRect();
  const p = plot.getBoundingClientRect();
  const c = (d) => {
    const b = d.getBoundingClientRect();
    return b.x + b.width / 2;
  };
  return { gutter: g.x + g.width / 2, plot: p.x + p.width / 2, first: dots.length ? c(dots[0]) : null, last: dots.length ? c(dots[dots.length - 1]) : null, dots: dots.length };
}

export async function chartCheck(page, { rtl }) {
  const c = await page.evaluate(chartInPage);
  const el = '[data-testid="line-chart"]';
  if (!c) return [{ check: 'chart', element: el, detail: 'no line chart on the screen' }];
  const failures = [];
  if (rtl ? c.gutter < c.plot : c.gutter > c.plot) failures.push({ check: 'chart', element: el, detail: `the value labels are on the ${rtl ? 'left' : 'right'}; they belong on the start side` });
  if (c.dots < 2) failures.push({ check: 'chart', element: el, detail: `${c.dots} point(s) drawn; the case needs two or more` });
  else if (rtl ? c.first < c.last : c.first > c.last) failures.push({ check: 'chart', element: el, detail: `the oldest point (x ${r(c.first)}) is ${c.first < c.last ? 'left' : 'right'} of the newest (x ${r(c.last)}); time runs from the start edge` });
  return failures;
}

// The sideways chips row with the chosen chip: in view, the fade at the end edge, and gone at the end.
// The chosen chip is the one drawn inverted: the web drops aria-selected (react-native-web 0.21).
function chipsInPage() {
  const rows = [...document.querySelectorAll('div')].filter((d) => ['auto', 'scroll'].includes(getComputedStyle(d).overflowX));
  let row = null;
  let chip = null;
  for (const v of rows) {
    const chips = [...v.querySelectorAll('[role="button"]')];
    const fills = chips.map((c) => getComputedStyle(c.firstElementChild ?? c).backgroundColor);
    const odd = chips.filter((c, i) => fills.filter((f) => f === fills[i]).length === 1);
    if (chips.length > 2 && odd.length === 1) {
      row = v;
      chip = odd[0];
      break;
    }
  }
  if (!chip) return null;
  row.setAttribute('data-e2e-chips', '1');
  const fade = [...row.parentElement.children].find((c) => c !== row && /gradient/.test(getComputedStyle(c).backgroundImage));
  const b = chip.getBoundingClientRect();
  const v = row.getBoundingClientRect();
  const f = fade?.checkVisibility() ? fade.getBoundingClientRect() : null;
  return {
    chip: { x: b.x, w: b.width },
    row: { x: v.x, w: v.width },
    scrollLeft: row.scrollLeft,
    room: row.scrollWidth - row.clientWidth,
    fade: f ? { x: f.x, w: f.width } : null,
  };
}

export async function chipsCheck(page, { rtl }) {
  const el = 'chips';
  const c = await page.evaluate(chipsInPage);
  if (!c) return [{ check: 'chips', element: el, detail: 'no chosen chip in a sideways row on the screen' }];
  const failures = [];
  if (c.chip.x < c.row.x - 1 || c.chip.x + c.chip.w > c.row.x + c.row.w + 1) {
    failures.push({ check: 'chips', element: el, detail: `the chosen chip (x ${r(c.chip.x)} to ${r(c.chip.x + c.chip.w)}) is not in view in its row (x ${r(c.row.x)} to ${r(c.row.x + c.row.w)}, scrolled ${r(c.scrollLeft)})` });
  }
  if (c.room <= 1) return failures;
  const atEnd = Math.abs(c.scrollLeft) >= c.room - 2;
  if (!atEnd) {
    if (!c.fade) failures.push({ check: 'chips', element: el, detail: 'the row is not at its end but shows no fade' });
    else if (rtl ? !near(c.fade.x, c.row.x) : !near(c.fade.x + c.fade.w, c.row.x + c.row.w)) {
      failures.push({ check: 'chips', element: el, detail: `the fade (x ${r(c.fade.x)} to ${r(c.fade.x + c.fade.w)}) is not at the row's end edge` });
    }
  }
  // Scrolled to its end (left in ar-XB, where offsets are negative), the fade goes.
  await page.evaluate((rtl) => {
    const row = document.querySelector('[data-e2e-chips]');
    row.scrollLeft = (rtl ? -1 : 1) * (row.scrollWidth - row.clientWidth);
  }, rtl);
  const after = await settle(page, () => {
    const row = document.querySelector('[data-e2e-chips]');
    const fade = [...row.parentElement.children].find((c) => c !== row && /gradient/.test(getComputedStyle(c).backgroundImage));
    return { done: !fade || !fade.checkVisibility(), scrollLeft: row.scrollLeft };
  });
  if (!after.done) failures.push({ check: 'chips', element: el, detail: `scrolled to its end (offset ${r(after.scrollLeft)}), the row still shows the fade` });
  return failures;
}

// ---------- Cases ----------

// A case: { name, state (a state of screens/<app>/*.mjs) or path override, before (steps on the fake and the page
// before the app loads), scopes, chevrons ('page' or scope selectors), act (steps after the screen is ready), checks
// (interactions) }.
const SETTINGS_ROWS = '[data-testid^="settings-"][role="button"]';
const DIALOG = '[role="dialog"][aria-modal="true"]';

async function sendResetCode(page) {
  const field = page.locator('input[type="email"]');
  await field.fill('e2e-rtl@example.com');
  await field.press('Enter');
  await page.locator('[data-testid="email-code"]').waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('[data-testid="email-code"]').fill('1234');
}

async function openComments(page) {
  // The second of the reel's side actions (Like, Comments, Share, More), by place, not by its words.
  await page.locator('[data-testid="reel-view"]').first().evaluate((reel) => {
    const side = [...reel.querySelectorAll('div')].find(
      (d) => [...d.children].filter((c) => c.getAttribute('role') === 'button').length === 4 && d.children.length === 4,
    );
    side.children[1].setAttribute('data-e2e-pick', 'comments');
  });
  await page.click('[data-e2e-pick="comments"]');
  await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 10000 });
}

// The legal reader (components/legal/legal-reader.tsx) reached through document links: the terms screen's Privacy
// Policy, then its link to the Community Rules, so the reader shows its back chevron (to the Privacy Policy).
async function openReader(page) {
  await page.locator('[data-testid="terms-doc-privacy"]').click();
  await page.locator('[data-testid="privacy-doc-community"]').click();
  await page.locator('[data-testid="legal-reader-back"]').waitFor({ state: 'visible', timeout: 10000 });
}
const READER_BAR = '[data-testid="legal-reader"] > :first-child';

// Thandi made the owner, before the app loads: her profile's is_admin, which only the database sets
// (my_account_status answers owner from it). On the web the owner centre asks with the browser's confirm before it
// opens (lib/owner-confirm.web.ts), and the harness dismisses every dialog, so here confirm answers yes. The owner_*
// functions have no fixture, so each owner page shows its "Couldn’t load" note with its own parts around it: what is
// checked is that the page stays left to right, whatever it holds.
async function asOwner(s) {
  const me = s.fake.db.rows('profiles').find((p) => p.id === ids.thandi);
  me.is_admin = true;
  await s.page.addInitScript(() => {
    window.confirm = () => true;
  });
}

// A sheet opened in the owner centre: the Blocked page's "Add a block".
async function openAddBlock(page) {
  await page.locator('[data-testid="blocked-add"]').click();
  await page.locator(DIALOG).waitFor({ state: 'visible', timeout: 10000 });
}

// A toast raised in the owner centre: the Activity page's "Check the log", whose owner_audit_verify has no fixture, so
// the page says why in a toast. The toast is drawn by the provider at the app's root, outside the owner centre's
// LtrOnly; it is left to right because it was raised inside one (components/toast.tsx). It shows for 2.5 s: measured
// once it has come in.
const TOAST = '[data-testid="toast"]';
async function toastIn(page) {
  const toast = page.locator(TOAST);
  await toast.waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(sel).firstElementChild).opacity === '1', TOAST, { timeout: 5000 });
}
async function raiseToast(page) {
  await page.locator('[data-testid="activity-check"]').click();
  await toastIn(page);
}

// An urgent report's alert, raised outside the owner centre (lib/owner-alerts.tsx, on any page while the owner is
// signed in): the database's inbox broadcast to the owner (PLAN X1). owner_report has no fixture, so the toast says
// "Urgent report", the owner centre's English, so it is left to right in every language (the toast's `ltr`).
async function raiseAlert(page, s) {
  await raiseUrgentReport(s, ids.thandi);
  await toastIn(page);
}

const SHARED = [
  { name: 'settings', state: 'settings', scopes: [SETTINGS_ROWS], chevrons: 'page' },
  { name: 'appearance', state: 'settings-appearance', scopes: ['@segmented'], chevrons: 'page', checks: [segmentedCheck()] },
  { name: 'switches', state: 'settings-notifications', scopes: ['[role="switch"]'], checks: [toggleCheck('push-message-text')] },
  { name: 'terms', state: 'terms', scopes: ['[data-testid^="terms-check-"]', '[data-testid^="terms-doc-"]', '[data-ltr-only]'], chevrons: 'page' },
  { name: 'email-code', state: 'forgot-password', act: sendResetCode, scopes: ['[data-ltr-only]'] },
  { name: 'chat', state: 'chat', scopes: ['body'], chevrons: 'page' },
  // The call screen, waited for as the cases above wait for theirs. In Voltrix Coach the inbox can open a second call
  // screen for the same ringing call while the one the address opened starts (lib/chat-live.tsx ring()); the one
  // behind stays hidden with its own menu button, so the wait is for a visible one.
  {
    name: 'call',
    state: 'call',
    act: (page) => page.locator('[data-testid="call-more"]').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 10000 }),
    scopes: ['body'],
    chevrons: 'page',
  },
  { name: 'reel', state: 'reel', scopes: ['[data-testid="reel-view"]'] },
  { name: 'comments', state: 'reel', act: openComments, scopes: ['[role="dialog"][aria-modal="true"]'], chevrons: ['[role="dialog"][aria-modal="true"]'] },
  // The reader's bar mirrored (its back chevron at the start, pointing the reading way back; Close at the end).
  { name: 'legal-reader', state: 'terms', act: openReader, scopes: [READER_BAR], chevrons: ['[data-testid="legal-reader"]'] },
];

export const CASES = {
  coach: [
    ...SHARED,
    // The chat list (components/chat-list.tsx), row by row: the screen around it is the coach's own.
    { name: 'chat-list', state: 'messages', scopes: ['[role="button"][aria-label*=". "]'] },
    // The rows of Needs you and the stat strip (ui.tsx); the button over a row's end is components/needs-you-row.tsx.
    {
      name: 'home',
      state: 'home',
      scopes: ['[data-testid^="needs-you-"][role="button"]:not([data-testid^="needs-you-action-"])', '[data-testid^="stat-"]'],
    },
    // At 360 the Cancelled chip starts off screen, so the row scrolls to it.
    {
      name: 'chips',
      state: 'client-sessions',
      path: `/clients/${ids.linkSipho}/sessions?show=cancelled`,
      scopes: ['@hscroll'],
      checks: [single('chips', chipsCheck)],
    },
    // The owner centre's first page ((app)/owner/_layout.tsx wraps its stack in LtrOnly): every element where it is
    // in en, and no chevron outside the LtrOnly.
    { name: 'owner', state: 'home', path: '/owner', before: asOwner, scopes: ['[data-ltr-only]'], chevrons: 'page' },
    // A sheet opened in it (components/sheet.tsx): a Modal, drawn outside the page's LtrOnly, so it wraps its content
    // in an LtrOnly of its own; every element of the sheet where it is in en.
    {
      name: 'owner-sheet',
      state: 'home',
      path: '/owner/blocked',
      before: asOwner,
      act: openAddBlock,
      scopes: [`${DIALOG} [data-ltr-only]`],
      chevrons: [DIALOG],
    },
    // A toast raised in it: drawn outside the page's LtrOnly, in an LtrOnly of its own; every element of the toast
    // where it is in en.
    { name: 'owner-toast', state: 'home', path: '/owner/activity', before: asOwner, act: raiseToast, scopes: [`${TOAST}[data-ltr-only]`] },
    // An urgent report's alert raised on the home page, outside the owner centre: left to right all the same.
    { name: 'owner-alert', state: 'home', before: asOwner, act: raiseAlert, scopes: [`${TOAST}[data-ltr-only]`] },
  ],
  client: [
    ...SHARED,
    { name: 'chat-list', state: 'chats', scopes: ['[role="button"][aria-label*=". "]'] },
    { name: 'chart', state: 'progress', scopes: ['[data-testid="line-chart"]', '@segmented'], checks: [single('chart', chartCheck), segmentedCheck()] },
    { name: 'day-summary', state: 'nutrition', scopes: ['[data-testid="day-summary"]'] },
  ],
};

// ---------- Running ----------

// Opens a case's state as openState does (lib/harness.mjs), with the case's `before` steps between making the page
// and loading the app.
async function openCase(browser, origin, st, c, { locale, width }) {
  if (!c.before) return openState(browser, origin, st, { locale, width, pause: false });
  const fixtures = [...(await loadFixtures(['base'])), ...(await loadFixtures(st.fixtures ?? []))];
  const s = await openScreen(browser, {
    origin,
    fixtures,
    as: st.as ?? null,
    hooks: st.hooks ?? {},
    storage: st.storage,
    clock: st.clock,
    colorScheme: st.colorScheme,
    width,
  });
  s.fixtures = fixtures;
  try {
    await c.before(s);
    await s.page.goto(stateUrl(origin, st.path, locale));
    s.ready = await waitReady(s.page, s.fake);
    if (st.act) {
      await st.act(s.page, s);
      s.ready = await waitReady(s.page, s.fake);
    }
  } catch (e) {
    await s.context.close();
    throw e;
  }
  return s;
}

async function measure(browser, origin, st, c, { locale, width, codes }) {
  const s = await openCase(browser, origin, st, c, { locale, width });
  try {
    const failures = [];
    if (!s.ready.ready) failures.push({ check: 'ready', element: 'page', detail: `not ready after ${s.ready.ms} ms` });
    if (c.act) {
      await c.act(s.page, s);
      await waitReady(s.page, s.fake, { timeout: 10000, quiet: 300 });
    }
    const dir = await s.page.evaluate(() => document.documentElement.dir || 'ltr');
    const shot = await snapshotPage(s.page, { scopes: c.scopes ?? [], chevrons: c.chevrons ?? null, codes });
    const rtl = dir === 'rtl';
    const data = {};
    for (const check of c.checks ?? []) {
      const res = await check.collect(s.page, { rtl });
      failures.push(...res.failures);
      data[check.name] = res.data;
    }
    return { dir, shot, failures, data };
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
  const browser = await launch();
  try {
    for (const app of h.apps) {
      const states = new Map((await loadStates(app)).map((s) => [s.name, s]));
      const pick = h.screens ? new RegExp(`^(${h.screens.split(',').map((g) => g.trim().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).join('|')})$`) : null;
      const cases = (CASES[app] ?? []).filter((c) => !pick || pick.test(c.name));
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
              for (const f of compareSnapshots(en.shot, other.shot)) failures.push({ ...tag, locale, ...f });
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
    }
  } finally {
    await browser.close();
  }
  const known = failures.filter((f) => isKnown(h.known ?? [], f.app, f));
  return { ok: failures.length === known.length, failures: failures.filter((f) => !known.includes(f)), known };
}
