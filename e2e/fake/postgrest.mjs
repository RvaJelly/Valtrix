// The PostgREST subset of the fake (DESIGN 12.1): every builder form the apps use through postgrest-js 2.117.3.
//
//   GET/HEAD /rest/v1/<table>   select with columns, aliases, casts, JSON paths, embeds (to-one, to-many, !inner,
//                               !hint, embedded filters, order and limit, count aggregates), filters (eq, neq, gt,
//                               gte, lt, lte, like, ilike, match, imatch, is, isdistinct, in, cs, cd, ov, fts and
//                               friends, with not. and any/all), or= and and= (nested), order (asc, desc, nullsfirst,
//                               nullslast), limit, offset, count=exact, single and maybe-single answers
//   POST /rest/v1/<table>       insert and upsert (merge or ignore duplicates, on_conflict, columns, missing=default),
//                               return=minimal or representation
//   PATCH, DELETE               update and delete with filters, return=minimal or representation
//   POST/GET/HEAD /rest/v1/rpc/<fn>   a fixture handler; a set of rows can be filtered, ordered, limited and selected
//
// Errors carry PostgREST's codes: PGRST116 (single with 0 or 2+ rows), PGRST200 and PGRST201 (embeds), PGRST202
// (no such function), PGRST205 (no such table), 23505 (duplicate key), 42501 (row level security). The fake does
// not check column names: holding it to the real schema is F2c's `strict.mjs`, which plugs in through `hooks`.
import { canRead, canWrite } from './policies.mjs';

export class RestError extends Error {
  constructor(status, body) {
    super(body.message);
    this.status = status;
    this.body = { code: body.code ?? null, details: body.details ?? null, hint: body.hint ?? null, message: body.message };
  }
}

// ---------- Parsing ----------

// Splits at a separator outside parentheses and double quotes.
function split(text, sep = ',') {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let cur = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '\\' && quoted) {
      cur += c + (text[i + 1] ?? '');
      i += 1;
      continue;
    }
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === '(') depth += 1;
    else if (!quoted && c === ')') depth -= 1;
    if (c === sep && depth === 0 && !quoted) {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  parts.push(cur);
  return parts.filter((p, i, all) => p !== '' || all.length > 1);
}

const unquote = (s) => (s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1).replace(/\\(.)/g, '$1') : s);

// A column reference: name, JSON path (-> and ->>), cast.
function parseField(text) {
  let rest = text;
  let cast = null;
  const castAt = rest.lastIndexOf('::');
  if (castAt > 0 && !rest.slice(castAt).includes('>')) {
    cast = rest.slice(castAt + 2);
    rest = rest.slice(0, castAt);
  }
  const parts = rest.split(/(->>?)/);
  const name = unquote(parts[0]);
  const path = [];
  for (let i = 1; i < parts.length; i += 2) path.push({ text: parts[i] === '->>', key: unquote(parts[i + 1]) });
  return { name, path, cast };
}

// select=... into a list of nodes:
//   { kind: 'star' } | { kind: 'col', alias, field } | { kind: 'count', alias }
//   | { kind: 'embed', alias, name, hint, inner, spread, nodes }
export function parseSelect(text) {
  if (text === undefined || text === null || text === '') text = '*';
  const nodes = [];
  for (const raw of split(text)) {
    const item = raw.trim();
    if (!item) continue;
    if (item === '*') {
      nodes.push({ kind: 'star' });
      continue;
    }
    const open = item.indexOf('(');
    if (open > 0 && item.endsWith(')') && !/^count\(\)/.test(item.split(':').pop())) {
      let head = item.slice(0, open);
      const inner = item.slice(open + 1, -1);
      let spread = false;
      if (head.startsWith('...')) {
        spread = true;
        head = head.slice(3);
      }
      let alias = null;
      const colon = head.indexOf(':');
      if (colon > 0) {
        alias = head.slice(0, colon);
        head = head.slice(colon + 1);
      }
      const bits = head.split('!');
      const node = { kind: 'embed', alias, name: bits[0], hint: null, inner: false, spread, nodes: parseSelect(inner) };
      for (const b of bits.slice(1)) {
        if (b === 'inner') node.inner = true;
        else if (b === 'left') node.inner = false;
        else node.hint = b;
      }
      nodes.push(node);
      continue;
    }
    let alias = null;
    let body = item;
    const colon = item.indexOf(':');
    if (colon > 0 && item[colon + 1] !== ':') {
      alias = item.slice(0, colon);
      body = item.slice(colon + 1);
    }
    if (/^count\(\)(::\w+)?$/.test(body)) {
      nodes.push({ kind: 'count', alias });
      continue;
    }
    nodes.push({ kind: 'col', alias, field: parseField(body) });
  }
  return nodes;
}

// A filter value: [not.]op[(any|all)].value
export function parseFilter(raw) {
  let rest = raw;
  let not = false;
  if (rest.startsWith('not.')) {
    not = true;
    rest = rest.slice(4);
  }
  const m = /^([a-z]+)(?:\((any|all)\))?(?:\(([^)]*)\))?\.([\s\S]*)$/.exec(rest);
  if (!m) throw new RestError(400, { code: 'PGRST100', message: `"failed to parse filter (${raw})"` });
  return { not, op: m[1], quant: m[2] ?? null, config: m[3] ?? null, value: m[4] };
}

// or=(a.eq.1,b.gt.2,and(c.is.null,d.eq.x)) into a tree.
export function parseLogic(op, raw) {
  const body = raw.startsWith('(') && raw.endsWith(')') ? raw.slice(1, -1) : raw;
  const items = split(body).map((item) => {
    const t = item.trim();
    const nested = /^(not\.)?(or|and)\(([\s\S]*)\)$/.exec(t);
    if (nested) {
      const tree = parseLogic(nested[2], `(${nested[3]})`);
      return nested[1] ? { kind: 'not', item: tree } : tree;
    }
    const dot = t.indexOf('.');
    if (dot < 0) throw new RestError(400, { code: 'PGRST100', message: `"failed to parse logic tree (${raw})"` });
    return { kind: 'filter', field: parseField(t.slice(0, dot)), filter: parseFilter(t.slice(dot + 1)) };
  });
  return { kind: op, items };
}

function listValues(text) {
  const body = text.replace(/^[({]/, '').replace(/[)}]$/, '');
  if (body === '') return [];
  return split(body).map((v) => unquote(v.trim()));
}

// ---------- Values ----------

const TIME = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?)?$/;

function timeValue(s) {
  if (typeof s !== 'string' || !TIME.test(s)) return null;
  let t = s.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) t += 'T00:00:00Z';
  else if (!/(Z|[+-]\d{2}(?::?\d{2})?)$/.test(t)) t += 'Z';
  else t = t.replace(/([+-]\d{2})$/, '$1:00');
  const v = Date.parse(t);
  return Number.isNaN(v) ? null : v;
}

// Compares a row value with a value from the URL, the way Postgres would for the column's type: -1, 0, 1, or null
// for unknown (a null on either side).
function compare(a, text) {
  if (a === null || a === undefined) return null;
  if (typeof a === 'number') {
    const b = Number(text);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  if (typeof a === 'boolean') {
    const b = text === 'true' || text === 't';
    return a === b ? 0 : a ? 1 : -1;
  }
  if (typeof a === 'string') {
    const ta = timeValue(a);
    const tb = timeValue(text);
    if (ta !== null && tb !== null) return ta < tb ? -1 : ta > tb ? 1 : 0;
    return a < text ? -1 : a > text ? 1 : 0;
  }
  const sa = JSON.stringify(a);
  return sa === text ? 0 : sa < text ? -1 : 1;
}

// Orders two row values: Postgres's order for the type, strings as a natural-language collation.
const collator = new Intl.Collator('en', { sensitivity: 'variant' });
function order(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return (a ? 1 : 0) - (b ? 1 : 0);
  if (typeof a === 'string' && typeof b === 'string') {
    const ta = timeValue(a);
    const tb = timeValue(b);
    if (ta !== null && tb !== null) return ta - tb;
    return collator.compare(a, b);
  }
  return collator.compare(JSON.stringify(a), JSON.stringify(b));
}

function likeRegex(pattern, flags) {
  const src = pattern
    .split('')
    .map((c) => (c === '*' || c === '%' ? '.*' : c === '_' ? '.' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('');
  return new RegExp(`^${src}$`, flags);
}

function fieldValue(row, field) {
  let v = row?.[field.name];
  for (const step of field.path) {
    if (v === null || v === undefined) return null;
    if (typeof v === 'string') {
      try {
        v = JSON.parse(v);
      } catch {
        return null;
      }
    }
    v = Array.isArray(v) && /^-?\d+$/.test(step.key) ? v.at(Number(step.key)) : v?.[step.key];
    if (step.text && v !== null && v !== undefined && typeof v === 'object') v = JSON.stringify(v);
    else if (step.text && v !== null && v !== undefined) v = String(v);
  }
  return v === undefined ? null : v;
}

function testOne(value, op, text) {
  switch (op) {
    case 'eq': {
      if (Array.isArray(value)) return JSON.stringify(value) === JSON.stringify(listValues(text));
      const c = compare(value, text);
      return c === null ? null : c === 0;
    }
    case 'neq': {
      if (Array.isArray(value)) return JSON.stringify(value) !== JSON.stringify(listValues(text));
      const c = compare(value, text);
      return c === null ? null : c !== 0;
    }
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const c = compare(value, text);
      if (c === null) return null;
      return { gt: c > 0, gte: c >= 0, lt: c < 0, lte: c <= 0 }[op];
    }
    case 'like':
    case 'ilike':
      if (value === null || value === undefined) return null;
      return likeRegex(text, op === 'ilike' ? 'is' : 's').test(String(value));
    case 'match':
    case 'imatch':
      if (value === null || value === undefined) return null;
      return new RegExp(text, op === 'imatch' ? 'i' : '').test(String(value));
    case 'is':
      if (text === 'null' || text === 'unknown') return value === null || value === undefined;
      if (text === 'not_null') return value !== null && value !== undefined;
      if (text === 'true') return value === true;
      if (text === 'false') return value === false;
      throw new RestError(400, { code: 'PGRST100', message: `"failed to parse filter (is.${text})"` });
    case 'isdistinct':
      if (value === null || value === undefined) return text !== 'null';
      return compare(value, text) !== 0;
    case 'in': {
      if (value === null || value === undefined) return null;
      return listValues(text).some((t) => compare(value, t) === 0);
    }
    case 'cs':
    case 'cd':
    case 'ov': {
      if (value === null || value === undefined) return null;
      if (Array.isArray(value)) {
        const list = text.startsWith('[') ? JSON.parse(text) : listValues(text);
        const has = (arr, x) => arr.some((y) => String(y) === String(x));
        if (op === 'cs') return list.every((x) => has(value, x));
        if (op === 'cd') return value.every((x) => has(list, x));
        return list.some((x) => has(value, x));
      }
      if (typeof value === 'object') {
        const want = JSON.parse(text);
        const contains = (a, b) =>
          b === null || typeof b !== 'object'
            ? a === b
            : Array.isArray(b)
              ? Array.isArray(a) && b.every((x) => a.some((y) => contains(y, x)))
              : !!a && typeof a === 'object' && Object.entries(b).every(([k, v]) => contains(a[k], v));
        return op === 'cd' ? contains(want, value) : contains(value, want);
      }
      return null;
    }
    case 'fts':
    case 'plfts':
    case 'phfts':
    case 'wfts': {
      if (value === null || value === undefined) return null;
      const words = String(value).toLowerCase();
      return text
        .toLowerCase()
        .split(/[\s&|!:*()'+]+/)
        .filter(Boolean)
        .every((w) => words.includes(w));
    }
    default:
      throw new RestError(400, { code: 'PGRST100', message: `"unknown operator ${op}"` });
  }
}

function test(row, field, filter) {
  const value = fieldValue(row, field);
  let result;
  if (filter.quant) {
    const items = listValues(filter.value);
    const results = items.map((t) => testOne(value, filter.op, t));
    result = filter.quant === 'any' ? results.some((r) => r === true) : results.every((r) => r === true);
  } else {
    result = testOne(value, filter.op, filter.value);
  }
  // Unknown (a comparison with null) is false, negated or not, as in SQL.
  if (result === null) return false;
  return filter.not ? !result : result;
}

function testTree(row, tree) {
  if (tree.kind === 'filter') return test(row, tree.field, tree.filter);
  if (tree.kind === 'not') return !testTree(row, tree.item);
  if (tree.kind === 'or') return tree.items.some((i) => testTree(row, i));
  return tree.items.every((i) => testTree(row, i));
}

// ---------- Query parameters ----------

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'or', 'and', 'not.or', 'not.and', 'columns', 'on_conflict']);

// Splits the URL's parameters by embed path ('' is the top level): filters, logic trees, order, limit and offset.
export function readParams(params, { rpc = false } = {}) {
  const levels = new Map();
  const level = (path) => {
    if (!levels.has(path)) levels.set(path, { filters: [], order: [], limit: null, offset: null });
    return levels.get(path);
  };
  level('');
  const args = {};
  for (const [key, value] of params) {
    if (key === 'select' || key === 'columns' || key === 'on_conflict') continue;
    // Column names have no dots, so a dotted key is `<embed path>.<column or keyword>`.
    let path = '';
    let name = key;
    const dot = key.lastIndexOf('.');
    if (!RESERVED.has(key) && dot > 0 && !key.includes('->')) {
      path = key.slice(0, dot);
      name = key.slice(dot + 1);
      if ((name === 'or' || name === 'and') && path.endsWith('.not')) {
        path = path.slice(0, -4);
        name = `not.${name}`;
      }
    }
    const lv = level(path);
    if (name === 'order') {
      for (const term of split(value)) {
        const bits = term.split('.');
        const field = parseField(bits[0]);
        const desc = bits.includes('desc');
        const nullsFirst = bits.includes('nullsfirst') ? true : bits.includes('nullslast') ? false : desc;
        lv.order.push({ field, desc, nullsFirst });
      }
    } else if (name === 'limit') lv.limit = Number(value);
    else if (name === 'offset') lv.offset = Number(value);
    else if (name === 'or' || name === 'and') lv.filters.push(parseLogic(name, value));
    else if (name === 'not.or' || name === 'not.and') lv.filters.push({ kind: 'not', item: parseLogic(name.slice(4), value) });
    else if (rpc && path === '' && !/^(not\.)?[a-z]+(\((any|all)\))?\./.test(value)) args[name] = value;
    else lv.filters.push({ kind: 'filter', field: parseField(name), filter: parseFilter(value) });
  }
  return { levels, args };
}

function applyFilters(rows, filters) {
  return filters.length ? rows.filter((r) => filters.every((f) => testTree(r, f))) : rows;
}

function applyOrder(rows, terms) {
  if (!terms.length) return rows;
  return [...rows].sort((x, y) => {
    for (const t of terms) {
      const a = fieldValue(x, t.field);
      const b = fieldValue(y, t.field);
      const an = a === null || a === undefined;
      const bn = b === null || b === undefined;
      if (an && bn) continue;
      if (an) return t.nullsFirst ? -1 : 1;
      if (bn) return t.nullsFirst ? 1 : -1;
      const c = order(a, b);
      if (c !== 0) return t.desc ? -c : c;
    }
    return 0;
  });
}

function applyRange(rows, lv) {
  const start = lv.offset ?? 0;
  return lv.limit === null ? rows.slice(start) : rows.slice(start, start + lv.limit);
}

// ---------- Shaping rows ----------

function castValue(v, cast) {
  if (!cast || v === null || v === undefined) return v ?? null;
  if (/^(text|varchar)/.test(cast)) return typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^(int|bigint|smallint|numeric|float|double|real)/.test(cast)) return Number(v);
  if (/^bool/.test(cast)) return v === true || v === 'true';
  if (/^json/.test(cast)) return typeof v === 'string' ? JSON.parse(v) : v;
  return v;
}

// Shapes one row with the select nodes; `path` is the embed path of this level for embedded filters.
function shapeRow(engine, table, row, nodes, ctx, levels, path) {
  const out = {};
  for (const node of nodes) {
    if (node.kind === 'star') {
      for (const [k, v] of Object.entries(row)) if (!k.startsWith('__')) out[k] = v;
    } else if (node.kind === 'col') {
      const key = node.alias ?? node.field.path.at(-1)?.key ?? node.field.name;
      const field = engine.computed(table, node.field.name, row, ctx);
      out[key] = castValue(fieldValue(field ?? row, node.field), node.field.cast);
    } else if (node.kind === 'embed') {
      const res = engine.embed(table, row, node, ctx, levels, path);
      if (res.drop) return null;
      if (node.spread && res.value && !Array.isArray(res.value)) Object.assign(out, res.value);
      else out[node.alias ?? node.name] = res.value;
    }
  }
  return out;
}

// ---------- The engine ----------

export function createRest({ db, rpc, hooks = {}, computed = {} }) {
  const engine = {
    // A computed field (a function of the table's row type that PostgREST serves as a column, such as
    // public.app_status(public.clients)) named in a select: { [name]: value } worked out by the fixture's
    // `computed[table][name](row, ctx)`, or null for a column of the row. Filters and order on one are not modelled.
    computed(table, name, row, ctx) {
      const fn = table ? computed[table]?.[name] : undefined;
      if (!fn || Object.hasOwn(row, name)) return null;
      return { [name]: fn(row, ctx) ?? null };
    },

    // Resolves an embed from `table` to `node.name` through the foreign keys.
    relation(table, node) {
      const custom = hooks.relation?.(table, node);
      if (custom) return custom;
      return db.relation(table, node.name, node.hint);
    },

    embed(table, row, node, ctx, levels, parentPath) {
      const path = parentPath ? `${parentPath}.${node.alias ?? node.name}` : (node.alias ?? node.name);
      const rel = engine.relation(table, node);
      const lv = levels.get(path) ?? { filters: [], order: [], limit: null, offset: null };
      const candidates = db
        .rows(rel.table)
        .filter((r) => canRead(rel.table, r, ctx))
        .filter((r) => rel.from.every((c, i) => row[c] !== null && row[c] !== undefined && r[rel.to[i]] === row[c]));
      let rows = applyFilters(candidates, lv.filters);
      const countOnly = node.nodes.length === 1 && node.nodes[0].kind === 'col' && node.nodes[0].field.name === 'count';
      if (countOnly && !node.nodes[0].field.path.length) {
        const value = [{ [node.nodes[0].alias ?? 'count']: rows.length }];
        return { value: rel.many ? value : value[0], drop: false };
      }
      rows = applyRange(applyOrder(rows, lv.order), lv);
      const shaped = rows.map((r) => shapeRow(engine, rel.table, r, node.nodes, ctx, levels, path)).filter(Boolean);
      if (rel.many) return { value: shaped, drop: node.inner && shaped.length === 0 };
      const one = shaped[0] ?? null;
      return { value: one, drop: node.inner && one === null };
    },

    // Rows of a table the caller may read, filtered, with embeds and !inner applied, before order and range.
    select(table, params, ctx) {
      const levels = params.levels;
      const top = levels.get('');
      const rows = db.rows(table).filter((r) => canRead(table, r, ctx));
      return applyFilters(rows, top.filters);
    },

    shape(table, rows, nodes, ctx, levels) {
      return rows.map((r) => shapeRow(engine, table, r, nodes, ctx, levels, '')).filter(Boolean);
    },
  };

  // Answers one REST request: { method, table | fn, params: URLSearchParams, headers: Headers-like, body, ctx }.
  function handle(req) {
    try {
      return req.fn !== undefined ? handleRpc(req) : handleTable(req);
    } catch (e) {
      if (e instanceof RestError) return { status: e.status, body: e.body };
      throw e;
    }
  }

  function prefer(headers) {
    const raw = (headers.get('prefer') ?? '').toLowerCase();
    const out = {};
    for (const part of raw.split(/\s*,\s*/)) {
      const [k, v] = part.split('=');
      if (k) out[k.trim()] = (v ?? '').trim();
    }
    return out;
  }

  function wantsObject(headers) {
    return /application\/vnd\.pgrst\.object\+json/.test(headers.get('accept') ?? '');
  }

  function stripNulls(headers, value) {
    if (!/nulls=stripped/.test(headers.get('accept') ?? '')) return value;
    const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
    return Array.isArray(value) ? value.map(strip) : value && typeof value === 'object' ? strip(value) : value;
  }

  function answerRows(req, rows, { total = null, status = 200 } = {}) {
    const headers = {};
    const pref = prefer(req.headers);
    const from = req.offset ?? 0;
    const range = rows.length ? `${from}-${from + rows.length - 1}` : '*';
    headers['content-range'] = `${range}/${pref.count ? (total ?? rows.length) : '*'}`;
    if (wantsObject(req.headers)) {
      if (rows.length !== 1) {
        return {
          status: 406,
          headers,
          body: {
            code: 'PGRST116',
            details: `The result contains ${rows.length} rows`,
            hint: null,
            message: 'Cannot coerce the result to a single JSON object',
          },
        };
      }
      return { status, headers, body: stripNulls(req.headers, rows[0]) };
    }
    return { status, headers, body: stripNulls(req.headers, rows) };
  }

  function handleTable(req) {
    const { table, method, ctx } = req;
    if (!db.has(table)) {
      throw new RestError(404, {
        code: 'PGRST205',
        message: `Could not find the table 'public.${table}' in the schema cache`,
      });
    }
    hooks.table?.(req);
    const params = readParams(req.params);
    const nodes = parseSelect(req.params.get('select') ?? '*');
    hooks.select?.(table, nodes, req);
    const top = params.levels.get('');
    req.offset = top.offset ?? 0;

    if (method === 'GET' || method === 'HEAD') {
      const rows = engine.select(table, params, ctx);
      const shapedAll = engine.shape(table, applyOrder(rows, top.order), nodes, ctx, params.levels);
      const countOnly = nodes.length === 1 && nodes[0].kind === 'count';
      if (countOnly) return answerRows(req, [{ [nodes[0].alias ?? 'count']: shapedAll.length }]);
      const page = applyRange(shapedAll, top);
      const answer = answerRows(req, page, { total: shapedAll.length });
      if (method === 'HEAD') answer.body = undefined;
      return answer;
    }

    const pref = prefer(req.headers);
    const represent = pref.return === 'representation';

    if (method === 'POST') {
      let body = req.body;
      if (body === null || body === undefined) body = {};
      const list = Array.isArray(body) ? body : [body];
      const columns = req.params.get('columns')
        ? split(req.params.get('columns')).map((c) => unquote(c.trim()))
        : null;
      const upsert = pref.resolution === 'merge-duplicates' || pref.resolution === 'ignore-duplicates';
      const conflict = req.params.get('on_conflict')
        ? req.params.get('on_conflict').split(',').map((c) => c.trim())
        : db.primaryKey(table);
      const written = [];
      for (const input of list) {
        const values = columns ? Object.fromEntries(columns.map((c) => [c, input[c]])) : { ...input };
        for (const [k, v] of Object.entries(values)) if (v === undefined) delete values[k];
        const row = db.withDefaults(table, values, ctx);
        const existing = conflict.length
          ? db.rows(table).find((r) => conflict.every((c) => r[c] !== undefined && r[c] === row[c]))
          : null;
        if (existing && !upsert) {
          const key = conflict.join(', ');
          throw new RestError(409, {
            code: '23505',
            message: `duplicate key value violates unique constraint "${table}_pkey"`,
            details: `Key (${key})=(${conflict.map((c) => row[c]).join(', ')}) already exists.`,
          });
        }
        if (existing && pref.resolution === 'ignore-duplicates') continue;
        if (existing) {
          const next = { ...existing, ...values };
          if (!canWrite(table, existing, ctx) || !canWrite(table, next, ctx)) rlsRefusal(table);
          hooks.write?.(table, next, req);
          Object.assign(existing, next);
          written.push(existing);
        } else {
          if (!canWrite(table, row, ctx)) rlsRefusal(table);
          hooks.write?.(table, row, req);
          db.insert(table, row);
          written.push(row);
        }
      }
      if (!represent) return { status: 201, headers: countHeader(pref, written.length) };
      const shaped = engine.shape(table, written, nodes, ctx, params.levels);
      return answerRows(req, shaped, { status: 201 });
    }

    if (method === 'PATCH') {
      const rows = engine.select(table, params, ctx).filter((r) => canWrite(table, r, ctx));
      const changes = req.body ?? {};
      for (const row of rows) {
        const next = { ...row, ...changes };
        if (!canWrite(table, next, ctx)) rlsRefusal(table);
        hooks.write?.(table, next, req);
        if ('updated_at' in row && !('updated_at' in changes)) next.updated_at = ctx.now.toISOString();
        Object.assign(row, next);
      }
      if (!represent) return { status: 204, headers: countHeader(pref, rows.length) };
      return answerRows(req, engine.shape(table, rows, nodes, ctx, params.levels));
    }

    if (method === 'DELETE') {
      const rows = engine.select(table, params, ctx).filter((r) => canWrite(table, r, ctx));
      const shaped = represent ? engine.shape(table, rows, nodes, ctx, params.levels) : null;
      db.remove(table, rows);
      if (!represent) return { status: 204, headers: countHeader(pref, rows.length) };
      return answerRows(req, shaped);
    }

    throw new RestError(405, { code: 'PGRST117', message: `Unsupported HTTP method: ${method}` });
  }

  function countHeader(pref, n) {
    return pref.count ? { 'content-range': `*/${n}` } : {};
  }

  function rlsRefusal(table) {
    throw new RestError(403, {
      code: '42501',
      message: `new row violates row-level security policy for table "${table}"`,
    });
  }

  function handleRpc(req) {
    const { fn, method, ctx } = req;
    const params = readParams(req.params, { rpc: true });
    let args;
    if (method === 'GET' || method === 'HEAD') args = params.args;
    else args = req.body && typeof req.body === 'object' ? req.body : {};
    hooks.rpc?.(fn, args, req);
    const handler = rpc[fn];
    if (!handler) {
      const names = Object.keys(args).sort().join(', ');
      throw new RestError(404, {
        code: 'PGRST202',
        message: `Could not find the function public.${fn}${names ? `(${names})` : ' without parameters'} in the schema cache`,
        details: `Searched for the function public.${fn}${names ? ` with parameters ${names}` : ' without parameters'} or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache.`,
        hint: null,
      });
    }
    const result = handler(args, ctx);
    if (result && typeof result.then === 'function') {
      throw new Error(`RPC handler ${fn} must answer at once, not with a promise`);
    }
    const top = params.levels.get('');
    req.offset = top.offset ?? 0;
    const select = req.params.get('select');
    if (Array.isArray(result) && result.every((r) => r && typeof r === 'object' && !Array.isArray(r))) {
      const rows = applyFilters(result, top.filters);
      const nodes = parseSelect(select ?? '*');
      const shaped = rows.map((r) => shapeRow(engine, null, r, nodes, ctx, params.levels, ''));
      const page = applyRange(applyOrder(shaped, top.order), top);
      const answer = answerRows(req, page, { total: rows.length });
      if (method === 'HEAD') answer.body = undefined;
      return answer;
    }
    if (result === undefined) return { status: 204, headers: {} };
    if (wantsObject(req.headers) && Array.isArray(result) && result.length !== 1) {
      return answerRows(req, result);
    }
    const body = wantsObject(req.headers) && Array.isArray(result) ? result[0] : result;
    if (method === 'HEAD') return { status: 200, headers: {}, body: undefined };
    // A function that answers one value of text or uuid (answer_booking's session id, invite_code's code): PostgREST
    // writes it as JSON ("..."), where the server would send a string body as it is.
    if (typeof body === 'string') return { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) };
    return { status: 200, headers: {}, body: stripNulls(req.headers, body) };
  }

  return { handle, engine };
}
