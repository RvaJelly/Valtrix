// Small pages for the harness's own tests: each written to a temporary folder, served like an app build and opened
// the way a screen state is (lib/browser.mjs), so a check sees what it sees in a sweep.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { launch, openScreen, waitReady } from '../lib/browser.mjs';
import { serveDir } from '../lib/serve.mjs';

export async function pages(files, { fonts } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-pages-'));
  for (const [name, html] of Object.entries(files)) {
    writeFileSync(join(dir, name), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0">${html}<div id="root"><span></span></div></body></html>`);
  }
  const served = await serveDir(dir);
  const browser = await launch(fonts === undefined ? {} : { fonts });
  return {
    origin: served.origin,
    browser,
    async open(name, { width = 360 } = {}) {
      const s = await openScreen(browser, { origin: served.origin, fixtures: [], as: null, width });
      await s.page.goto(`${served.origin}/${name}`);
      await waitReady(s.page, s.fake, { timeout: 5000, quiet: 200 });
      return s;
    },
    async close() {
      await browser.close();
      await served.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
