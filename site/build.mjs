// Builds getvoltrix.app into site/dist: the company page, the invite page, the legal pages (from the apps' own
// files), support, account deletion, App Links files once the apps' IDs exist, and Cloudflare Pages' _headers
// and _redirects. Then it lists what is still missing before launch.
//
//   node site/build.mjs [--out <dir>] [--config <file>] [--strict] [--quiet]
//     --strict   fail when anything is still missing before launch (for the launch build)
//
// Needs Node 22 and TypeScript (npm ci --prefix site); reads nothing from the network.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { businessForLegal, launchWarnings, loadConfig } from './lib/config.mjs';
import { LEGAL_PAGES } from './lib/html.mjs';
import { loadLegalContent, loadTypeScript, makeParts, renderPrivacyPolicy } from './lib/legal.mjs';
import { deletePage, homePage, invitePage, legalPage, notFoundPage, supportPage } from './lib/pages.mjs';
import { parseHeaders, parseRedirects } from './lib/serve.mjs';
import { appleAppSiteAssociation, assetLinks } from './lib/well-known.mjs';

const SITE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(SITE, '..');
const FONTS = join(REPO, 'apps/client/public/fonts');
// The client app's web fonts (design-worldwide §6.3, §9.2): the Latin files, the subsets for the other letters
// (site.css gives each its unicode-range) and the Arabic-script families. Their licences (OFL) are copied to fonts/
// below.
const FONT_FILES = [
  'Inter-Regular.woff2',
  'Inter-Medium.woff2',
  'Inter-SemiBold.woff2',
  'ChakraPetch-SemiBold.woff2',
  'ChakraPetch-Bold.woff2',
  ...['Regular', 'Medium', 'SemiBold'].flatMap((w) =>
    ['latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'vietnamese'].map((s) => `Inter-${w}-${s}.woff2`),
  ),
  ...['SemiBold', 'Bold'].flatMap((w) => ['latin-ext', 'vietnamese'].map((s) => `ChakraPetch-${w}-${s}.woff2`)),
  'NotoKufiArabic-SemiBold.woff2',
  'NotoKufiArabic-Bold.woff2',
  'NotoNastaliqUrdu-Regular.woff2',
  'NotoNastaliqUrdu-Bold.woff2',
];

export function build({ out = join(SITE, 'dist'), configFile = join(SITE, 'config.json'), strict = false } = {}) {
  const config = loadConfig(configFile);
  const ts = loadTypeScript(SITE, REPO);
  const legal = loadLegalContent(ts, REPO);
  const business = businessForLegal(config);
  const parts = makeParts({ business, version: legal.TERMS_VERSION });

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const written = [];
  const write = (path, content) => {
    const file = join(out, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    written.push(path);
  };

  // Files under /assets/ carry a hash of their content in their name, so they can be cached for a year.
  const assets = new Map();
  const addAsset = (name, content) => {
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
    const ext = extname(name);
    const url = `/assets/${basename(name, ext)}.${hash}${ext}`;
    write(url.slice(1), content);
    assets.set(name, url);
    return url;
  };
  const asset = (name) => {
    if (!assets.has(name)) throw new Error(`No asset called ${name}`);
    return assets.get(name);
  };

  for (const font of FONT_FILES) addAsset(`fonts/${font}`, readFileSync(join(FONTS, font)));
  const licences = ['OFL-Inter.txt', 'OFL-ChakraPetch.txt', 'OFL-NotoKufiArabic.txt', 'OFL-NotoNastaliqUrdu.txt'];
  for (const licence of licences) write(`fonts/${licence}`, readFileSync(join(FONTS, licence)));
  for (const img of readdirSync(join(SITE, 'src/img')))
    addAsset(`img/${img}`, readFileSync(join(SITE, 'src/img', img)));
  const css = readFileSync(join(SITE, 'src/site.css'), 'utf8').replace(
    /url\('asset:([^']+)'\)/g,
    (_, name) => `url('${asset(name)}')`,
  );
  addAsset('site.css', css);
  const qr = addAsset('qr.js', readFileSync(join(SITE, 'src/qr.js')));

  // The invite page's languages: every language has every English key, and nothing else.
  const index = JSON.parse(readFileSync(join(SITE, 'src/i/l/index.json'), 'utf8'));
  const strings = {};
  for (const { code, name } of index.languages) {
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(code) || !name)
      throw new Error(`i/l/index.json: bad language ${code}`);
    strings[code] = JSON.parse(readFileSync(join(SITE, 'src/i/l', `${code}.json`), 'utf8'));
  }
  if (!strings.en) throw new Error('i/l/index.json must list English (en).');
  const keys = Object.keys(strings.en).sort().join();
  for (const [code, s] of Object.entries(strings)) {
    if (Object.keys(s).sort().join() !== keys)
      throw new Error(`i/l/${code}.json doesn't have exactly the keys of en.json.`);
    for (const [k, v] of Object.entries(s))
      if (typeof v !== 'string' || !v.trim()) throw new Error(`i/l/${code}.json: "${k}" is empty.`);
    write(`i/l/${code}.json`, `${JSON.stringify(s, null, 2)}\n`);
  }
  write('i/l/index.json', `${JSON.stringify(index, null, 2)}\n`);

  const c = config.client;
  const site = {
    client: {
      playUrl: c.playUrl,
      appStoreId: c.appStoreId,
      msStoreUrl: c.msStoreUrl,
      webUrl: c.webUrl,
      apkUrl: c.apkUrl,
      opensInviteLinks: c.opensInviteLinks,
    },
    languages: index.languages,
    rtl: index.rtl,
    aliases: index.aliases,
    strings: '/i/l/{lang}.json',
    qr,
    en: strings.en,
  };
  const inviteScript = addAsset(
    'invite.js',
    `var VOLTRIX_SITE = ${JSON.stringify(site)};\n${readFileSync(join(SITE, 'src/invite.js'), 'utf8')}`,
  );

  const docPath = (id) => LEGAL_PAGES.find((p) => p.id === id)?.path ?? null;
  const ctx = {
    config,
    legal,
    parts,
    asset,
    year: new Date().getUTCFullYear(),
    strings,
    languages: index.languages,
    inviteScript,
  };
  ctx.privacyHtml = renderPrivacyPolicy(ts, REPO, { business, legal, parts, docPath });

  write('index.html', homePage(ctx));
  for (const p of LEGAL_PAGES) write(`${p.path.slice(1)}.html`, legalPage(ctx, p));
  write('support.html', supportPage(ctx));
  write('delete-account.html', deletePage(ctx));
  write('404.html', notFoundPage(ctx));
  write('i/index.html', invitePage(ctx));

  const pages = ['/', ...LEGAL_PAGES.map((p) => p.path), '/support', '/delete-account'];
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${config.origin}/sitemap.xml\n`);
  write(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
      .map((p) => `  <url><loc>${config.origin}${p}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
  );

  // Cloudflare Pages' rules, checked the way the local server reads them.
  for (const name of ['_headers', '_redirects']) {
    const text = readFileSync(join(SITE, name), 'utf8');
    if (name === '_headers') parseHeaders(text);
    else parseRedirects(text);
    write(name, text);
  }

  const links = assetLinks(config);
  if (links) write('.well-known/assetlinks.json', `${JSON.stringify(links, null, 2)}\n`);
  const aasa = appleAppSiteAssociation(config);
  if (aasa) write('.well-known/apple-app-site-association', `${JSON.stringify(aasa, null, 2)}\n`);

  const warnings = launchWarnings(config, legal.BUSINESS);
  if (strict && warnings.length) {
    throw new Error(`Not ready for launch:\n${warnings.map((w) => `  - ${w}`).join('\n')}`);
  }
  const bytes = written.reduce((sum, f) => sum + statSync(join(out, f)).size, 0);
  return { out, files: written.sort(), bytes, warnings, pages };
}

function main() {
  const { values } = parseArgs({
    options: {
      out: { type: 'string' },
      config: { type: 'string' },
      strict: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
    },
  });
  const result = build({
    out: values.out ? resolve(values.out) : undefined,
    configFile: values.config ? resolve(values.config) : undefined,
    strict: values.strict,
  });
  if (values.quiet) return;
  const where = relative(process.cwd(), result.out) || '.';
  console.log(
    `Built ${where}: ${result.pages.length} pages and the invite page, ${result.files.length} files, ${Math.round(result.bytes / 1024)} KB.`,
  );
  console.log(
    result.files.some((f) => f.startsWith('.well-known/'))
      ? `Link files: ${result.files.filter((f) => f.startsWith('.well-known/')).join(', ')}`
      : 'Link files: none yet (no app IDs in config.json).',
  );
  if (result.warnings.length) {
    console.log(`\nStill missing before launch (${result.warnings.length}):`);
    for (const w of result.warnings) console.log(`  - ${w}`);
  } else console.log('\nNothing missing before launch.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(`\nThe site was not built: ${e.message}`);
    process.exit(1);
  }
}

export { REPO, SITE };
