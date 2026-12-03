// Where things are, from this file's place in the repository.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const E2E = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = resolve(E2E, '..');
export const OUT = join(E2E, 'out');
export const CACHE = join(E2E, '.cache');
export const APPS = ['coach', 'client'];
export const appDir = (app, repo = REPO) => join(repo, 'apps', app);
