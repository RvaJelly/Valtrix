// The database harness (docs/worldwide/DESIGN.md 12.3). It makes a throwaway PostgreSQL 16 cluster in a
// temporary folder, on a Unix socket only, adds what a Supabase project provides (shim.sql), applies every
// file in supabase/migrations in name order, each in one transaction, adds the test helpers (lib.sql),
// then runs each supabase/tests/*.sql test in a transaction it rolls back. At the end it stops the
// cluster and removes the folder, whatever happened.
//
//   node supabase/tests/run.mjs [<test>.sql ...] [--until <migration>] [--verbose] [--keep]
//
//   <test>.sql        run only these tests (names in supabase/tests); every migration is still applied
//   --until <name>    apply the migrations up to and including the first whose file name starts with <name>
//   --verbose         print every migration with its time, and each test's output (its "ok" lines)
//   --keep            after the tests, keep the database running until Ctrl-C and print how to connect
//
// PostgreSQL comes from PG_BIN when set, else /usr/lib/postgresql/16/bin, else `pg_config --bindir`, and
// must be version 16. initdb refuses to run as root, so under uid 0 the cluster runs as the `postgres`
// user (`runuser -u postgres --`) in a folder that user owns; psql itself runs as the caller.
//
// Other tools use it as a module (e2e/tools/schema.mjs, e2e/tools/contract.mjs):
//
//   import { withDatabase } from '../../supabase/tests/run.mjs';
//   const tables = await withDatabase((db) => db.json('select ... from information_schema.columns'));
//
// The README next to this file says what the shim provides and how to write a test.
import { spawn, spawnSync } from 'node:child_process';
import {
  chownSync,
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(TESTS_DIR, '..', '..');
export const MIGRATIONS_DIR = join(ROOT, 'supabase', 'migrations');
const SHIM = join(TESTS_DIR, 'shim.sql');
const LIB = join(TESTS_DIR, 'lib.sql');
const HELPER_FILES = new Set(['shim.sql', 'lib.sql']);
const PG_MAJOR = '16';

// pg_cron and pg_net are not installed on a plain PostgreSQL, and a `create extension` cannot be stubbed,
// so these lines are dropped while a migration is applied (20261008170000_clean_expired_stories.sql:8-9);
// shim.sql has made the objects they provide already. A line is dropped only when it is exactly one of
// these statements on its own line; the line stays (as a comment), so line numbers in errors still match.
const DROPPED_LINES = [
  /^\s*create\s+extension\s+if\s+not\s+exists\s+pg_cron\s+with\s+schema\s+pg_catalog\s*;\s*$/i,
  /^\s*create\s+extension\s+if\s+not\s+exists\s+pg_net\s+with\s+schema\s+extensions\s*;\s*$/i,
];

// ---------------------------------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------------------------------

// Every migration, in name order (the names start with their timestamp).
export function listMigrations() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort();
}

// Every test file: the .sql files next to this one, other than shim.sql and lib.sql.
export function listTests() {
  return readdirSync(TESTS_DIR)
    .filter((name) => name.endsWith('.sql') && !HELPER_FILES.has(name))
    .sort();
}

// A migration's text as it is applied: the pg_cron and pg_net lines turned into comments.
export function migrationText(name) {
  const text = readFileSync(join(MIGRATIONS_DIR, name), 'utf8');
  const dropped = [];
  const lines = text.split('\n').map((line, index) => {
    if (DROPPED_LINES.some((re) => re.test(line))) {
      dropped.push(index + 1);
      return `-- (dropped by supabase/tests/run.mjs, the shim provides it) ${line.trim()}`;
    }
    return line;
  });
  return { text: lines.join('\n'), dropped };
}

// ---------------------------------------------------------------------------------------------------
// SQL text: statements and the grants they make
// ---------------------------------------------------------------------------------------------------

// Splits SQL into statements at top-level semicolons, with comments removed and strings, quoted names
// and dollar-quoted bodies kept whole. Each statement comes with the line it starts on.
export function splitStatements(sql) {
  const out = [];
  let cur = '';
  let curLine = 0;
  let line = 1;
  let i = 0;
  const n = sql.length;
  const add = (text) => {
    if (!cur.trim() && text.trim()) curLine = line;
    cur += text;
    for (const ch of text) if (ch === '\n') line += 1;
  };
  const isIdent = (ch) => ch !== undefined && /[A-Za-z0-9_$]/.test(ch);
  while (i < n) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === '-' && next === '-') {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? n : end;
      continue;
    }
    if (ch === '/' && next === '*') {
      let depth = 1;
      let j = i + 2;
      while (j < n && depth > 0) {
        if (sql[j] === '/' && sql[j + 1] === '*') {
          depth += 1;
          j += 2;
        } else if (sql[j] === '*' && sql[j + 1] === '/') {
          depth -= 1;
          j += 2;
        } else {
          j += 1;
        }
      }
      const skipped = sql.slice(i, j);
      add(' ');
      for (const c of skipped) if (c === '\n') line += 1;
      i = j;
      continue;
    }
    if (ch === "'") {
      const escapes = (sql[i - 1] === 'e' || sql[i - 1] === 'E') && !isIdent(sql[i - 2]);
      let j = i + 1;
      while (j < n) {
        if (escapes && sql[j] === '\\') {
          j += 2;
        } else if (sql[j] === "'" && sql[j + 1] === "'") {
          j += 2;
        } else if (sql[j] === "'") {
          break;
        } else {
          j += 1;
        }
      }
      add(sql.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < n && !(sql[j] === '"' && sql[j + 1] !== '"')) j += sql[j] === '"' ? 2 : 1;
      add(sql.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    if (ch === '$' && !isIdent(sql[i - 1])) {
      const tag = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i, i + 64));
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length);
        const stop = end === -1 ? n : end + tag[0].length;
        add(sql.slice(i, stop));
        i = stop;
        continue;
      }
    }
    if (ch === ';') {
      if (cur.trim()) out.push({ text: cur.trim(), line: curLine });
      cur = '';
      i += 1;
      continue;
    }
    add(ch);
    i += 1;
  }
  if (cur.trim()) out.push({ text: cur.trim(), line: curLine });
  return out;
}

// Splits at top-level commas (outside parentheses).
function splitTop(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth -= 1;
    else if (text[i] === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts.filter(Boolean);
}

// Where ` <word> ` first (or last) stands outside parentheses.
function findTop(text, word, last = false) {
  const re = new RegExp(`\\s${word}\\s`, 'g');
  let found = -1;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    let depth = 0;
    for (let i = 0; i < m.index; i += 1) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')') depth -= 1;
    }
    if (depth === 0) {
      found = m.index;
      if (!last) break;
    }
  }
  return found;
}

const API_ROLES = new Set(['anon', 'authenticated', 'service_role']);
const PRIVILEGES = {
  function: ['execute'],
  table: ['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger'],
  schema: ['usage', 'create'],
};

function qualify(name) {
  return name.includes('.') ? name : `public.${name}`;
}

// The privileges the migrations give or take from the API roles (anon, authenticated, service_role):
// every GRANT and REVOKE on a function, table (and its columns) or schema, read in migration order, the
// last word on each privilege kept. "All functions (tables) in schema s" counts for those created before
// it. A grant or revoke this cannot read stops the run, so nothing is skipped without being seen.
// Returns rows { kind: 'function' | 'table' | 'column' | 'schema', object, column, role, privilege,
// granted, source: '<file>:<line>' }.
export function readGrants(files) {
  const state = new Map();
  const created = { function: [], table: [] };
  const set = (kind, object, column, role, privilege, granted, source) => {
    const key = [kind, object, column ?? '', role, privilege].join('|');
    state.delete(key);
    if (kind === 'column' && !granted) return;
    state.set(key, { kind, object, column: column ?? null, role, privilege, granted, source });
  };
  for (const { name, text } of files) {
    for (const statement of splitStatements(text)) {
      const sql = statement.text.replace(/\s+/g, ' ').trim();
      const lower = sql.toLowerCase();
      const source = `${name}:${statement.line}`;
      const made = /^create (?:or replace )?function ([a-z0-9_."]+)\s*\(/.exec(lower);
      if (made) created.function.push(qualify(made[1].replaceAll('"', '')));
      const table = /^create (?:unlogged )?table (?:if not exists )?([a-z0-9_."]+)/.exec(lower);
      if (table) created.table.push(qualify(table[1].replaceAll('"', '')));
      const verb = /^(grant|revoke)\s/.exec(lower);
      if (!verb) continue;
      const fail = (why) => {
        throw new Error(`supabase/tests/run.mjs cannot read the ${verb[1]} at ${source} (${why}): ${sql}`);
      };
      if (/"[^"]*[A-Z][^"]*"/.test(sql)) fail('a quoted name with capitals');
      const body = lower.replaceAll('"', '');
      const on = findTop(body, 'on');
      if (on === -1) continue; // role membership (grant a to b)
      const granted = verb[1] === 'grant';
      const roleAt = findTop(body, granted ? 'to' : 'from', true);
      if (roleAt === -1 || roleAt < on) fail(`no ${granted ? 'to' : 'from'}`);
      let privileges = body.slice(verb[0].length, on).trim();
      if (!granted && privileges.startsWith('grant option for ')) continue; // takes no privilege away
      const target = body.slice(on + 4, roleAt).trim();
      const roles = splitTop(
        body
          .slice(roleAt + (granted ? 4 : 6))
          .replace(/\s+with grant option$/, '')
          .replace(/\s+granted by \S+$/, '')
          .replace(/\s+(cascade|restrict)$/, ''),
      ).filter((role) => API_ROLES.has(role));
      if (!roles.length) continue;

      let kind;
      let objects;
      let m;
      if ((m = /^(?:function|procedure|routine)s? (.+)$/.exec(target))) {
        kind = 'function';
        objects = splitTop(m[1]).map((o) => qualify(o.replace(/\s*\(\s*/, '(').replace(/\s*\)$/, ')')));
      } else if ((m = /^all (functions|procedures|routines|tables) in schema (.+)$/.exec(target))) {
        kind = m[1] === 'tables' ? 'table' : 'function';
        const schemas = splitTop(m[2]);
        objects = [...new Set(created[kind].filter((o) => schemas.includes(o.split('.')[0])))];
      } else if ((m = /^schema (.+)$/.exec(target))) {
        kind = 'schema';
        objects = splitTop(m[1]);
      } else if (/^(all sequences in schema|sequence|database|language|type|domain|foreign|large object|tablespace|parameter)\b/.test(target)) {
        continue; // not checked
      } else {
        kind = 'table';
        objects = splitTop(target.replace(/^table /, '')).map(qualify);
      }
      if (objects.some((o) => !/^[a-z0-9_.]+(\([a-z0-9_, .[\]]*\))?$/.test(o))) fail('an object name');

      const items = splitTop(privileges);
      for (const item of items) {
        const pm = /^([a-z ]+?)(?:\s*\(([^)]*)\))?$/.exec(item);
        if (!pm) fail(`the privilege "${item}"`);
        const word = pm[1].trim();
        const list = word === 'all' || word === 'all privileges' ? PRIVILEGES[kind] : [word];
        if (list.some((p) => !PRIVILEGES[kind].includes(p))) fail(`"${word}" on a ${kind}`);
        const columns = pm[2] ? splitTop(pm[2]) : null;
        if (columns && kind !== 'table') fail('columns on something other than a table');
        for (const object of objects) {
          for (const role of roles) {
            for (const privilege of list) {
              if (columns) {
                for (const column of columns) set('column', object, column, role, privilege, granted, source);
              } else {
                set(kind, object, null, role, privilege, granted, source);
                if (kind === 'table' && !granted) {
                  // Revoking a table's privilege takes the same privilege off each of its columns.
                  for (const [key, row] of state) {
                    if (row.kind === 'column' && row.object === object && row.role === role && row.privilege === privilege) {
                      state.delete(key);
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  return [...state.values()];
}

// ---------------------------------------------------------------------------------------------------
// The cluster
// ---------------------------------------------------------------------------------------------------

function sh(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...options });
  if (r.error) throw r.error;
  return r;
}

// The PostgreSQL 16 binaries.
export function findPostgres() {
  const candidates = [];
  if (process.env.PG_BIN) candidates.push(process.env.PG_BIN);
  candidates.push(`/usr/lib/postgresql/${PG_MAJOR}/bin`);
  const config = spawnSync('pg_config', ['--bindir'], { encoding: 'utf8' });
  if (!config.error && config.status === 0) candidates.push(config.stdout.trim());
  for (const dir of candidates) {
    if (!existsSync(join(dir, 'postgres')) || !existsSync(join(dir, 'initdb'))) {
      if (dir === process.env.PG_BIN) throw new Error(`PG_BIN=${dir} has no postgres and initdb`);
      continue;
    }
    const version = sh(join(dir, 'postgres'), ['--version']).stdout.trim();
    const major = /\s(\d+)(\.\d+)?/.exec(version)?.[1];
    if (major !== PG_MAJOR) {
      if (dir === process.env.PG_BIN) throw new Error(`PG_BIN=${dir} is ${version}; the harness needs PostgreSQL ${PG_MAJOR}`);
      continue;
    }
    const psql = existsSync(join(dir, 'psql')) ? join(dir, 'psql') : 'psql';
    return { dir, version, psql };
  }
  throw new Error(
    `PostgreSQL ${PG_MAJOR} not found: set PG_BIN to its bin folder (tried ${candidates.join(', ') || 'nothing'})`,
  );
}

function osUser(name) {
  const uid = sh('id', ['-u', name]);
  const gid = sh('id', ['-g', name]);
  if (uid.status !== 0 || gid.status !== 0) {
    throw new Error(`running as root, the harness needs the "${name}" user to run PostgreSQL (initdb refuses root)`);
  }
  return { uid: Number(uid.stdout), gid: Number(gid.stdout) };
}

// Databases started and not yet stopped, and every child process (the servers, psql) still running, so
// an interrupted run stops its servers, waits for its children (reaping them) and removes its folders.
const running = new Set();
const children = new Set();
const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
let keepWaiter = null; // --keep: Ctrl-C ends the wait instead of the process
let interrupted = false;
async function onSignal(signal) {
  if (keepWaiter) {
    const done = keepWaiter;
    keepWaiter = null;
    done();
    return;
  }
  if (interrupted) return;
  interrupted = true;
  for (const db of running) db.halt();
  const until = Date.now() + 10000;
  while (children.size && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
  for (const db of running) db.stopNow();
  process.exit(signal === 'SIGINT' ? 130 : 143);
}
function onExit() {
  for (const db of running) db.stopNow();
}
function track(db) {
  if (running.size === 0) {
    process.on('exit', onExit);
    for (const s of signals) process.on(s, onSignal);
  }
  running.add(db);
}
function untrack(db) {
  running.delete(db);
  if (running.size === 0) {
    process.off('exit', onExit);
    for (const s of signals) process.off(s, onSignal);
  }
}

function quote(text) {
  return `'${String(text).replaceAll("'", "''")}'`;
}

// A string as a dollar-quoted literal whose tag does not occur in it.
function dollar(text) {
  let tag = 'm';
  while (text.includes(`$${tag}$`)) tag += 'x';
  return `$${tag}$${text}$${tag}$`;
}

// Starts a cluster and, unless told otherwise, applies the shim, the migrations and lib.sql.
//   options.migrations  false: only the shim (and lib.sql)
//   options.until       apply migrations up to and including the first whose name starts with this
//   options.lib         false: no lib.sql (and no tests.migration_grants, tests.migrations)
//   options.log         (line) => void, for progress lines
// Resolves to a handle: { dir, socket, port, version, migrations: [{ name, ms, dropped }],
//   psql(input, { args, file, env }) -> { code, stdout, stderr }, query(sql) -> stdout,
//   json(sql) -> the rows of a select as objects, stop() }.
export async function startDatabase(options = {}) {
  const log = options.log ?? (() => {});
  const pg = findPostgres();
  const root = process.getuid?.() === 0;
  const owner = root ? osUser('postgres') : null;
  let base = tmpdir();
  // A Unix socket path is limited to about 107 bytes.
  if (join(base, 'voltrix-db-XXXXXX', '.s.PGSQL.65535').length > 100) base = '/tmp';
  const dir = mkdtempSync(join(base, 'voltrix-db-'));
  const data = join(dir, 'data');
  const port = 40000 + Math.floor(Math.random() * 20000);
  const asOwner = (cmd, args) => (root ? ['runuser', ['-u', 'postgres', '--', cmd, ...args]] : [cmd, args]);
  // The server runs as a child of this process (through runuser under root), not as a daemon, so it is
  // reaped here and never left to whatever init the machine has.
  let server = null;
  let serverExit = null;
  let stopped = false;
  const serverRunning = () => server !== null && server.exitCode === null && server.signalCode === null;
  // The postmaster's pid, from its lock file (null before it has written it).
  const postmasterPid = () => {
    try {
      const pid = Number(readFileSync(join(data, 'postmaster.pid'), 'utf8').split('\n')[0]);
      return pid > 0 ? pid : null;
    } catch {
      return null;
    }
  };
  const signalServer = (signal) => {
    const pid = postmasterPid();
    try {
      if (pid) process.kill(pid, signal);
      else if (serverRunning()) server.kill(signal);
    } catch {
      // already gone
    }
  };
  const alive = (pid) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

  const db = {
    dir,
    socket: dir,
    port,
    version: pg.version,
    migrations: [],
    // Asks the server to stop at once (it ends every session, so running psql ends too).
    halt() {
      if (serverRunning()) signalServer('SIGQUIT');
    },
    // Stops the server at once and removes the folder. Synchronous, so it also works while the process
    // is exiting (an error, Ctrl-C).
    stopNow() {
      if (stopped) return;
      stopped = true;
      untrack(db);
      const pid = postmasterPid();
      if (serverRunning()) {
        signalServer('SIGQUIT'); // PostgreSQL's immediate shutdown
        const until = Date.now() + 10000;
        while (pid && alive(pid) && Date.now() < until) pause(20);
        if (pid && alive(pid)) process.kill(pid, 'SIGKILL');
      }
      rmSync(dir, { recursive: true, force: true });
    },
    async stop() {
      if (stopped) return;
      if (serverRunning()) {
        signalServer('SIGINT'); // a fast shutdown: sessions end, then the server exits
        const timer = setTimeout(() => signalServer('SIGQUIT'), 30000);
        await serverExit;
        clearTimeout(timer);
      }
      db.stopNow();
    },
    psql(input, { args = [], env = {} } = {}) {
      return run(
        pg.psql,
        ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', dir, '-p', String(port), '-U', 'postgres', '-d', 'postgres', ...args],
        { cwd: ROOT, input, env: { ...psqlEnv(), ...env } },
      );
    },
    async query(sql) {
      const r = await db.psql(sql, { args: ['-A', '-t', '-f', '-'] });
      if (r.code !== 0) throw new Error(`query failed:\n${r.stderr.trim()}\n--- the query ---\n${sql}`);
      return r.stdout;
    },
    async json(sql) {
      const out = await db.query(`select coalesce(json_agg(q), '[]'::json) from (${sql}) q;`);
      return JSON.parse(out.trim());
    },
  };
  track(db);

  try {
    if (owner) chownSync(dir, owner.uid, owner.gid);
    let t = Date.now();
    {
      const [cmd, args] = asOwner(join(pg.dir, 'initdb'), [
        '-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8', '--lc-messages=C', '-N',
      ]);
      const r = await run(cmd, args, { cwd: dir });
      if (r.code !== 0) throw new Error(`initdb failed:\n${r.stdout}${r.stderr}`);
    }
    // Settings Supabase has (UTC, ISO dates) and settings that make a throwaway cluster quick. No TCP.
    const conf = [
      "listen_addresses = ''",
      `unix_socket_directories = '${dir}'`,
      `port = ${port}`,
      "timezone = 'UTC'",
      "log_timezone = 'UTC'",
      "datestyle = 'iso, mdy'",
      'fsync = off',
      'synchronous_commit = off',
      'full_page_writes = off',
      'max_connections = 20',
      "shared_buffers = '64MB'",
      'max_locks_per_transaction = 256',
    ];
    writeFileSync(join(data, 'postgresql.conf'), `${readFileSync(join(data, 'postgresql.conf'), 'utf8')}\n${conf.join('\n')}\n`);
    {
      const logFile = join(dir, 'postgres.log');
      const fd = openSync(logFile, 'a');
      const [cmd, args] = asOwner(join(pg.dir, 'postgres'), ['-D', data]);
      server = spawn(cmd, args, { cwd: dir, stdio: ['ignore', fd, fd] });
      closeSync(fd);
      children.add(server);
      serverExit = new Promise((resolvePromise) =>
        server.once('exit', () => {
          children.delete(server);
          resolvePromise();
        }),
      );
      server.on('error', () => {});
      const serverLog = () => (existsSync(logFile) ? readFileSync(logFile, 'utf8') : '');
      const until = Date.now() + 60000;
      for (;;) {
        if (server.exitCode !== null || server.signalCode !== null) {
          throw new Error(`PostgreSQL did not start:\n${serverLog()}`);
        }
        const ready = await run(join(pg.dir, 'pg_isready'), ['-q', '-h', dir, '-p', String(port), '-U', 'postgres', '-d', 'postgres']);
        if (ready.code === 0) break;
        if (Date.now() > until) throw new Error(`PostgreSQL was not ready after 60 s:\n${serverLog()}`);
        await new Promise((r) => setTimeout(r, 50));
      }
    }
    log(`cluster: ${pg.version.replace(/^postgres \(PostgreSQL\) /, 'PostgreSQL ')} in ${Date.now() - t} ms`);

    t = Date.now();
    await applyFile(db, SHIM, readFileSync(SHIM, 'utf8'));
    log(`shim.sql: ${Date.now() - t} ms`);

    if (options.migrations !== false) {
      let names = listMigrations();
      if (options.until) {
        const last = names.findIndex((name) => name.startsWith(options.until));
        if (last === -1) throw new Error(`--until ${options.until}: no migration starts with that`);
        names = names.slice(0, last + 1);
      }
      for (const name of names) {
        const { text, dropped } = migrationText(name);
        t = Date.now();
        const version = /^(\d+)_/.exec(name)?.[1] ?? name;
        const record = `insert into supabase_migrations.schema_migrations (version, name) values (${quote(version)}, ${quote(name.replace(/^\d+_/, '').replace(/\.sql$/, ''))});`;
        await applyFile(db, join(MIGRATIONS_DIR, name), text, record);
        db.migrations.push({ name, ms: Date.now() - t, dropped, text });
        log(`${name}: ${Date.now() - t} ms${dropped.length ? ` (lines ${dropped.join(', ')} dropped)` : ''}`);
      }
    }

    if (options.lib !== false) {
      t = Date.now();
      await applyFile(db, LIB, readFileSync(LIB, 'utf8'));
      const grants = readGrants(db.migrations.map(({ name, text }) => ({ name, text })));
      const rows = grants.map(
        (g) =>
          `(${quote(g.kind)}, ${quote(g.object)}, ${g.column ? quote(g.column) : 'null'}, ${quote(g.role)}, ${quote(g.privilege)}, ${g.granted}, ${quote(g.source)})`,
      );
      const migrations = db.migrations.map(({ name, text }) => `(${quote(name)}, ${dollar(text)})`);
      const load = [
        rows.length
          ? `insert into tests.migration_grants (kind, object, column_name, role, privilege, granted, source) values\n${rows.join(',\n')};`
          : '',
        migrations.length ? `insert into tests.migrations (name, sql) values\n${migrations.join(',\n')};` : '',
      ].join('\n');
      const r = await db.psql(load, { args: ['-1', '-f', '-'] });
      if (r.code !== 0) throw new Error(`loading tests.migration_grants failed:\n${r.stderr}`);
      log(`lib.sql: ${Date.now() - t} ms (${grants.length} grants read from the migrations)`);
    }
    return db;
  } catch (error) {
    db.stopNow();
    throw error;
  }
}

// Starts a database, hands it to fn, and always stops it.
export async function withDatabase(fn, options = {}) {
  const db = await startDatabase(options);
  try {
    return await fn(db);
  } finally {
    await db.stop();
  }
}

function psqlEnv() {
  const env = { ...process.env, PGAPPNAME: 'voltrix-tests', PGTZ: 'UTC', PGCLIENTENCODING: 'UTF8' };
  for (const key of ['PGHOST', 'PGHOSTADDR', 'PGPORT', 'PGUSER', 'PGDATABASE', 'PGPASSWORD', 'PGSERVICE', 'PGOPTIONS', 'PGSSLMODE', 'PSQLRC']) {
    delete env[key];
  }
  return env;
}

function run(cmd, args, { cwd, input, env } = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd, env: env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] });
    children.add(child);
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (error) => {
      children.delete(child);
      reject(error);
    });
    child.on('exit', () => children.delete(child));
    child.on('close', (code, signal) => resolvePromise({ code: code ?? (signal ? 1 : 0), stdout, stderr }));
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
  });
}

// Applies one file whole, in one transaction (BEGIN, the file, any extra statement, COMMIT; any error
// rolls all of it back and stops the run). Notices are left out; warnings are kept for the error.
async function applyFile(db, path, text, extra = '') {
  const shown = relative(ROOT, path);
  // The text goes through a file named like the original, so psql's errors name the file and its line.
  const copy = join(db.dir, 'apply', basename(path));
  mkdirSync(dirname(copy), { recursive: true });
  writeFileSync(copy, text);
  const args = ['-1', '-f', copy];
  if (extra) args.push('-c', extra);
  const r = await db.psql('', { args, env: { PGOPTIONS: '-c client_min_messages=warning' } });
  rmSync(copy, { force: true });
  if (r.code !== 0) {
    const where = r.stderr.replaceAll(copy, shown).trim();
    throw new Error(`${shown} did not apply (rolled back):\n${where}`);
  }
}

// ---------------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------------

// Runs one test file in a transaction that is rolled back. Resolves to { name, ok, count, failures,
// output, error, ms }.
export async function runTest(db, name) {
  const path = join(TESTS_DIR, name);
  const t = Date.now();
  const input = [
    '\\set ON_ERROR_STOP 1',
    '\\set SHOW_CONTEXT errors',
    'begin;',
    `select tests.begin(${quote(name)});`,
    `\\i ${quote(path)}`,
    "select 'tests.end ' || tests.end();",
    'rollback;',
    '',
  ].join('\n');
  const r = await db.psql(input, { args: ['-A', '-t', '-f', '-'] });
  const ms = Date.now() - t;
  const endLine = r.stdout.split('\n').find((l) => l.startsWith('tests.end '));
  const output = r.stdout
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('tests.end '))
    .join('\n');
  if (r.code !== 0 || !endLine) {
    // The file stopped: the failures so far are in the warnings tests.record() raised.
    const warning = /^psql:[^\n]*WARNING: {2}(not ok \d+ - [^\n]*(?:\n(?!psql:)[^\n]*)*)\n?/gm;
    const failed = [...r.stderr.matchAll(warning)].map((m) => m[1]);
    const rest = r.stderr.replace(warning, '').replaceAll(path, relative(ROOT, path)).trim();
    return { name, ok: false, count: null, failures: failed, output, error: rest || `psql exited with ${r.code}`, ms, stderr: r.stderr };
  }
  const summary = JSON.parse(endLine.slice('tests.end '.length));
  const failures = summary.failures.map((f) => `not ok ${f.n} - ${f.message}${f.diag ? `\n${f.diag}` : ''}`);
  let error = summary.error ?? null;
  if (!error && summary.count === 0) error = 'no assertions ran (a test makes at least one tests.ok)';
  return { name, ok: !error && failures.length === 0, count: summary.count, failures, output, error, ms, stderr: r.stderr };
}

// ---------------------------------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------------------------------

function parseArgs(argv) {
  const opts = { tests: [], until: null, verbose: false, keep: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--until') opts.until = argv[++i];
    else if (a.startsWith('--until=')) opts.until = a.slice('--until='.length);
    else if (a === '--verbose' || a === '-v') opts.verbose = true;
    else if (a === '--keep') opts.keep = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('-')) throw new Error(`unknown option ${a} (see --help)`);
    else opts.tests.push(basename(a));
  }
  if (opts.until === undefined) throw new Error('--until needs a migration name');
  return opts;
}

function indent(text, by = '    ') {
  return text
    .split('\n')
    .map((l) => by + l)
    .join('\n');
}

async function main() {
  const started = Date.now();
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (opts.help) {
    const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    const head = lines.slice(0, lines.findIndex((line) => !line.startsWith('//')));
    console.log(head.map((line) => line.replace(/^\/\/ ?/, '')).join('\n'));
    return 0;
  }
  const all = listTests();
  const tests = opts.tests.length ? opts.tests : all;
  const unknown = tests.filter((name) => !all.includes(name));
  if (unknown.length) {
    console.error(`no such test in supabase/tests: ${unknown.join(', ')}`);
    return 2;
  }

  let db;
  try {
    db = await startDatabase({ until: opts.until, log: opts.verbose ? (l) => console.log(`  ${l}`) : undefined });
  } catch (error) {
    console.error(`FAIL  ${error.message}`);
    return 1;
  }
  let failed = 0;
  try {
    const total = db.migrations.reduce((sum, m) => sum + m.ms, 0);
    const dropped = db.migrations.filter((m) => m.dropped.length).map((m) => `${m.name}:${m.dropped.join(',')}`);
    console.log(
      `ok    ${db.migrations.length} migrations applied in name order, each in one transaction (${(total / 1000).toFixed(1)} s)` +
        (dropped.length ? `; create extension lines dropped: ${dropped.join(' ')}` : ''),
    );
    for (const name of tests) {
      const result = await runTest(db, name);
      const time = `${(result.ms / 1000).toFixed(1)} s`;
      if (result.ok) {
        console.log(`ok    ${name}: ${result.count} assertions (${time})`);
      } else {
        failed += 1;
        let what = 'stopped by an error';
        if (result.count !== null) {
          what = result.failures.length ? `${result.failures.length} of ${result.count} assertions failed` : `${result.count} assertions`;
        }
        console.log(`FAIL  ${name}: ${what} (${time})`);
        for (const f of result.failures) console.log(indent(f));
        if (result.error) console.log(indent(result.error));
      }
      if (opts.verbose) {
        if (result.output) console.log(indent(result.output));
        if (result.stderr?.trim()) console.log(indent(result.stderr.trim()));
      }
    }
    if (opts.keep) {
      console.log(
        `\nThe database is running. Connect with:\n  ${findPostgres().psql} -h ${db.socket} -p ${db.port} -U postgres postgres\n` +
          'Press Ctrl-C to stop it and remove its folder.',
      );
      await new Promise((resolvePromise) => {
        keepWaiter = resolvePromise;
      });
    }
  } finally {
    await db.stop();
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (failed) {
    console.log(`FAIL  ${failed} of ${tests.length} test files failed (${seconds} s)`);
    return 1;
  }
  console.log(`ok    ${tests.length} test file${tests.length === 1 ? '' : 's'} passed; the cluster is stopped and its folder removed (${seconds} s)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main();
}
