// Writing generated folders, or with --check comparing them with what is on disk.
//
// A folder target (the apps' generated/, the functions' _shared/i18n/) is written whole: files the run makes are
// written when they changed (so Metro's cache keeps unchanged files), files it no longer makes are removed, and the
// folder gets a `.gitignore` holding `*` when git must not see it. Single-file targets (site, store, native) use
// write() and remove() through the same object.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { listFiles, posix } from './util.mjs';

export class Writer {
  constructor({ check = false, log = console.log } = {}) {
    this.check = check;
    this.log = log;
    this.differences = [];
    this.written = 0;
  }

  same(path, content) {
    if (!existsSync(path)) return false;
    const now = readFileSync(path);
    const want = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    return now.equals(want);
  }

  // One file.
  write(path, content, label = path) {
    if (this.same(path, content)) return;
    if (this.check) {
      this.differences.push(`${existsSync(path) ? 'differs' : 'missing'}: ${label}`);
      return;
    }
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    this.written++;
  }

  remove(path, label = path) {
    if (!existsSync(path)) return;
    if (this.check) {
      this.differences.push(`should not exist: ${label}`);
      return;
    }
    rmSync(path, { force: true });
  }

  // A whole folder: files is a Map of relative path -> content. `ignored` writes the `.gitignore` holding `*`.
  folder(dir, files, { ignored = true, label = dir } = {}) {
    const all = new Map(files);
    if (ignored) all.set('.gitignore', '*\n');
    for (const [rel, content] of all) this.write(join(dir, rel), content, `${label}/${rel}`);
    for (const path of listFiles(dir)) {
      const rel = posix(path.slice(dir.length + 1));
      if (!all.has(rel)) this.remove(path, `${label}/${rel}`);
    }
  }
}
