// Small HTML helpers: escaping, a tagged template that escapes every value, and the parts every page shares
// (head, header, footer). No framework: the build writes plain HTML files.

export class Raw {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}

export const raw = (s) => new Raw(String(s));

export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function part(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
}

// html`<p>${text}</p>`: every value is escaped unless it is Raw (another html`` result, or raw()).
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += part(v) + strings[i + 1];
  });
  return new Raw(out);
}

// "28. What happens when you delete your account" -> "what-happens-when-you-delete-your-account".
export function slug(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// The rising V on its own: the left stroke takes the text colour, the slash is always Voltrix orange.
export const MARK = raw(
  '<svg class="mark" viewBox="0 -20 85.8 120" aria-hidden="true" focusable="false"><path fill="currentColor" d="M0,0 L22,0 L51,100 L29,100 Z"/><path fill="#FF5B14" d="M63.8,-20 L85.8,-20 L51,100 L29,100 Z"/></svg>',
);

// The two app icons, drawn from the apps' own icon sources (assets/source/icon.svg). Without a label the icon
// is decoration next to the app's name, and screen readers skip it.
export function appIcon(which, label = '') {
  const bg = which === 'coach' ? '#0A1630' : '#FFFFFF';
  const stroke = which === 'coach' ? '#FFFFFF' : '#0E0E0F';
  const name = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true" focusable="false"';
  return raw(
    `<svg class="app-icon app-icon-${which}" viewBox="0 0 1024 1024" ${name}><rect width="1024" height="1024" rx="230" fill="${bg}"/><g transform="translate(307.15 321.00) scale(4.7750)"><path fill="${stroke}" d="M0,0 L22,0 L51,100 L29,100 Z"/><path fill="#FF5B14" d="M63.8,-20 L85.8,-20 L51,100 L29,100 Z"/></g></svg>`,
  );
}

const ICONS = {
  mail: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  phone:
    '<path d="M6.6 3.5h2.6l1.4 4.1-2 1.4a12 12 0 0 0 6.4 6.4l1.4-2 4.1 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.4v.1"/>',
  download: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M5 19.5h14"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  shield: '<path d="M12 3.5 5 6v5.5c0 4.4 3 8 7 9.5 4-1.5 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  doc: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z"/><path d="M14 3.5V8h4"/><path d="M9 12.5h6M9 16h6"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/>',
  phoneDevice: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 17.5h2"/>',
};

// A line icon in the text colour (Ionicons-like weight), hidden from screen readers.
export function icon(name, cls = 'icon') {
  if (!ICONS[name]) throw new Error(`No icon called ${name}`);
  return raw(
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`,
  );
}

// The Voltrix wordmark from the brand kit: the dark version on light pages, the white one in dark mode.
export function wordmark(ctx, cls = 'wordmark') {
  return html`<picture class="${cls}"
    ><source srcset="${ctx.asset('img/logo-white.webp')}" media="(prefers-color-scheme: dark)" />
    <img src="${ctx.asset('img/logo-ink.webp')}" width="106" height="26" alt="Voltrix"
  /></picture>`;
}

export const LEGAL_PAGES = [
  { path: '/terms', id: 'terms', title: 'Terms of Service' },
  { path: '/privacy', id: 'privacy', title: 'Privacy Policy' },
  { path: '/health-and-safety', id: 'health', title: 'Health and Safety Notice' },
  { path: '/community-rules', id: 'community', title: 'Community Rules' },
];

function header(ctx, current) {
  const nav = [
    { href: '/#apps', label: 'The apps' },
    { href: '/support', label: 'Support' },
  ];
  return html`<header class="site-header">
    <div class="wrap header-row">
      <a class="brand" href="/" aria-label="Voltrix home">${wordmark(ctx)}</a>
      <nav class="header-nav" aria-label="Main">
        ${nav.map(
          (n) => html`<a href="${n.href}" ${current === n.href ? raw(' aria-current="page"') : ''}>${n.label}</a>`,
        )}
      </nav>
    </div>
  </header>`;
}

// Who runs Voltrix, the legal pages and help, on every page.
export function footer(ctx) {
  const b = ctx.config.business;
  const year = ctx.year;
  return html`<footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-company">
        <a class="brand" href="/" aria-label="Voltrix home">${wordmark(ctx)}</a>
        <p class="footer-lead">Two apps for personal trainers and the people they train.</p>
        <address class="footer-address">
          <strong>${b.name}</strong><br />
          ${b.registration ? html`Registration number ${b.registration}<br />` : ''} ${b.address}
          ${b.email ? html`<br /><a href="mailto:${b.email}">${b.email}</a>` : ''}
          ${b.phone ? html`<br /><a href="tel:${b.phone.replace(/[^+0-9]/g, '')}">${b.phone}</a>` : ''}
        </address>
      </div>
      <nav class="footer-links" aria-label="Legal">
        <p class="footer-title">Legal</p>
        ${LEGAL_PAGES.map((p) => html`<a href="${p.path}">${p.title}</a>`)}
      </nav>
      <nav class="footer-links" aria-label="Help">
        <p class="footer-title">Help</p>
        <a href="/support">Support</a>
        <a href="/delete-account">Delete your account</a>
      </nav>
    </div>
    <div class="wrap">
      <div class="footer-base">
        <p>© ${year} ${b.name}</p>
        <p>This website uses no cookies and no trackers.</p>
      </div>
    </div>
  </footer>`;
}

// A whole page. `path` is its address on the site ("/terms"); `main` is what goes inside <main>.
export function page(ctx, { path, title, description, main, bodyClass = '', noindex = false, nav = null }) {
  const full = title ? `${title} · Voltrix` : 'Voltrix: apps for personal trainers and their clients';
  const canonical = `${ctx.config.origin}${path === '/' ? '/' : path}`;
  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E0E0F" media="(prefers-color-scheme: dark)">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(canonical)}">`}
<link rel="icon" href="${ctx.asset('img/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${ctx.asset('img/favicon-32.png')}" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${ctx.asset('img/apple-touch-icon.png')}">
<link rel="preload" href="${ctx.asset('fonts/Inter-Regular.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${ctx.asset('fonts/ChakraPetch-Bold.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${ctx.asset('site.css')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Voltrix">
<meta property="og:title" content="${esc(title || full)}">
<meta property="og:description" content="${esc(description)}">
${noindex ? '' : `<meta property="og:url" content="${esc(canonical)}">\n`}<meta property="og:image" content="${esc(ctx.config.origin + ctx.asset('img/og.jpg'))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
</head>
<body${bodyClass ? ` class="${esc(bodyClass)}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
${header(ctx, nav ?? path)}
<main id="main">
${main}
</main>
${footer(ctx)}
</body>
</html>
`;
}
