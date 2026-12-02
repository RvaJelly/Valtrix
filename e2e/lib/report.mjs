// out/<run>/report.html: every screen a run recorded, with its screenshot and what failed, for a person to look
// through. Screenshots are linked by their path next to the report.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function writeReport(file, results, { title = 'Screens', extra = [] } = {}) {
  mkdirSync(dirname(file), { recursive: true });
  const rows = results.map((r) => {
    const bad = r.failures.filter((f) => !f.known);
    const known = r.failures.filter((f) => f.known);
    const list = (fs, cls) =>
      fs.length ? `<ul class="${cls}">${fs.map((f) => `<li><b>${esc(f.check)}</b> ${esc(f.element)}: ${esc(f.detail)}</li>`).join('')}</ul>` : '';
    const img = `${r.app}/${r.locale}/${r.width}/${r.name}.png`;
    return `<section class="${bad.length ? 'fail' : 'ok'}"><h2>${esc(r.app)} · ${esc(r.name)} · ${esc(r.locale)} · ${r.width}</h2>
<p><code>${esc(r.path)}</code> → <code>${esc(r.url)}</code> · ${r.ready?.ready ? `ready in ${r.ready.ms} ms` : 'not ready'}</p>
${list(bad, 'bad')}${list(known, 'known')}
${r.notes?.length ? `<details><summary>${r.notes.length} fake notes</summary><pre>${esc(r.notes.join('\n'))}</pre></details>` : ''}
<a href="${esc(img)}"><img loading="lazy" src="${esc(img)}" width="${Math.min(r.width, 390)}"></a></section>`;
  });
  const failed = results.filter((r) => r.failures.some((f) => !f.known)).length;
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font:14px system-ui;margin:16px;background:#111;color:#eee}section{border-top:1px solid #333;padding:8px 0}
.fail h2{color:#f77}.ok h2{color:#7d7}h2{font-size:15px;margin:4px 0}ul.bad{color:#f99}ul.known{color:#aaa}img{border:1px solid #333}
code{color:#9cf}</style>
<h1>${esc(title)}</h1><p>${results.length} screens, ${failed} with failures outside known.json.</p>${extra.join('')}
${rows.join('\n')}\n`,
  );
}
