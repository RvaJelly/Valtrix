// Renders the folder's HTML sources and the site's legal pages to PDF with the pre-installed Playwright Chromium.
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = process.argv[2];            // scratchpad/owner-folder
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'site-dist');
const OWNER = join(ROOT, 'owner');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.js': 'text/javascript' };

function serve(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const file = join(dir, p);
      if (!existsSync(file)) { res.statusCode = 404; return res.end('not found'); }
      res.setHeader('content-type', TYPES[extname(file)] || 'application/octet-stream');
      res.end(readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.emulateMedia({ colorScheme: 'light', media: 'print' });

async function pdf(url, out, opts = {}) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true, ...opts });
  console.log('wrote', out);
}

// 1. The folder's own pages.
const own = await serve(SRC);
mkdirSync(join(OWNER, '05 To do'), { recursive: true });
mkdirSync(join(OWNER, '08 Progress'), { recursive: true });
await pdf(`http://127.0.0.1:${own.port}/00-start-here.html`, join(OWNER, '00 Start here.pdf'));
await pdf(`http://127.0.0.1:${own.port}/05-everything-still-to-do.html`, join(OWNER, '05 To do', 'Everything still to do (22 December 2026).pdf'));
await pdf(`http://127.0.0.1:${own.port}/08-where-voltrix-stands.html`, join(OWNER, '08 Progress', 'Where Voltrix stands (22 December 2026).pdf'));
mkdirSync(join(OWNER, '10 Your system'), { recursive: true });
await pdf(`http://127.0.0.1:${own.port}/10-what-changed.html`, join(OWNER, '10 Your system', 'What changed since 14 October (16 December 2026).pdf'));
own.server.close();

if (process.env.SKIP_LEGAL === '1') { await browser.close(); process.exit(0); }

// 2. The legal pages as they are live (version 13 October 2026, text updated 16 December 2026), from the site built at main 6a805d8.
const site = await serve(DIST);
const legal = join(OWNER, '07 Terms and legal');
mkdirSync(legal, { recursive: true });
const margin = { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' };
for (const [file, name] of [
  ['terms.html', 'Terms of Service (version 13 October 2026).pdf'],
  ['privacy.html', 'Privacy Policy (version 13 October 2026).pdf'],
  ['health-and-safety.html', 'Health and Safety Notice (version 13 October 2026).pdf'],
  ['community-rules.html', 'Community Rules (version 13 October 2026).pdf'],
]) {
  await pdf(`http://127.0.0.1:${site.port}/${file}`, join(legal, name), { margin, preferCSSPageSize: false });
}
site.server.close();
await browser.close();
