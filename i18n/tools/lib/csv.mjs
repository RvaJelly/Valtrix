// CSV for the checking kits (DESIGN 13.5): UTF-8 with a byte-order mark and CRLF line ends, so spreadsheet programs
// open it with the right letters; fields quoted when they hold a comma, a quote, a line break or edge spaces.

const BOM = '﻿';

function field(v) {
  const s = v === undefined || v === null ? '' : String(v);
  if (/[",\r\n]/.test(s) || /^\s|\s$/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

// rows: arrays of values; the first is the header.
export function writeCsv(rows) {
  return BOM + rows.map((r) => r.map(field).join(',')).join('\r\n') + '\r\n';
}

// Parses CSV text (RFC 4180, with or without a byte-order mark, CRLF or LF) into arrays of strings.
export function parseCsv(text) {
  let s = text.startsWith(BOM) ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let cur = '';
  let quoted = false;
  let i = 0;
  let any = false;
  while (i < s.length) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          cur += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cur += c;
      i++;
      continue;
    }
    if (c === '"' && cur === '') {
      quoted = true;
      any = true;
      i++;
      continue;
    }
    if (c === ',') {
      row.push(cur);
      cur = '';
      any = true;
      i++;
      continue;
    }
    if (c === '\r' || c === '\n') {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
      any = false;
      i += c === '\r' && s[i + 1] === '\n' ? 2 : 1;
      continue;
    }
    cur += c;
    any = true;
    i++;
  }
  if (quoted) throw new Error('a quoted field is not closed');
  if (any || cur !== '' || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

// Parses CSV with a header row into objects keyed by the header's (lower-cased, trimmed) names.
export function readCsvObjects(text) {
  const rows = parseCsv(text);
  if (rows.length === 0) return { header: [], rows: [] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  return {
    header,
    rows: rows.slice(1).map((r, n) => {
      const o = { line: n + 2 };
      header.forEach((h, i) => (o[h] = r[i] ?? ''));
      return o;
    }),
  };
}
