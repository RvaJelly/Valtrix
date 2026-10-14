// The service worker for the web app, and for the Microsoft Store app made from it (store/PIPELINE.md).
//
// It keeps nothing. Pages, app files and Supabase calls all go to the network exactly as they would with no service
// worker: only page loads pass through it, and everything else is left alone. Its one job is a friendly page when the
// app is opened with no connection, instead of the browser's error page. That page is written into this file, so
// nothing is ever stored on the device.
//
// Voltrix has the same file with its own name and colours in APP.

const APP = {
  name: 'Voltrix Coach',
  // The two themes, as in index.html: navy unless the light theme is saved on this device.
  light: { background: '#F5F4F2', text: '#0E0E0F', secondary: '#64625E' },
  dark: { background: '#0A1630', text: '#FFFFFF', secondary: '#A7ABB4' },
  other: 'light',
  // The saved theme, read the way index.html reads it.
  pickTheme: `var s = JSON.parse(localStorage.getItem('valtrix.settings') || '{}');
    if (s.appearance === 'light' || (s.appearance === 'system' && window.matchMedia('(prefers-color-scheme: light)').matches))
      document.documentElement.setAttribute('data-scheme', 'light');`,
};

const base = APP.other === 'dark' ? APP.light : APP.dark;
const other = APP[APP.other];

const OFFLINE_PAGE = `<!DOCTYPE html>
<html lang="en">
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
  <h1>No connection</h1>
  <p>${APP.name} couldn’t reach the internet. Check your Wi-Fi or mobile data, then try again.</p>
  <button type="button" onclick="location.reload()">Try again</button>
</main>
</body>
</html>
`;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  // The browser starts loading the page while this worker wakes up, so pages open as fast as with no worker.
  if (self.registration.navigationPreload) event.waitUntil(self.registration.navigationPreload.enable());
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) || (await fetch(event.request));
      } catch {
        return new Response(OFFLINE_PAGE, {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
    })(),
  );
});
