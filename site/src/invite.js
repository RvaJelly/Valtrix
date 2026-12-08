// The invite page, getvoltrix.app/i/<CODE>. It reads the code from the address, picks the visitor's
// language and shows the right way to get Voltrix on their device. No cookies, no storage, no analytics, no
// requests to anyone else, and it never asks a server whether a code exists. The English words are already in
// the HTML, so the page still works when a language file can't be fetched.
//
// The build puts `var VOLTRIX_SITE = {...}` (the client app's store links and the language list) in front of
// this file. Old-style JavaScript on purpose, so the in-app browsers of chat apps run it too.
(function () {
  'use strict';

  var CODE = /^[0-9A-HJKMNP-TV-Z]{8}$/;

  // The same rules as normalizeCode in the apps (lib/invite-code.ts): upper case, no spaces or dashes, O read
  // as 0, I or L read as 1.
  function normalise(text) {
    return String(text === null || text === undefined ? '' : text)
      .toUpperCase()
      .replace(/[\s-]/g, '')
      .replace(/O/g, '0')
      .replace(/[IL]/g, '1');
  }

  // The code in /i/<code>, or null. Punctuation a chat app kept at the end of the link is dropped first.
  function codeFromPath(pathname) {
    var raw = String(pathname || '')
      .replace(/^\/i(\/|$)/i, '')
      .split('/')[0];
    try {
      raw = decodeURIComponent(raw);
    } catch (e) {
      return null;
    }
    var code = normalise(raw.replace(/[.,;:!?)\]}'"’”>]+$/, ''));
    return CODE.test(code) ? code : null;
  }

  // K7QM2XJ9 -> K7QM-2XJ9, as the apps and the trainer's message show it.
  function shown(code) {
    return code.slice(0, 4) + '-' + code.slice(4);
  }

  // A language tag's first parts, read as the apps read them (parseTag in i18n/core/locale.ts): BCP 47, a POSIX
  // locale ("en_ZA.UTF-8") or Android's "en-rZA"; an extension (-u-, -x-) ends the part used.
  function parseTag(input) {
    if (typeof input !== 'string') return null;
    var s = input.replace(/^\s+|\s+$/g, '');
    var dot = s.search(/[.@]/);
    if (dot >= 0) s = s.slice(0, dot);
    s = s.replace(/_/g, '-');
    if (s === '' || s === 'C' || s === 'POSIX' || s === 'und' || s === '*') return null;
    var parts = s.split('-');
    var language = parts[0].toLowerCase();
    if (!/^[a-z]{2,3}$/.test(language)) return null;
    var script = '';
    var region = '';
    for (var i = 1; i < parts.length; i++) {
      var p = parts[i];
      if (p.length === 1) break;
      if (/^r[A-Za-z]{2}$/.test(p) && i === 1) p = p.slice(1);
      if (script === '' && region === '' && /^[A-Za-z]{4}$/.test(p))
        script = p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      else if (region === '' && /^(?:[A-Za-z]{2}|[0-9]{3})$/.test(p)) region = p.toUpperCase();
    }
    return { language: language, script: script, region: region };
  }

  function has(list, code) {
    for (var i = 0; i < list.length; i++) if (list[i] === code) return true;
    return false;
  }

  // A language tag against the site's languages, by the apps' rules (matchLocale in i18n/core/locale.ts): the
  // exact tag, then language and script; then index.json's `aliases`, the table of the rules for languages that
  // come in variants and for old or merged codes ("zh-TW" -> "zh-Hant", "pt-AO" -> "pt-PT", "iw" -> "he"); then the
  // language alone ("af-ZA" -> "af"). A tag the table names means that language or nothing: "es-AR" is Latin
  // American Spanish or the next language the visitor reads, never Spain's.
  function matchLanguage(tag, codes, aliases) {
    var t = parseTag(tag);
    if (!t) return null;
    var table = aliases || {};
    var withScript = t.script ? t.language + '-' + t.script : '';
    var exact = t.language + (t.script ? '-' + t.script : '') + (t.region ? '-' + t.region : '');
    if (has(codes, exact)) return exact;
    if (withScript && has(codes, withScript)) return withScript;
    var keys = [exact, withScript, t.region ? t.language + '-' + t.region : '', t.language];
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (!key || !Object.prototype.hasOwnProperty.call(table, key)) continue;
      var target = String(table[key]);
      // "zh-Latn" is no Chinese Voltrix has: a target in another script is no match.
      var targetScript = /^[a-z]{2,3}-([A-Z][a-z]{3})$/.exec(target);
      if (t.script && targetScript && targetScript[1] !== t.script) return null;
      return has(codes, target) ? target : null;
    }
    return has(codes, t.language) ? t.language : null;
  }

  // ?l= in the link (the trainer's message language) wins; else the visitor's own languages, in their order;
  // else English. `explicit` says the language was asked for, so it goes on to the app.
  function pickLanguage(param, wanted, codes, aliases) {
    var fromLink = param ? matchLanguage(param, codes, aliases) : null;
    if (fromLink) return { lang: fromLink, explicit: true };
    for (var i = 0; i < (wanted || []).length; i++) {
      var m = matchLanguage(wanted[i], codes, aliases);
      if (m) return { lang: m, explicit: false };
    }
    return { lang: 'en', explicit: false };
  }

  // index.json's `rtl` lists the site's codes ("ar", "ckb", ...): the code itself, else its language.
  function isRtl(lang, rtl) {
    var list = rtl || [];
    var code = String(lang);
    return has(list, code) || has(list, code.split('-')[0]);
  }

  // The Play Store hands the referrer to the app once, after the install (the Install Referrer API).
  function playLink(playUrl, code, lang) {
    var referrer = 'invite=' + code + (lang ? '&l=' + lang : '');
    return playUrl + (playUrl.indexOf('?') < 0 ? '?' : '&') + 'referrer=' + encodeURIComponent(referrer);
  }

  var core = {
    normalise: normalise,
    codeFromPath: codeFromPath,
    shown: shown,
    parseTag: parseTag,
    matchLanguage: matchLanguage,
    pickLanguage: pickLanguage,
    isRtl: isRtl,
    playLink: playLink,
  };
  if (typeof module === 'object' && module && module.exports) {
    module.exports = core;
    return;
  }

  // ---------- The page ----------

  var SITE = typeof VOLTRIX_SITE === 'object' && VOLTRIX_SITE ? VOLTRIX_SITE : {};
  var APP = SITE.client || {};
  var LANGS = SITE.languages || [{ code: 'en', name: 'English' }];
  var CODES = [];
  for (var li = 0; li < LANGS.length; li++) CODES.push(LANGS[li].code);
  // index.json's alias table, handed over by the build with the language list. Without it, exact codes and
  // languages still match; site/tests/languages.test.mjs fails if a listed language needs the table and the build
  // doesn't hand it over.
  var ALIASES = SITE.aliases && typeof SITE.aliases === 'object' ? SITE.aliases : {};
  var EN = SITE.en || {};

  var root = document.documentElement;
  // Hidden for a moment while another language loads, so English doesn't flash first; never longer than this.
  root.className += ' js wait';
  var revealTimer = setTimeout(reveal, 1200);
  function reveal() {
    clearTimeout(revealTimer);
    root.className = root.className.replace(/\s*\bwait\b/g, '');
  }

  var $ = function (id) {
    return document.getElementById(id);
  };
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = !ios && /Android/.test(ua);
  // The Microsoft Store only for Windows: a Mac or Linux computer gets the web app (if any) and the QR code.
  var windows = !ios && !android && /Windows/.test(ua);

  var state = { code: null, lang: 'en', explicit: false, strings: EN, copiedTimer: null };

  function t(key) {
    return state.strings[key] || EN[key] || '';
  }

  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search || '');
    if (!m) return null;
    try {
      return decodeURIComponent(m[1].replace(/\+/g, ' '));
    } catch (e) {
      return null;
    }
  }

  function getJson(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }

  function copyText(text) {
    var fallback = function () {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.className = 'offscreen';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(area);
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return fallback();
        },
      );
    }
    return Promise.resolve(fallback());
  }

  function copyCode() {
    if (!state.code) return Promise.resolve(false);
    return copyText(shown(state.code)).then(function (ok) {
      if (ok) {
        state.copied = true;
        clearTimeout(state.copiedTimer);
        state.copiedTimer = setTimeout(function () {
          state.copied = false;
          labelCopy();
        }, 2500);
        labelCopy();
      }
      return ok;
    });
  }

  function labelCopy() {
    var button = $('copy');
    if (button) button.textContent = state.copied ? t('copied') : t('copy');
  }

  function show(el, href, text) {
    if (!el) return;
    el.href = href;
    if (text !== undefined) el.textContent = text;
    el.hidden = false;
  }
  function hide(el) {
    if (el) el.hidden = true;
  }
  function note(text) {
    var n = $('note');
    if (!n) return;
    n.textContent = text || '';
    n.hidden = !text;
  }

  var langQuery = function () {
    return state.explicit ? '?l=' + encodeURIComponent(state.lang) : '';
  };

  // Everything that depends on the language and the device, drawn again whenever the language changes.
  function draw() {
    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) {
      var text = t(nodes[i].getAttribute('data-t'));
      if (text) nodes[i].textContent = text;
    }
    document.title = t(state.code ? 'title' : 'badTitle') + ' · Voltrix';
    labelCopy();
    var get = $('get');
    var open = $('open');
    var direct = $('direct');
    hide(get);
    hide(open);
    hide(direct);
    note('');
    if (!state.code) {
      // A broken link: its own title and message, and nothing to tap.
      var title = $('title');
      if (title) title.textContent = t('badTitle');
      note(t('bad'));
      return;
    }
    var code = state.code;
    if (android) {
      if (APP.playUrl) {
        show(get, playLink(APP.playUrl, code, state.explicit ? state.lang : null), t('getPlay'));
        if (APP.apkUrl) show(direct, APP.apkUrl, t('noPlay'));
      } else if (APP.apkUrl) {
        show(get, APP.apkUrl, t('getApk'));
        note(t('apkNote'));
      }
      show(open, APP.opensInviteLinks ? 'voltrix://i/' + code + langQuery() : 'voltrix://', t('open'));
    } else if (ios) {
      if (APP.appStoreId) {
        show(get, 'https://apps.apple.com/app/id' + APP.appStoreId, t('getAppStore'));
        note(t('iosNote'));
        if (APP.opensInviteLinks) show(open, 'voltrix://i/' + code + langQuery(), t('open'));
      } else if (APP.webUrl) {
        show(get, APP.webUrl + '/i/' + code + langQuery(), t('getWeb'));
      } else {
        note(t('soon'));
      }
    } else {
      if (APP.msStoreUrl && windows) show(get, APP.msStoreUrl, t('getMs'));
      else if (APP.webUrl) show(get, APP.webUrl + '/i/' + code + langQuery(), t('getWeb'));
      drawQr();
    }
    var banner = document.querySelector('meta[name="apple-itunes-app"]');
    if (banner && APP.appStoreId) {
      banner.setAttribute(
        'content',
        'app-id=' + APP.appStoreId + ', app-argument=' + location.protocol + '//' + location.host + '/i/' + code,
      );
    }
  }

  // Desktop: a QR code of this same link for the phone, drawn by the vendored qrcode-generator (MIT), loaded
  // from this site only when it's needed.
  var qrLoading = false;
  function drawQr() {
    var box = $('qr');
    if (!box || !state.code) return;
    if (typeof window.qrcode !== 'function') {
      if (qrLoading || !SITE.qr) return;
      qrLoading = true;
      var s = document.createElement('script');
      s.src = SITE.qr;
      s.onload = drawQr;
      document.head.appendChild(s);
      return;
    }
    var qr = window.qrcode(0, 'M');
    qr.addData(location.protocol + '//' + location.host + '/i/' + state.code + langQuery());
    qr.make();
    var n = qr.getModuleCount();
    var quiet = 4;
    var d = '';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
    }
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + (n + quiet * 2) + ' ' + (n + quiet * 2));
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('qrLabel'));
    var bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', '#FFFFFF');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', '#0E0E0F');
    svg.appendChild(bg);
    svg.appendChild(path);
    var holder = $('qr-code');
    while (holder.firstChild) holder.removeChild(holder.firstChild);
    holder.appendChild(svg);
    box.hidden = false;
  }

  // Only the newest choice counts: a language file that answers after a later choice is ignored.
  var asking = 0;
  function setLanguage(lang, explicit) {
    var ask = ++asking;
    var apply = function (shownLang, strings, asked) {
      if (ask !== asking) return;
      state.lang = shownLang;
      state.explicit = asked;
      state.strings = strings;
      root.lang = shownLang;
      root.dir = isRtl(shownLang, SITE.rtl) ? 'rtl' : 'ltr';
      var select = $('lang');
      if (select) select.value = shownLang;
      draw();
      reveal();
    };
    if (lang === 'en') return apply('en', EN, explicit);
    var url = (SITE.strings || '/i/l/{lang}.json').replace('{lang}', lang);
    getJson(url).then(
      function (strings) {
        apply(lang, strings && typeof strings === 'object' ? strings : EN, explicit);
      },
      function () {
        // The language file couldn't be fetched: the page stays in English, which works.
        apply('en', EN, false);
      },
    );
  }

  function start() {
    state.code = codeFromPath(location.pathname);
    if (state.code) {
      $('code').textContent = shown(state.code);
      $('code-box').hidden = false;
    } else {
      $('lead').hidden = true;
    }
    $('copy').addEventListener('click', function () {
      copyCode();
    });
    // The main button and "Open it" copy the code too, inside the tap, so the app can offer Paste after an
    // install. On iPhone the App Store opens once the copy is done.
    $('get').addEventListener('click', function (e) {
      if (!state.code) return;
      var href = $('get').href;
      if (ios && APP.appStoreId) {
        e.preventDefault();
        var go = function () {
          location.href = href;
        };
        var timer = setTimeout(go, 800);
        copyCode().then(function () {
          clearTimeout(timer);
          go();
        });
      } else {
        copyCode();
      }
    });
    $('open').addEventListener('click', function () {
      if (APP.opensInviteLinks) return;
      copyCode();
      note(t('openNote'));
    });
    // The APK for phones without Google Play: the app can offer Paste after the install too.
    $('direct').addEventListener('click', function () {
      copyCode();
    });
    var select = $('lang');
    if (select) {
      select.addEventListener('change', function () {
        setLanguage(select.value, true);
      });
      $('lang-pick').hidden = false;
    }
    var wanted = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    // The English page, buttons and all, is ready underneath: if another language is slow to arrive, the
    // page shows in English after a moment, and changes language when it comes.
    draw();
    var choice = pickLanguage(param('l'), wanted, CODES, ALIASES);
    setLanguage(choice.lang, choice.explicit);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
