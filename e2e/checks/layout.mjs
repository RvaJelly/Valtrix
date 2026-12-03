// What every screen must get right at every width (DESIGN 12.1), the rules of site/tests/e2e.mjs:120-288 brought to
// react-native-web: no sideways scrolling, nothing outside the screen, no cut-off text, no console errors or
// warnings, nothing loaded from anywhere else.
//
// A failure is { check, element, detail }: `element` names what failed so known.json can list it (the element's
// test id, or a selector and its text), `check` is one of CHECKS.
export const CHECKS = ['sideways', 'outside', 'clipped', 'console', 'request'];

// Runs in the page: the layout part.
function measure() {
  const vw = document.documentElement.clientWidth;
  const out = { vw, scrollWidth: document.documentElement.scrollWidth, sideways: [], outside: [], clipped: [] };
  const ownText = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
  // The element's name for known.json: its test id, or the nearest test id above it, its tag and role, and its text.
  const name = (el) => {
    const id = el.getAttribute('data-testid');
    if (id) return `[data-testid="${id}"]`;
    const holder = el.parentElement?.closest('[data-testid]');
    const role = el.getAttribute('role');
    const label = el.getAttribute('aria-label');
    const own = `${el.tagName.toLowerCase()}${role ? `[role="${role}"]` : ''}${label ? `[aria-label="${label.slice(0, 40)}"]` : ''}`;
    const text = (ownText(el) || el.textContent.replace(/\s+/g, ' ').trim()).slice(0, 40);
    return `${holder ? `[data-testid="${holder.getAttribute('data-testid')}"] ` : ''}${own}${text ? ` "${text}"` : ''}`;
  };
  // A line cut off below a clamp is at least half a line high; a glyph's ascent or descent spilling a pixel or two
  // past the line box is not a hidden line.
  const hiddenLine = (s) => Math.max(2, (parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2) / 2);
  const scrollsSideways = (s) => ['auto', 'scroll'].includes(s.overflowX);
  const scrollsDown = (s) => ['auto', 'scroll'].includes(s.overflowY);
  if (out.scrollWidth > vw) out.sideways.push({ element: 'html', detail: `the page is ${out.scrollWidth} px wide on a ${vw} px screen` });
  for (const el of document.body.querySelectorAll('*')) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const style = getComputedStyle(el);
    // A list that scrolls down but is wider than its window: the screen moves sideways under a finger.
    if (scrollsDown(style) && !scrollsSideways(style) && style.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) {
      out.sideways.push({ element: name(el), detail: `${el.scrollWidth} px of content in ${el.clientWidth} px` });
    }
    if (rect.right > vw + 0.5 || rect.left < -0.5) {
      // Inside a row that scrolls sideways (a carousel) or cut by a box that is itself on the screen, it is not
      // outside the screen.
      let held = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX === 'visible' && s.overflow === 'visible') continue;
        const r = a.getBoundingClientRect();
        if (scrollsSideways(s) || (r.left >= -0.5 && r.right <= vw + 0.5)) {
          held = true;
          break;
        }
      }
      if (!held) out.outside.push({ element: name(el), detail: `${Math.round(rect.left)}..${Math.round(rect.right)} on a ${vw} px screen` });
    }
    const text = ownText(el);
    if (!text) continue;
    const cutsLine = ['hidden', 'clip'].includes(style.overflowX) || style.textOverflow === 'ellipsis';
    if (cutsLine && el.scrollWidth > el.clientWidth + 1) {
      out.clipped.push({ element: name(el), detail: `${el.scrollWidth} px of text in ${el.clientWidth} px` });
    } else if (style.webkitLineClamp !== 'none' && style.webkitLineClamp && el.scrollHeight > el.clientHeight + hiddenLine(style)) {
      out.clipped.push({ element: name(el), detail: `${el.scrollHeight} px of lines in ${el.clientHeight} px` });
    }
  }
  return out;
}

const matchesAny = (text, patterns) => patterns.some((p) => (p instanceof RegExp ? p.test(text) : text.includes(p)));

// Checks the page and what the harness saw while it loaded. `expectConsole`: patterns of console lines this state
// is meant to cause (lib/hooks.mjs). Returns the failures.
export async function layoutCheck(page, seen, { expectConsole = [] } = {}) {
  const r = await page.evaluate(measure);
  const out = [];
  for (const kind of ['sideways', 'outside', 'clipped']) for (const f of r[kind]) out.push({ check: kind, ...f });
  for (const line of [...seen.console, ...seen.errors.map((e) => `pageerror: ${e}`)]) {
    if (matchesAny(line, expectConsole)) continue;
    // Named by the line itself (without the numbers that change), so known.json can list one line.
    const first = line.split('\n')[0];
    out.push({ check: 'console', element: first.replace(/\d+/g, '#').slice(0, 160), detail: first.slice(0, 300) });
  }
  for (const url of seen.outside) out.push({ check: 'request', element: new URL(url).origin, detail: url.slice(0, 200) });
  // The same element failing the same way twice is one failure.
  const seenKeys = new Set();
  return out.filter((f) => {
    const key = `${f.check}|${f.element}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });
}
