// Supabase Storage in the fake (storage-js 2.117.3): signed URLs (one and many), uploads, downloads, public and
// authenticated objects, image renders, listing and removal. A fixture's `storage` maps '<bucket>/<path>' to
// { type, body } (body a Buffer or text) or to { file } (a path relative to e2e/fixtures/files/).
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

import { E2E } from '../lib/paths.mjs';

const TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.pdf': 'application/pdf',
  '.json': 'application/json',
  '.txt': 'text/plain',
};

export function createStorage(fake) {
  const objects = new Map();
  for (const f of fake.fixtures.storage) {
    for (const [key, value] of Object.entries(f)) objects.set(key, value);
  }

  function read(key) {
    const o = objects.get(key);
    if (!o) return null;
    if (o.file) {
      return { type: o.type ?? TYPES[extname(o.file).toLowerCase()] ?? 'application/octet-stream', body: readFileSync(join(E2E, 'fixtures', 'files', o.file)) };
    }
    return { type: o.type ?? TYPES[extname(key).toLowerCase()] ?? 'application/octet-stream', body: o.body };
  }

  const notFound = () => ({ status: 400, body: { statusCode: '404', error: 'not_found', message: 'Object not found' } });
  const signed = (key) => `/object/sign/${key}?token=e2e.${Buffer.from(key).toString('base64url')}`;

  // Answers /storage/v1/<path>.
  function handle({ method, path, body, raw, headers, ctx }) {
    const parts = path.split('/').map(decodeURIComponent);
    // object/sign/<bucket>/<path> (one) or object/sign/<bucket> with paths (many); GET serves the file.
    if (parts[0] === 'object' && parts[1] === 'sign') {
      const bucket = parts[2];
      const rest = parts.slice(3).join('/');
      if (method === 'GET') {
        const file = read(`${bucket}/${rest}`);
        return file ? { status: 200, headers: { 'content-type': file.type }, body: file.body } : notFound();
      }
      if (rest) {
        const key = `${bucket}/${rest}`;
        if (!objects.has(key)) {
          fake.note('storage', `no object ${key}`);
          return notFound();
        }
        return { status: 200, body: { signedURL: signed(key) } };
      }
      const paths = Array.isArray(body?.paths) ? body.paths : [];
      return {
        status: 200,
        body: paths.map((p) => {
          const key = `${bucket}/${p}`;
          if (!objects.has(key)) fake.note('storage', `no object ${key}`);
          return objects.has(key)
            ? { error: null, path: p, signedURL: signed(key) }
            : { error: 'Either the object does not exist or you do not have access to it', path: p, signedURL: null };
        }),
      };
    }
    if (parts[0] === 'object' && parts[1] === 'list' && method === 'POST') {
      const bucket = parts[2];
      const prefix = `${bucket}/${body?.prefix ? `${body.prefix.replace(/\/$/, '')}/` : ''}`;
      const names = [...objects.keys()].filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
      return {
        status: 200,
        body: names.sort().map((name) => ({ name, id: name, updated_at: fake.now.toISOString(), metadata: {} })),
      };
    }
    if (parts[0] === 'object' && (parts[1] === 'public' || parts[1] === 'authenticated') && method === 'GET') {
      const file = read(parts.slice(2).join('/'));
      return file ? { status: 200, headers: { 'content-type': file.type }, body: file.body } : notFound();
    }
    if (parts[0] === 'render' && parts[1] === 'image') {
      const file = read(parts.slice(3).join('/'));
      return file ? { status: 200, headers: { 'content-type': file.type }, body: file.body } : notFound();
    }
    if (parts[0] === 'object' && method === 'DELETE') {
      const bucket = parts[1];
      const prefixes = Array.isArray(body?.prefixes) ? body.prefixes : [];
      const removed = prefixes.filter((p) => objects.delete(`${bucket}/${p}`));
      return { status: 200, body: removed.map((name) => ({ name, bucket_id: bucket })) };
    }
    if (parts[0] === 'object' && (method === 'POST' || method === 'PUT')) {
      const key = parts.slice(1).join('/');
      if (!ctx.uid) return { status: 400, body: { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' } };
      objects.set(key, { type: headers.get('content-type') ?? 'application/octet-stream', body: raw ?? Buffer.alloc(0) });
      return { status: 200, body: { Key: key, Id: fake.db.newId() } };
    }
    if (parts[0] === 'object' && method === 'GET') {
      const file = read(parts.slice(1).join('/'));
      return file ? { status: 200, headers: { 'content-type': file.type }, body: file.body } : notFound();
    }
    return null;
  }

  return { handle, objects };
}
