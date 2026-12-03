// The fake's tables: rows per table from the fixtures, with the migrations' tables, keys, foreign keys and simple
// defaults (fake/migrations.mjs). Each fake gets its own copy, so a screen that writes changes nothing for the next.
import { migrationSchema } from './migrations.mjs';
import { RestError } from './postgrest.mjs';

const singular = (name) => (name.endsWith('ies') ? `${name.slice(0, -3)}y` : name.replace(/s$/, ''));

// A UUID made from a counter, so inserts get the same ids on every run.
export function counterId(prefix, n) {
  const hex = n.toString(16).padStart(12, '0');
  return `${prefix}-0000-4000-8000-${hex}`;
}

export function createDb({ tables = {}, now, schema = migrationSchema(), idPrefix = 'fffffff0' }) {
  const data = new Map();
  for (const name of Object.keys(schema.tables)) data.set(name, []);
  let counter = 0;

  const db = {
    schema,
    now,
    has: (table) => data.has(table),
    tables: () => [...data.keys()],
    rows(table) {
      if (!data.has(table)) data.set(table, []);
      return data.get(table);
    },
    primaryKey(table) {
      const pk = schema.tables[table]?.primaryKey;
      if (pk?.length) return pk;
      return data.get(table)?.some((r) => 'id' in r) || !schema.tables[table] ? ['id'] : [];
    },
    newId() {
      counter += 1;
      return counterId(idPrefix, counter);
    },
    // The row as the database would store it: defaults for what the insert left out.
    withDefaults(table, values, ctx) {
      const row = {};
      const cols = schema.tables[table]?.columns ?? {};
      for (const [name, col] of Object.entries(cols)) {
        if (name in values) continue;
        const d = col.default;
        if (!d) row[name] = null;
        else if (d.kind === 'now') row[name] = now.toISOString();
        else if (d.kind === 'today') row[name] = now.toISOString().slice(0, 10);
        else if (d.kind === 'uuid') row[name] = db.newId();
        else if (d.kind === 'uid') row[name] = ctx.uid ?? null;
        else if (d.kind === 'array') row[name] = [];
        else if (d.kind === 'json') row[name] = structuredClone(d.value);
        else row[name] = d.value;
      }
      Object.assign(row, values);
      if (!schema.tables[table] && !('id' in row)) row.id = db.newId();
      return row;
    },
    insert(table, row) {
      db.rows(table).push(row);
    },
    remove(table, rows) {
      const drop = new Set(rows);
      data.set(
        table,
        db.rows(table).filter((r) => !drop.has(r)),
      );
    },
    // How `table` embeds `name`: { table, from: [columns of this row], to: [columns of the other], many }.
    relation(table, name, hint) {
      const fks = (t) => schema.tables[t]?.foreignKeys ?? [];
      const candidates = [];
      if (data.has(name)) {
        for (const fk of fks(table)) {
          if (fk.table === name) candidates.push({ table: name, from: fk.columns, to: fk.refColumns, many: false, fk });
        }
        for (const fk of fks(name)) {
          if (fk.table === table) candidates.push({ table: name, from: fk.refColumns, to: fk.columns, many: true, fk });
        }
      } else {
        // Embedding through a foreign key column of this table (`trainer:trainer_id(...)`) or its constraint name.
        for (const fk of fks(table)) {
          if (fk.columns.length === 1 && (fk.columns[0] === name || fk.name === name)) {
            candidates.push({ table: fk.table, from: fk.columns, to: fk.refColumns, many: false, fk });
          }
        }
      }
      let found = candidates;
      if (hint) {
        found = candidates.filter(
          (c) => c.fk.name === hint || (c.fk.columns.length === 1 && c.fk.columns[0] === hint) || c.table === hint,
        );
      }
      // Tables the migrations don't have (a fixture's own): the usual naming, <name>_id one way or the other.
      if (!found.length && !hint && data.has(name)) {
        const rowsHere = data.get(table) ?? [];
        const rowsThere = data.get(name) ?? [];
        const one = `${singular(name)}_id`;
        const many = `${singular(table)}_id`;
        if (rowsHere.some((r) => one in r) || schema.tables[table]?.columns?.[one]) {
          found = [{ table: name, from: [one], to: ['id'], many: false }];
        } else if (rowsThere.some((r) => many in r) || schema.tables[name]?.columns?.[many]) {
          found = [{ table: name, from: ['id'], to: [many], many: true }];
        }
      }
      if (found.length === 1) return found[0];
      if (!found.length) {
        throw new RestError(400, {
          code: 'PGRST200',
          message: `Could not find a relationship between '${table}' and '${name}' in the schema cache`,
          details: `Searched for a foreign key relationship between '${table}' and '${name}'${hint ? ` using the hint '${hint}'` : ''} in the schema 'public', but no matches were found.`,
          hint: null,
        });
      }
      throw new RestError(300, {
        code: 'PGRST201',
        message: `Could not embed because more than one relationship was found for '${table}' and '${name}'`,
        details: found.map((c) => ({ relationship: c.fk?.name, cardinality: c.many ? 'one-to-many' : 'many-to-one' })),
        hint: `Try changing '${name}' to one of the following: ${found.map((c) => `'${name}!${c.fk?.name}'`).join(', ')}.`,
      });
    },
  };
  // Fixture rows as the database stores them: every column, with its default where the fixture left it out.
  for (const [name, rows] of Object.entries(tables)) {
    data.set(
      name,
      structuredClone(rows).map((row) => (schema.tables[name] ? db.withDefaults(name, row, { uid: null }) : row)),
    );
  }
  return db;
}
