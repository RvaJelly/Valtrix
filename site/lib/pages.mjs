// Every page of getvoltrix.app, as HTML. The words people read are written here (plain, warm, short) except
// the legal documents, which come from the apps (lib/legal.mjs).
import { LEGAL_PAGES, appIcon, esc, html, icon, page, raw, wordmark } from './html.mjs';
import { renderBlock, renderLegalDoc } from './legal.mjs';

const NUMBERED = /^(\d+)\.\s+(.+)$/;

// The Terms section whose title (without its number) is `name`, with its number: the site links to sections
// by name, so a renumbered version still lands on the right one. A missing section stops the build.
export function termsSection(legal, name) {
  const terms = legal.LEGAL_DOCS.find((d) => d.id === 'terms');
  for (const block of terms.blocks) {
    const m = NUMBERED.exec(block.title);
    if (m && m[2] === name) return { number: Number(m[1]), block };
  }
  throw new Error(`The Terms of Service no longer have a section called "${name}": update site/lib/pages.mjs.`);
}

// Store buttons once an app is in a store, else the APK for Android and a calm line for iPhone.
function downloads(app, { accent }) {
  const items = [];
  if (app.playUrl) {
    items.push(
      html`<a class="btn ${accent ? 'btn-primary' : 'btn-dark'} store" href="${app.playUrl}"
        ><span class="store-small">Get it on</span><span class="store-big">Google Play</span></a
      >`,
    );
  }
  if (app.appStoreId) {
    items.push(
      html`<a class="btn btn-dark store" href="https://apps.apple.com/app/id${app.appStoreId}"
        ><span class="store-small">Download on the</span><span class="store-big">App Store</span></a
      >`,
    );
  }
  if (app.msStoreUrl) {
    items.push(
      html`<a class="btn btn-dark store" href="${app.msStoreUrl}"
        ><span class="store-small">Get it from</span><span class="store-big">Microsoft Store</span></a
      >`,
    );
  }
  if (!app.playUrl && app.apkUrl) {
    items.push(
      html`<a class="btn ${accent ? 'btn-primary' : 'btn-dark'}" href="${app.apkUrl}"
        >${icon('download')}<span>Download for Android</span></a
      >`,
    );
  }
  if (app.webUrl) {
    items.push(html`<a class="btn btn-secondary" href="${app.webUrl}">Open on the web</a>`);
  }
  const notes = [];
  if (!app.playUrl && app.apkUrl) {
    notes.push(`${app.name} isn’t on Google Play yet. Your phone may ask you to allow the install.`);
  }
  if (!app.appStoreId) notes.push(`${app.name} for iPhone is on its way.`);
  return html`<div class="downloads">
    <div class="download-buttons">${items}</div>
    ${app.playUrl && app.apkUrl
      ? html`<p class="small"><a href="${app.apkUrl}">No Google Play on your phone? Download the app directly</a></p>`
      : ''}
    ${notes.map((n) => html`<p class="small muted">${n}</p>`)}
  </div>`;
}

const ticks = (items) =>
  html`<ul class="ticks">
    ${items.map((t) => html`<li>${icon('check')}<span>${t}</span></li>`)}
  </ul>`;

function details(rows) {
  return html`<dl class="details">
    ${rows
      .filter((r) => r[1])
      .map(
        ([label, value]) =>
          html`<div>
            <dt>${label}</dt>
            <dd>${value}</dd>
          </div>`,
      )}
  </dl>`;
}

export function homePage(ctx) {
  const { config } = ctx;
  const { client, coach, business } = config;
  const main = html`<section class="hero">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <p class="eyebrow eyebrow-accent">Two apps, made for each other</p>
          <h1 class="display">Personal training, connected</h1>
          <p class="lead">
            Voltrix Coach runs a personal trainer’s business. Voltrix keeps their clients on track. Sessions, workouts,
            progress and messages, together in one place.
          </p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#apps">Get the apps</a>
            <a class="btn btn-secondary" href="#invite">I have an invite</a>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="hero-tile hero-tile-coach">
            ${appIcon('coach')}
            <p><strong>Voltrix Coach</strong><span>For trainers</span></p>
          </div>
          <div class="hero-link"><span></span></div>
          <div class="hero-tile hero-tile-client">
            ${appIcon('client')}
            <p><strong>Voltrix</strong><span>For their clients</span></p>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="apps" aria-labelledby="apps-title">
      <div class="wrap">
        <p class="eyebrow">The apps</p>
        <h2 class="title" id="apps-title">One for the trainer, one for the client</h2>
        <div class="app-cards">
          <article class="app-card app-card-coach" aria-labelledby="coach-title">
            <div class="app-card-head">
              ${appIcon('coach')}
              <div>
                <p class="eyebrow">For personal trainers</p>
                <h3 id="coach-title">Voltrix Coach</h3>
              </div>
            </div>
            <p class="app-card-lead">Run your training business from your phone.</p>
            ${ticks([
              'Clients, sessions and your calendar',
              'Programs, workouts and nutrition plans',
              'Chats and calls with every client',
              'Prices, packs and who has paid',
            ])}
            ${downloads(coach, { accent: true })}
          </article>
          <article class="app-card app-card-client" aria-labelledby="client-title">
            <div class="app-card-head">
              ${appIcon('client')}
              <div>
                <p class="eyebrow">For their clients</p>
                <h3 id="client-title">Voltrix</h3>
              </div>
            </div>
            <p class="app-card-lead">Train with your trainer and watch your progress grow. Free for clients.</p>
            ${ticks([
              'Your plan and today’s workout',
              'Sets, weights, check-ins and progress photos',
              'Food diary and habits',
              'Book sessions and message your trainer',
            ])}
            ${downloads(client, { accent: true })}
          </article>
        </div>
      </div>
    </section>

    <section class="section section-band" id="invite" aria-labelledby="invite-title">
      <div class="wrap">
        <div class="band">
          <div>
            <p class="eyebrow">For clients</p>
            <h2 class="title" id="invite-title">Invited by your trainer?</h2>
          </div>
          <div class="band-copy">
            <p>
              Your trainer’s message has a link to get Voltrix, and your invite code. Sign up and confirm your email
              address, then tap “I have an invite code” on Home and enter the code. A code works for 30 days.
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="trust-title">
      <div class="wrap">
        <p class="eyebrow">Your information</p>
        <h2 class="title" id="trust-title">Private by design</h2>
        <div class="trust-grid">
          <div class="trust-item">
            ${icon('shield', 'icon trust-icon')}
            <h3>Never sold</h3>
            <p>Voltrix doesn’t sell your information or use it for advertising.</p>
          </div>
          <div class="trust-item">
            ${icon('heart', 'icon trust-icon')}
            <h3>Your health, your choice</h3>
            <p>Health information is used only with your permission. Your trainers see it only while they coach you.</p>
          </div>
          <div class="trust-item">
            ${icon('lock', 'icon trust-icon')}
            <h3>Kept in Frankfurt</h3>
            <p>Everything is stored in Germany, protected by the European Union’s data protection law.</p>
          </div>
        </div>
        <p class="more"><a class="text-link" href="/privacy">Read our Privacy Policy ${icon('arrow')}</a></p>
      </div>
    </section>

    <section class="section section-company" aria-labelledby="company-title">
      <div class="wrap company-grid">
        <div>
          <p class="eyebrow">Who we are</p>
          <h2 class="title" id="company-title">The company behind Voltrix</h2>
          <p class="muted">
            Voltrix and Voltrix Coach are made and run by ${business.name}, a company registered in South Africa.
          </p>
        </div>
        <div class="card">
          ${details([
            ['Company', business.name],
            ['Registration number', business.registration],
            ['Registered address', business.address],
            ['Information Officer', business.informationOfficer],
            ['Email', business.email ? html`<a href="mailto:${business.email}">${business.email}</a>` : null],
            [
              'Phone',
              business.phone
                ? html`<a href="tel:${business.phone.replace(/[^+0-9]/g, '')}">${business.phone}</a>`
                : null,
            ],
          ])}
          ${business.email ? '' : html`<p class="small muted card-note">Our email address will be shown here soon.</p>`}
        </div>
      </div>
    </section>`;
  return page(ctx, {
    path: '/',
    title: null,
    description:
      'Voltrix Coach for personal trainers and Voltrix for their clients: sessions, workouts, progress and messages in one place.',
    main,
  });
}

function pageHead(eyebrow, title, lead) {
  return html`<div class="wrap narrow page-head">
    <p class="eyebrow">${eyebrow}</p>
    <h1 class="page-title">${title}</h1>
    ${lead ? html`<p class="lead">${lead}</p>` : ''}
  </div>`;
}

function otherDocs(currentPath) {
  return html`<nav class="doc-links other-docs" aria-label="Our other documents">
    <h2 class="eyebrow">Our other documents</h2>
    ${LEGAL_PAGES.filter((p) => p.path !== currentPath).map(
      (p) =>
        html`<a class="doc-link" href="${p.path}"
          >${icon('doc')}<span>${p.title}</span>${icon('chevron', 'icon chevron')}</a
        >`,
    )}
  </nav>`;
}

const DOC_NOTE =
  'The same text as in Voltrix and Voltrix Coach, in Settings under Help. It is written in English, and the English text is the one that applies.';

export function legalPage(ctx, { path, id, title }) {
  const description = {
    terms: 'The agreement between you and Voltrix, for Voltrix Coach and the Voltrix app.',
    privacy: 'How Voltrix and Voltrix Coach handle your information: what we keep, why, who sees it and for how long.',
    health: 'Please read this before you train, follow a plan or change what you eat.',
    community: 'The rules that keep Voltrix a good place to train, share progress and cheer each other on.',
  }[id];
  const body =
    id === 'privacy'
      ? ctx.privacyHtml
      : html`${renderLegalDoc(
          ctx.legal.LEGAL_DOCS.find((d) => d.id === id),
          ctx.parts,
        )}
        ${otherDocs(path)}`;
  const main = html`${pageHead('Legal', title)}
    <div class="wrap narrow">
      <p class="doc-note">${DOC_NOTE}</p>
      <article class="legal legal-${id}">${body}</article>
      <p class="to-top"><a href="#main">Back to the top</a></p>
    </div>`;
  return page(ctx, { path, title, description, main, nav: null });
}

export function supportPage(ctx) {
  const { business } = ctx.config;
  const complaints = termsSection(ctx.legal, 'Complaints');
  const contact = business.email
    ? html`<p>Email us and we’ll get back to you as soon as we can.</p>
        <div class="download-buttons">
          <a class="btn btn-primary" href="mailto:${business.email}"
            >${icon('mail')}<span>Email ${business.email}</span></a
          >
          ${business.phone
            ? html`<a class="btn btn-secondary" href="tel:${business.phone.replace(/[^+0-9]/g, '')}"
                >${icon('phone')}<span>${business.phone}</span></a
              >`
            : ''}
        </div>`
    : html`<p>Our support email address will be shown here very soon.</p>
        <p class="muted">Until then, you can write to us at the address below.</p>`;
  // The install answers follow config.json, like the download buttons: they change when an app reaches a store.
  const apps = [ctx.config.client, ctx.config.coach];
  const names = (list) => list.map((a) => a.name).join(' and ');
  const onPlay = apps.filter((a) => a.playUrl);
  const apkOnly = apps.filter((a) => !a.playUrl && a.apkUrl);
  const onAppStore = apps.filter((a) => a.appStoreId);
  const noIphone = apps.filter((a) => !a.appStoreId);
  const android = html`${onPlay.length
    ? html`<p>
        ${onPlay.map((a, i) => html`${i ? ' ' : ''}<a href="${a.playUrl}">Get ${a.name} on Google Play</a>.`)}
      </p>`
    : ''}
  ${apkOnly.length
    ? html`<p>
          ${names(apkOnly)} ${apkOnly.length > 1 ? 'aren’t' : 'isn’t'} on Google Play yet, so you download
          ${apkOnly.length > 1 ? 'them' : 'it'} from <a href="/#apps">this website</a>. Open the download on your phone.
          Your phone may ask you to allow the install.
        </p>
        <p>If it warns you about the app, tap More details, then Install anyway.</p>`
    : ''}`;
  const iphone = html`${onAppStore.length
    ? html`<p>
        ${onAppStore.map(
          (a, i) =>
            html`${i ? ' ' : ''}<a href="https://apps.apple.com/app/id${a.appStoreId}">Get ${a.name} on the App Store</a
              >.`,
        )}
      </p>`
    : ''}
  ${noIphone.length
    ? html`<p>${names(noIphone)} for iPhone ${noIphone.length > 1 ? 'are on their way' : 'is on its way'}.</p>`
    : ''}`;
  // The apps speak the person's language, but these answers quote the English labels (design-worldwide §9.2): each
  // says where to find the button or icon, and that the labels are English.
  const labelsInEnglish =
    'We quote the app’s labels as they read in English: in another language, look for the same icon in the same place.';
  const home =
    'Home is the first tab, the house, in the bar at the bottom of the screen (on a computer, the first item down the side).';
  const whereToTap = `${home} Settings is the gear in the top corner of Home (top right, or top left in a right-to-left language), and Delete account is the red row with a bin at the very bottom of Settings. ${labelsInEnglish}`;
  const faq = [
    [
      'My trainer invited me. How do I connect?',
      html`<p>
          Your trainer’s message has a link to get Voltrix, and your invite code. Get the app, sign up and confirm your
          email address, then tap “I have an invite code” on Home and enter the code. A code works for 30 days.
        </p>
        <p>
          If your trainer added you with your email address, sign up with that address and their invite shows up on Home
          for you to accept.
        </p>
        <p class="small muted">${home} “I have an invite code” is the button with a key on it. ${labelsInEnglish}</p>`,
    ],
    onPlay.length || apkOnly.length ? ['How do I get the apps on Android?', android] : null,
    ['Is there an iPhone app?', iphone],
    [
      'I forgot my password',
      html`<p>On the sign-in screen, tap “Forgot password?” and follow the steps in the email we send you.</p>
        <p class="small muted">“Forgot password?” is the link just under the password box. ${labelsInEnglish}</p>`,
    ],
    [
      'How do I delete my account?',
      html`<p>
          In the app, tap Settings (the gear at the top of Home), then Delete account at the bottom. Our
          <a href="/delete-account">Delete your account</a> page explains what is deleted and what we keep.
        </p>
        <p class="small muted">${whereToTap}</p>`,
    ],
  ].filter(Boolean);
  const main = html`${pageHead('Help', 'Support', 'We’re here to help with Voltrix and Voltrix Coach.')}
    <div class="wrap narrow stack-lg">
      <section class="card stack" aria-labelledby="contact-title">
        <h2 class="card-title" id="contact-title">Contact us</h2>
        ${contact}
      </section>

      <section aria-labelledby="faq-title" class="stack">
        <h2 class="section-heading" id="faq-title">Quick answers</h2>
        <div class="faq">
          ${faq.map(
            ([q, a]) =>
              html`<details>
                <summary><span>${q}</span>${icon('chevron', 'icon chevron')}</summary>
                <div class="faq-answer">${a}</div>
              </details>`,
          )}
        </div>
      </section>

      <section class="card stack" aria-labelledby="complaints-title">
        <h2 class="card-title" id="complaints-title">Complaints</h2>
        <p>If something has gone wrong, tell us and we’ll do our best to put it right.</p>
        <p>
          <a class="text-link" href="/terms#section-${complaints.number}"
            >How complaints work: section ${complaints.number} of our Terms ${icon('arrow')}</a
          >
        </p>
      </section>

      ${ctx.parts.BusinessDetails()}

      <nav class="doc-links" aria-label="Our documents">
        <h2 class="eyebrow">Our documents</h2>
        ${LEGAL_PAGES.map(
          (p) =>
            html`<a class="doc-link" href="${p.path}"
              >${icon('doc')}<span>${p.title}</span>${icon('chevron', 'icon chevron')}</a
            >`,
        )}
      </nav>
    </div>`;
  return page(ctx, {
    path: '/support',
    title: 'Support',
    description: 'How to get help with Voltrix and Voltrix Coach, and how to reach us.',
    main,
  });
}

export function deletePage(ctx) {
  const { business } = ctx.config;
  const deleted = termsSection(ctx.legal, 'What happens when you delete your account');
  const record = termsSection(ctx.legal, 'Our record of what you accepted');
  const steps = (app) =>
    html`<ol class="steps">
      <li>Open ${app} and sign in.</li>
      <li>On Home, tap Settings (the gear at the top).</li>
      <li>Scroll to the bottom and tap Delete account.</li>
      <li>Tap Delete account again to confirm. Your account is deleted straight away.</li>
    </ol>`;
  // The apps speak the person's language, but the steps quote the English labels (design-worldwide §9.2): this says
  // where each one is, and that the labels are English.
  const whereToTap = html`<p class="small muted">
    Home is the first tab, the house, in the bar at the bottom of the screen (on a computer, the first item down the
    side). Settings is the gear in the top corner of Home (top right, or top left in a right-to-left language), and
    Delete account is the red row with a bin at the very bottom of Settings. We quote the app’s labels as they read in
    English: in another language, look for the same icon in the same place.
  </p>`;
  const byEmail = business.email
    ? html`<p>
          Email <a href="mailto:${business.email}?subject=Delete%20my%20Voltrix%20account">${business.email}</a> from
          the email address on your account, with “Delete my Voltrix account” as the subject.
        </p>
        <p>We’ll reply to check it’s you, then delete your account and confirm when it’s done, within 30 days.</p>`
    : html`<p>Our email address for deletion requests will be shown here very soon.</p>
        <p>
          Until then, write to ${business.name} at ${business.address}, with your name and the email address on your
          account. We’ll check it’s you, then delete your account and confirm when it’s done, within 30 days.
        </p>`;
  const main = html`${pageHead(
      'Your account',
      'Delete your Voltrix account',
      `For Voltrix and Voltrix Coach, by ${business.name}. You can delete your account at any time, at no charge.`,
    )}
    <div class="wrap narrow stack-lg">
      <section class="card stack" aria-labelledby="in-app-title">
        <h2 class="card-title" id="in-app-title">In the app: the quickest way</h2>
        <div class="app-steps">
          <div class="stack-sm">
            <h3 class="steps-app">${appIcon('client')}<span>Voltrix</span></h3>
            ${steps('Voltrix')}
          </div>
          <div class="stack-sm">
            <h3 class="steps-app">${appIcon('coach')}<span>Voltrix Coach</span></h3>
            ${steps('Voltrix Coach')}
            <p class="small muted">
              Deleting a trainer account also removes your clients, calendar, workouts and money records.
            </p>
          </div>
        </div>
        ${whereToTap}
        <p class="small muted">
          Can’t reach Home yet? If the app is showing our Terms, or in Voltrix Coach the set-up or plan screen, tap
          Delete account, the red link just under Sign out.
        </p>
      </section>

      <section class="card stack" aria-labelledby="no-app-title">
        <h2 class="card-title" id="no-app-title">Without the app</h2>
        ${byEmail}
      </section>

      <section class="stack" aria-labelledby="kept-title">
        <h2 class="section-heading" id="kept-title">What we delete, and what we keep</h2>
        <p class="muted">
          From our <a href="/terms#section-${deleted.number}">Terms of Service</a>, sections ${deleted.number} and
          ${record.number}, word for word.
        </p>
        <div class="legal legal-quote">
          ${renderBlock(deleted.block, ctx.parts, 3)} ${renderBlock(record.block, ctx.parts, 3)}
        </div>
      </section>

      ${ctx.parts.BusinessDetails()}
    </div>`;
  return page(ctx, {
    path: '/delete-account',
    title: 'Delete your account',
    description: 'How to delete your Voltrix or Voltrix Coach account, and what is deleted and kept.',
    main,
  });
}

export function notFoundPage(ctx) {
  const main = html`<div class="wrap narrow page-head not-found">
    <p class="eyebrow">Error 404</p>
    <h1 class="page-title">This page doesn’t exist</h1>
    <p class="lead">The link may be old or mistyped.</p>
    <p><a class="btn btn-primary" href="/">Go to the home page</a></p>
  </div>`;
  return page(ctx, {
    path: '/404',
    title: 'Page not found',
    description: 'This page doesn’t exist.',
    main,
    noindex: true,
  });
}

// The invite page: one card, in the visitor's language (lib: src/invite.js). English is written here, so the
// page works even when nothing else loads.
export function invitePage(ctx) {
  const { config } = ctx;
  const en = ctx.strings.en;
  const t = (key) => {
    if (!en[key]) throw new Error(`i/l/en.json has no "${key}"`);
    return en[key];
  };
  const banner = config.client.appStoreId
    ? `<meta name="apple-itunes-app" content="app-id=${esc(config.client.appStoreId)}">\n`
    : '';
  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E0E0F" media="(prefers-color-scheme: dark)">
<title>${esc(t('title'))} · Voltrix</title>
<meta name="description" content="${esc(t('lead'))}">
${banner}<meta property="og:type" content="website">
<meta property="og:site_name" content="Voltrix">
<meta property="og:title" content="${esc(t('title'))}">
<meta property="og:description" content="${esc(t('lead'))}">
<meta property="og:image" content="${esc(config.origin + ctx.asset('img/og.jpg'))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<link rel="icon" href="${ctx.asset('img/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${ctx.asset('img/favicon-32.png')}" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${ctx.asset('img/apple-touch-icon.png')}">
<link rel="preload" href="${ctx.asset('fonts/ChakraPetch-Bold.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${ctx.asset('site.css')}">
<script src="${ctx.inviteScript}"></script>
</head>
<body class="invite-page">
${html`<header class="invite-top">
    <a class="brand" href="/" aria-label="Voltrix home">${wordmark(ctx)}</a>
    <label class="lang-pick" id="lang-pick" hidden
      >${icon('globe')}<span class="sr-only" data-t="language">${t('language')}</span
      ><select id="lang">
        ${ctx.languages.map((l) => html`<option value="${l.code}" lang="${l.code}" dir="auto">${l.name}</option>`)}</select
      >${icon('chevron', 'icon chevron-down')}</label
    >
  </header>
  <main id="main" class="invite-main">
    <div class="invite-card">
      <h1 class="invite-title" id="title" data-t="title">${t('title')}</h1>
      <p class="lead" id="lead" data-t="lead">${t('lead')}</p>
      <div class="code-box" id="code-box" hidden>
        <p class="eyebrow" data-t="codeLabel">${t('codeLabel')}</p>
        <p class="code" id="code" dir="ltr" translate="no"></p>
        <button class="btn btn-quiet" id="copy" type="button" data-t="copy">${t('copy')}</button>
      </div>
      <div class="invite-actions">
        <a class="btn btn-primary" id="get" href="/" hidden></a>
        <p class="note" id="note" role="status" hidden></p>
        <a class="btn btn-secondary" id="open" href="/" hidden data-t="open">${t('open')}</a>
        <a class="small-link" id="direct" href="/" hidden data-t="noPlay">${t('noPlay')}</a>
      </div>
      <div class="qr" id="qr" hidden>
        <div class="qr-code" id="qr-code"></div>
        <p class="small muted" data-t="desktopNote">${t('desktopNote')}</p>
      </div>
      <noscript>
        <p class="note">
          Open Voltrix and tap “I have an invite code”. The code is the last part of this link.
          ${config.client.apkUrl ? html`<a href="${config.client.apkUrl}">Download Voltrix for Android</a>` : ''}
        </p>
      </noscript>
    </div>
  </main>
  <footer class="invite-foot">
    <p data-t="quiet">${t('quiet')}</p>
    <p><a href="/privacy" data-t="privacy">${t('privacy')}</a> · <a href="/">${config.business.name}</a></p>
  </footer>`}
</body>
</html>
`;
}
