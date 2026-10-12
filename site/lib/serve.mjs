// A small static server that behaves like Cloudflare Pages for this site, for the tests and for a local preview:
// _redirects first (even when a file exists at the address; :name matches one path segment, * matches the rest;
// the first matching rule wins), then Pages' clean addresses (/terms serves terms.html, /terms.html and
// /index.html redirect, a folder without its slash redirects to it), then 404.html; _headers on every answer.
//
//   node site/lib/serve.mjs [dir=site/dist] [port=8788]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

// "/i/:code" or "/assets/*" -> a RegExp with named groups.
function pattern(path) {
  let re = '';
  let splat = false;
  for (const piece of path.split(/(\*|:[A-Za-z]\w*)/)) {
    if (piece === '*') {
      if (splat) throw new Error(`Two splats in ${path}`);
      splat = true;
      re += '(?<splat>.*)';
    } else if (piece.startsWith(':')) re += `(?<${piece.slice(1)}>[^/]+)`;
    else re += piece.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function parseRedirects(text) {
  const rules = [];
  for (const line of text.split('\n')) {
    const l = line.trim();
    if (!l || l.startsWith('#')) continue;
    const [from, to, status = '302'] = l.split(/\s+/);
    if (!from || !to) throw new Error(`_redirects: can't read "${line}"`);
    rules.push({ from, to, status: Number(status), re: pattern(from) });
  }
  return rules;
}

export function parseHeaders(text) {
  const rules = [];
  let rule = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      rule = { path: line.trim(), re: pattern(line.trim()), set: [], detach: [] };
      rules.push(rule);
      continue;
    }
    if (!rule) throw new Error(`_headers: "${line}" comes before any address`);
    const l = line.trim();
    if (l.startsWith('! ')) rule.detach.push(l.slice(2).trim().toLowerCase());
    else {
      const i = l.indexOf(':');
      if (i < 1) throw new Error(`_headers: can't read "${line}"`);
      rule.set.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]);
    }
  }
  return rules;
}

// The headers Pages would send for `path`: every matching rule's, a repeated header joined with ", ".
export function headersFor(rules, path) {
  const out = new Map();
  for (const rule of rules) {
    if (!rule.re.test(path)) continue;
    for (const name of rule.detach) out.delete(name);
    for (const [name, value] of rule.set) {
      const key = name.toLowerCase();
      out.set(key, out.has(key) ? `${out.get(key)}, ${value}` : value);
    }
  }
  return out;
}

export function startServer(dir, port = 0) {
  const root = resolve(dir);
  const read = (name) => (existsSync(join(root, name)) ? readFileSync(join(root, name), 'utf8') : '');
  const redirects = parseRedirects(read('_redirects'));
  const headerRules = parseHeaders(read('_headers'));
  const isFile = (p) => existsSync(p) && statSync(p).isFile();

  // The file Pages serves for a clean address, or a redirect to the clean address.
  function resolvePath(pathname) {
    const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
    const abs = join(root, safe);
    if (!abs.startsWith(root)) return { status: 404 };
    if (pathname.endsWith('/index.html')) return { redirect: pathname.slice(0, -'index.html'.length) };
    if (pathname.endsWith('.html')) return { redirect: pathname.slice(0, -'.html'.length) };
    if (pathname.endsWith('/')) {
      return isFile(join(abs, 'index.html')) ? { file: join(abs, 'index.html') } : { status: 404 };
    }
    if (isFile(abs)) return { file: abs };
    if (isFile(`${abs}.html`)) return { file: `${abs}.html` };
    if (isFile(join(abs, 'index.html'))) return { redirect: `${pathname}/` };
    return { status: 404 };
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, file, extra = {}) => {
      const headers = Object.fromEntries(headersFor(headerRules, url.pathname));
      Object.assign(headers, extra);
      if (file) headers['content-type'] ??= TYPES[extname(file)] ?? 'application/octet-stream';
      res.writeHead(status, headers);
      if (file && req.method !== 'HEAD') createReadStream(file).pipe(res);
      else res.end();
    };
    let pathname = url.pathname;
    for (const rule of redirects) {
      const m = rule.re.exec(pathname);
      if (!m) continue;
      let to = rule.to;
      for (const [k, v] of Object.entries(m.groups ?? {})) to = to.replace(`:${k}`, v);
      if (rule.status === 200) {
        pathname = to;
        break;
      }
      return send(rule.status, null, { location: to + url.search });
    }
    let found;
    try {
      found = resolvePath(pathname);
    } catch {
      found = { status: 404 };
    }
    if (found.redirect) return send(308, null, { location: found.redirect + url.search });
    if (found.file) return send(200, found.file);
    const notFound = join(root, '404.html');
    return send(404, isFile(notFound) ? notFound : null);
  });
  return new Promise((ok) => {
    server.listen(port, '127.0.0.1', () => ok({ server, port: server.address().port }));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
  const { port } = await startServer(dir, Number(process.argv[3] ?? 8788));
  console.log(`Serving ${dir} at http://localhost:${port}/`);
}
