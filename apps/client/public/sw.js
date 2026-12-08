// The service worker for the web app, and for the Microsoft Store app made from it (store/PIPELINE.md).
//
// Pages, app files and Supabase calls all go to the network exactly as they would with no service worker: only page
// loads pass through it, and everything else is left alone. Its one job is a friendly page when the app is opened with
// no connection, instead of the browser's error page. That page is written into this file.
//
// What it keeps: the offline page's words in the app's language (design-worldwide §9.1). After each language load the
// app posts the heading, the sentence, the button, the language code and the direction (src/i18n/offline.web.ts), and
// the worker keeps them in Cache Storage (`voltrix-offline-page`). Nothing about the person, and nothing else. Until
// the app has posted them, the page is in English.
//
// Voltrix Coach has the same file with its own name and colours in APP.

const APP = {
  name: 'Voltrix',
  // The two themes, as in index.html: white unless the dark theme is saved on this device.
  light: { background: '#FFFFFF', text: '#0E0E0F', secondary: '#62605C' },
  dark: { background: '#0E0E0F', text: '#FFFFFF', secondary: '#A3A3A4' },
  other: 'dark',
  // The saved theme, read the way index.html reads it.
  pickTheme: `var s = JSON.parse(localStorage.getItem('valtrix.settings') || '{}');
    var a = s.v === 2 ? s.appearance : undefined;
    if (a === 'dark' || (a === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches))
      document.documentElement.setAttribute('data-scheme', 'dark');`,
};

const base = APP.other === 'dark' ? APP.light : APP.dark;
const other = APP[APP.other];

// The page's words when the app has posted none: English.
const ENGLISH = {
  lang: 'en',
  dir: 'ltr',
  title: 'No connection',
  body: `${APP.name} couldn’t reach the internet. Check your Wi-Fi or mobile data, then try again.`,
  button: 'Try again',
};

// Where the words in the app's language are kept: a cache of their own, under a key that is never a page.
const WORDS_CACHE = 'voltrix-offline-page';
const WORDS_KEY = '/offline-page-words.json';

// Posted words, checked: a language code, a direction and three short texts, or null.
function readWords(data) {
  if (!data || typeof data !== 'object') return null;
  const { lang, dir, title, body, button } = data;
  if (typeof lang !== 'string' || !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang)) return null;
  if (dir !== 'ltr' && dir !== 'rtl') return null;
  for (const text of [title, body, button]) if (typeof text !== 'string' || !text.trim() || text.length > 500) return null;
  return { lang, dir, title, body, button };
}

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function offlinePage(words) {
  return `<!DOCTYPE html>
<html lang="${words.lang}"${words.dir === 'rtl' ? ' dir="rtl"' : ''}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${APP.name}</title>
<script>
  (function () {
    try {
      ${APP.pickTheme}
    } catch (e) {}
  })();
  addEventListener('online', function () { location.reload(); });
</script>
<style>
  :root { --background: ${base.background}; --text: ${base.text}; --secondary: ${base.secondary}; }
  html[data-scheme='${APP.other}'] { --background: ${other.background}; --text: ${other.text}; --secondary: ${other.secondary}; }
  html, body { height: 100%; margin: 0; background: var(--background); color: var(--text); }
  body {
    display: flex; align-items: center; justify-content: center; box-sizing: border-box; padding: 24px 16px;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  }
  main { max-width: 22rem; text-align: center; }
  .mark { fill: var(--text); }
  h1 { font-size: 1.375rem; line-height: 1.3; font-weight: 600; margin: 1.5rem 0 0.5rem; }
  p { font-size: 1rem; line-height: 1.5; color: var(--secondary); margin: 0 0 1.5rem; }
  button {
    font: inherit; font-size: 1rem; font-weight: 600; min-height: 3rem; padding: 0.5rem 1.5rem; border: 0;
    border-radius: 12px; background: #FF5B14; color: #0E0E0F; cursor: pointer;
  }
  button:focus-visible { outline: 2px solid #FF5B14; outline-offset: 2px; }
</style>
</head>
<body>
<main>
  <svg viewBox="-25 -45 135.8 170" width="56" height="70" aria-hidden="true">
    <path class="mark" d="M0,0 L22,0 L51,100 L29,100 Z" />
    <path fill="#FF5B14" d="M63.8,-20 L85.8,-20 L51,100 L29,100 Z" />
  </svg>
  <h1>${escapeHtml(words.title)}</h1>
  <p>${escapeHtml(words.body)}</p>
  <button type="button" onclick="location.reload()">${escapeHtml(words.button)}</button>
</main>
</body>
</html>
`;
}

// The kept words, or English when there are none or they can't be read.
async function savedWords() {
  try {
    const response = await caches.match(WORDS_KEY, { cacheName: WORDS_CACHE });
    return (response && readWords(await response.json())) || ENGLISH;
  } catch {
    return ENGLISH;
  }
}

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  // The browser starts loading the page while this worker wakes up, so pages open as fast as with no worker.
  if (self.registration.navigationPreload) event.waitUntil(self.registration.navigationPreload.enable());
});

// The app posts the offline page's words after each language load (src/i18n/offline.web.ts).
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'offline-page') return;
  if (event.origin && self.location && event.origin !== self.location.origin) return;
  const words = readWords(event.data);
  if (!words) return;
  const saved = caches
    .open(WORDS_CACHE)
    .then((cache) =>
      cache.put(WORDS_KEY, new Response(JSON.stringify(words), { headers: { 'Content-Type': 'application/json' } })),
    )
    .catch(() => {});
  if (event.waitUntil) event.waitUntil(saved);
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) || (await fetch(event.request));
      } catch {
        return new Response(offlinePage(await savedWords()), {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
    })(),
  );
});
