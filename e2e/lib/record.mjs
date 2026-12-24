// What a sweep keeps of a screen (DESIGN 12.1): a full-height screenshot (the viewport sized to the content of the
// screen's scroll view), the visible text, every dialog's text and the accessibility tree.
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

import { watchReelSpinner } from './browser.mjs';

// Regions never compared: a video or camera picture, and the state's own list.
export const DEFAULT_MASKS = ['video', 'canvas'];

// The row of a story's progress bars: a photo story's bars fill from the moment the photo loaded, which is not the
// same page time on every run, so the stories states mask them. Matched by shape (a row of bars, each holding a fill
// whose width is a percentage), not by text, so it holds in every locale.
export const STORY_BARS = 'div:has(> div > div[style^="width:"][style$="%;"])';
const MAX_HEIGHT = 12000;

// The extra height the screen's main vertical scroll view needs to show all of its content, or 0.
async function hiddenHeight(page) {
  return page.evaluate(() => {
    let best = null;
    for (const el of document.querySelectorAll('*')) {
      const s = getComputedStyle(el);
      if (!['auto', 'scroll'].includes(s.overflowY)) continue;
      if (el.scrollHeight <= el.clientHeight + 1 || !el.checkVisibility()) continue;
      const r = el.getBoundingClientRect();
      const area = r.width * r.height;
      if (!best || area > best.area) best = { area, extra: el.scrollHeight - el.clientHeight };
    }
    return best ? Math.ceil(best.extra) : 0;
  });
}

// Grows the viewport until the main scroll view shows everything (lists that draw more rows as they grow need a few
// rounds). Returns the height used.
export async function growToContent(page, { settle = async () => {} } = {}) {
  const base = page.viewportSize();
  let height = base.height;
  for (let round = 0; round < 6; round += 1) {
    const extra = await hiddenHeight(page);
    if (extra <= 0 || height >= MAX_HEIGHT) break;
    height = Math.min(height + extra, MAX_HEIGHT);
    await page.setViewportSize({ width: base.width, height });
    await settle();
  }
  return height;
}

export async function screenshot(page, { masks = [] } = {}) {
  const mask = [...DEFAULT_MASKS, ...masks].map((sel) => page.locator(sel));
  return page.screenshot({ animations: 'disabled', caret: 'hide', mask, maskColor: '#FF00FF', scale: 'css' });
}

// Visible text, dialogs, accessibility tree and screenshot of the page as it is now; the viewport is put back.
// `spinner`: a reel's spinner was in view while they were taken (browser.mjs watchReelSpinner).
export async function record(page, seen, { masks = [], settle } = {}) {
  const base = page.viewportSize();
  const height = await growToContent(page, { settle });
  const spinnerSeen = await watchReelSpinner(page);
  const text = await page.evaluate(() => document.body.innerText.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
  const aria = await page.locator('body').ariaSnapshot().catch((e) => `(no accessibility tree: ${e.message.split('\n')[0]})`);
  const png = await screenshot(page, { masks });
  const spinner = await spinnerSeen();
  if (height !== base.height) await page.setViewportSize(base);
  return { text, aria, dialogs: seen.dialogs.map((d) => ({ ...d })), png, height, spinner };
}

// Compares two PNG screenshots at pixelmatch threshold 0.1: { same, pixels, total, diff (a PNG of the differences) }.
export function comparePng(a, b) {
  const x = PNG.sync.read(a);
  const y = PNG.sync.read(b);
  if (x.width !== y.width || x.height !== y.height) {
    return { same: false, pixels: null, total: x.width * x.height, detail: `size ${x.width}x${x.height} became ${y.width}x${y.height}` };
  }
  const diff = new PNG({ width: x.width, height: x.height });
  const pixels = pixelmatch(x.data, y.data, diff.data, x.width, x.height, { threshold: 0.1 });
  return { same: pixels === 0, pixels, total: x.width * x.height, diff: pixels ? PNG.sync.write(diff) : null, detail: pixels ? `${pixels} pixels differ` : '' };
}
