// The legal pages, from the apps' own source files, so the website and the apps always show the same words:
//
// - The Terms of Service, the Health and Safety Notice and the Community Rules are data in the generated
//   apps/client/src/components/legal/legal-content.ts (LEGAL_DOCS). It is read with TypeScript's own
//   transpiler and rendered here, block by block, the way the apps' LegalDocument shows it.
// - The Privacy Policy's words are data in the same file (PRIVACY), laid out by a React component,
//   apps/client/src/components/privacy-policy.tsx. The site runs the component itself: TypeScript turns its JSX
//   into calls, and every component it uses (Text, Card, DocSection, Points, BusinessDetails...) is swapped for
//   a small one that writes HTML. So every word the apps show reaches the page, including its lists and its
//   "Who is responsible" paragraph, and a component or import the site doesn't know stops the build with a
//   clear message instead of leaving text out.
//
// Business details come from site/config.json (the company), in the shape of the apps' BUSINESS.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import vm from 'node:vm';

import { Raw, esc, html, icon, raw, slug } from './html.mjs';

export const LEGAL_CONTENT = 'apps/client/src/components/legal/legal-content.ts';
export const PRIVACY_POLICY = 'apps/client/src/components/privacy-policy.tsx';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// '2026-10-13' -> '13 October 2026', '2026-10-11b' -> '11 October 2026 (b)': as the apps' versionDate.
export function versionDate(version) {
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})([a-z]?)$/.exec(version);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  if (!m || !month) return version;
  return `${Number(m[3])} ${month} ${m[1]}${m[4] ? ` (${m[4]})` : ''}`;
}

// "{app}" in the documents is the name of the app being read. On the website the documents cover both apps,
// so it reads "Voltrix", which the Terms define as the whole service.
export const fillApp = (text) => String(text).split('{app}').join('Voltrix');

// TypeScript from the site's own install (npm ci --prefix site), else the client app's.
export function loadTypeScript(siteDir, repo) {
  for (const base of [siteDir, join(repo, 'apps/client')]) {
    try {
      return createRequire(join(base, 'package.json'))('typescript');
    } catch {
      // try the next one
    }
  }
  throw new Error("The site build reads the apps' legal text with TypeScript. Run: npm ci --prefix site");
}

function transpile(ts, src, fileName) {
  const out = ts.transpileModule(src, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  if (out.diagnostics?.length) {
    const why = out.diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('; ');
    throw new Error(`${fileName} can't be read: ${why}`);
  }
  return out.outputText;
}

function run(code, fileName, requireFn) {
  const module = { exports: {} };
  const fn = vm.runInThisContext(`(function (exports, require, module) {${code}\n})`, { filename: fileName });
  fn(module.exports, requireFn, module);
  return module.exports;
}

// LEGAL_DOCS, PRIVACY, TERMS_VERSION, BUSINESS... from legal-content.ts (a file with no imports).
export function loadLegalContent(ts, repo) {
  const file = join(repo, LEGAL_CONTENT);
  const code = transpile(ts, readFileSync(file, 'utf8'), 'legal-content.ts');
  const mod = run(code, file, (name) => {
    throw new Error(`legal-content.ts now imports "${name}": teach site/lib/legal.mjs about it.`);
  });
  if (!Array.isArray(mod.LEGAL_DOCS) || typeof mod.TERMS_VERSION !== 'string') {
    throw new Error('legal-content.ts no longer exports LEGAL_DOCS and TERMS_VERSION.');
  }
  for (const id of ['terms', 'health', 'community']) {
    const doc = mod.LEGAL_DOCS.find((d) => d.id === id);
    if (!doc || !doc.title || !Array.isArray(doc.intro) || !Array.isArray(doc.blocks) || !doc.blocks.length) {
      throw new Error(`legal-content.ts has no "${id}" document.`);
    }
    for (const block of doc.blocks) {
      const known = new Set(['title', 'paragraphs', 'points', 'important', 'contact']);
      const extra = Object.keys(block).filter((k) => !known.has(k));
      if (extra.length) {
        throw new Error(
          `"${block.title}" in legal-content.ts has ${extra.join(', ')}, which the site doesn't show yet.`,
        );
      }
    }
  }
  const privacy = mod.PRIVACY;
  if (!privacy || !Array.isArray(privacy.intro) || !Array.isArray(privacy.sections) || !privacy.sections.length) {
    throw new Error('legal-content.ts has no Privacy Policy (PRIVACY).');
  }
  for (const section of privacy.sections) {
    const known = new Set(['title', 'intro', 'points', 'after', 'contact']);
    const extra = Object.keys(section).filter((k) => !known.has(k));
    if (extra.length) {
      throw new Error(
        `"${section.title}" in the Privacy Policy has ${extra.join(', ')}, which the site doesn't show yet.`,
      );
    }
  }
  return mod;
}

// ---------- The pieces a legal page is made of (the site's versions of the apps' components) ----------

const PART = /^Part ([A-Z])\.\s+(.+)$/;
const NUMBERED = /^(\d+)\.\s+(.+)$/;
const SUMMARY = /^(In short|The short version)$/;

export function sectionId(title) {
  const n = NUMBERED.exec(title);
  return n ? `section-${n[1]}` : slug(title);
}

function heading(level, title, id, extraClass = '') {
  const n = NUMBERED.exec(title);
  const tag = `h${level}`;
  const inner = n ? html`<span class="num">${n[1]}</span><span>${n[2]}</span>` : html`<span>${title}</span>`;
  return raw(`<${tag} class="section-title${extraClass}"${id ? ` id="${esc(id)}"` : ''}>${inner}</${tag}>`);
}

// The parts shared by every legal page: Business details, the contact line, the version line, sections and
// lists. `business` has the shape of the apps' BUSINESS.
export function makeParts({ business, version }) {
  const ContactLine = () => {
    const ways = [];
    if (business.email) {
      ways.push(
        html`<a class="contact-way" href="mailto:${business.email}">${icon('mail')}<span>${business.email}</span></a>`,
      );
    }
    if (business.email && business.phone) {
      ways.push(
        html`<a class="contact-way" href="tel:${business.phone.replace(/[^+0-9]/g, '')}"
          >${icon('phone')}<span>${business.phone}</span></a
        >`,
      );
    }
    if (!ways.length) {
      return html`<p class="contact-line contact-soon">
        ${icon('mail')}<span>Our email address will be shown here soon.</span>
      </p>`;
    }
    return html`<p class="contact-line">${ways}</p>`;
  };

  const BusinessDetails = () => {
    const rows = [
      ['Name', business.name],
      ['Registration number', business.registration],
      ['Address', business.address],
      ['Email', business.email],
      ['Phone', business.phone],
      ['Information Officer', business.informationOfficer],
    ].filter((r) => r[1]);
    return html`<section class="card business" aria-labelledby="business-details">
      <h2 class="eyebrow" id="business-details">Business details</h2>
      <dl class="details">
        ${rows.map(
          ([label, value]) =>
            html`<div>
              <dt>${label}</dt>
              <dd>
                ${label === 'Email'
                  ? html`<a href="mailto:${value}">${value}</a>`
                  : label === 'Phone'
                    ? html`<a href="tel:${value.replace(/[^+0-9]/g, '')}">${value}</a>`
                    : value}
              </dd>
            </div>`,
        )}
      </dl>
      ${business.email
        ? business.address
          ? ''
          : html`<p class="muted small card-note">Our registered address will be shown here before public launch.</p>`
        : html`<p class="muted small card-note">Our email address will be shown here soon.</p>`}
    </section>`;
  };

  const VersionLine = () => html`<p class="version">Version ${versionDate(version)}</p>`;

  const Points = ({ items }) =>
    html`<ul class="points">
      ${items.map((p) => html`<li>${fillApp(p)}</li>`)}
    </ul>`;

  return { ContactLine, BusinessDetails, VersionLine, Points };
}

// A block of a document (its paragraphs, list and contact line), as the apps' BlockBody.
function blockBody(block, parts) {
  return html`${(block.paragraphs ?? []).map((p) => html`<p>${fillApp(p)}</p>`)}
  ${block.points?.length ? parts.Points({ items: block.points }) : ''} ${block.contact ? parts.ContactLine() : ''}`;
}

// One block on its own (the delete-account page shows sections 28 and 29 of the Terms this way).
export function renderBlock(block, parts, level = 3) {
  const title = fillApp(block.title);
  if (block.important) {
    return html`<section class="important" aria-labelledby="${sectionId(title)}">
      <p class="important-head">${icon('alert')}<span>Important</span></p>
      ${heading(level, title, sectionId(title))} ${blockBody(block, parts)}
    </section>`;
  }
  return html`<section class="doc-section">
    ${heading(level, title, sectionId(title))} ${blockBody(block, parts)}
  </section>`;
}

// A whole document from LEGAL_DOCS, laid out as the apps' LegalDocument: the intro and version in a card,
// Business details (Terms), the short version with each part one tap away, Important boxes, numbered sections.
export function renderLegalDoc(doc, parts) {
  const partsList = [];
  for (const b of doc.blocks) {
    const part = PART.exec(b.title);
    if (part) partsList.push({ letter: part[1], name: part[2] });
    const n = NUMBERED.exec(b.title);
    const now = partsList[partsList.length - 1];
    if (now && n) {
      now.first ??= Number(n[1]);
      now.last = Number(n[1]);
    }
  }
  const hasParts = partsList.length > 1;
  const out = [];
  let inPart = false;
  for (const block of doc.blocks) {
    const title = fillApp(block.title);
    const part = PART.exec(block.title);
    // A part's heading block is its own box; the part's sections follow it, as in the apps.
    if (part) {
      inPart = true;
      out.push(
        html`<div class="part" id="part-${part[1].toLowerCase()}">
          <p class="eyebrow">Part ${part[1]}</p>
          <h2 class="part-title">${part[2]}</h2>
          ${blockBody(block, parts)}
        </div>`,
      );
      continue;
    }
    const level = inPart ? 3 : 2;
    if (SUMMARY.test(block.title) && !block.important) {
      out.push(
        html`<section class="card summary">${heading(2, title, slug(title))} ${blockBody(block, parts)}</section>`,
      );
      if (hasParts) {
        out.push(
          html`<nav class="part-links" aria-label="Parts of the ${doc.title}">
            ${partsList.map(
              (p) =>
                html`<a href="#part-${p.letter.toLowerCase()}"
                  ><span class="part-letter" aria-hidden="true">${p.letter}</span
                  ><span class="part-name"
                    ><strong>${p.name}</strong
                    ><small
                      >Part ${p.letter}${p.first != null ? ` · sections ${p.first} to ${p.last}` : ''}</small
                    ></span
                  >${icon('chevron', 'icon chevron')}</a
                >`,
            )}
          </nav>`,
        );
      }
      continue;
    }
    out.push(renderBlock(block, parts, level));
  }
  return html`<div class="card intro">${doc.intro.map((p) => html`<p>${fillApp(p)}</p>`)} ${parts.VersionLine()}</div>
    ${doc.id === 'terms' ? parts.BusinessDetails() : ''} ${out}`;
}

// ---------- The Privacy Policy: run the app's component with HTML-writing stand-ins ----------

const FRAGMENT = Symbol('Fragment');
const vnode = (type, props) => ({ $$vnode: true, type, props: props ?? {} });

function strict(name, members) {
  return new Proxy(members, {
    get(target, key) {
      if (typeof key === 'symbol' || key === '__esModule' || key === 'then' || key === 'default') return target[key];
      if (key in target) return target[key];
      throw new Error(
        `privacy-policy.tsx uses ${String(key)} from "${name}", which the site doesn't show yet: add it to site/lib/legal.mjs.`,
      );
    },
  });
}

// Styling values the component reads (Spacing.two, Colors.background...): unused on the website.
const anything = new Proxy({}, { get: () => 0 });

export function renderPrivacyPolicy(ts, repo, { business, legal, parts, docPath }) {
  const file = join(repo, PRIVACY_POLICY);
  const code = transpile(ts, readFileSync(file, 'utf8'), 'privacy-policy.tsx');

  let textDepth = 0;
  const render = (node) => {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (node instanceof Raw) return node.s;
    if (typeof node === 'string' || typeof node === 'number') return esc(node);
    if (Array.isArray(node)) return node.map(render).join('');
    if (node.$$vnode) {
      if (node.type === FRAGMENT) return render(node.props.children);
      if (typeof node.type === 'function') return render(node.type(node.props));
    }
    throw new Error(`privacy-policy.tsx shows something the site can't write: ${String(node?.type ?? node)}`);
  };

  // The documents the policy links to, found by calling the row's own onPress.
  let opened = null;
  const onOpenDoc = (doc) => {
    opened = doc;
  };

  const Text = ({ children, variant }) => {
    textDepth += 1;
    try {
      const inner = render(children);
      if (textDepth > 1) return raw(`<span>${inner}</span>`);
      const cls = variant === 'footnote' ? ' class="small"' : '';
      return raw(`<p${cls}>${inner}</p>`);
    } finally {
      textDepth -= 1;
    }
  };
  const Box =
    (cls) =>
    ({ children }) =>
      raw(`<div class="${cls}">${render(children)}</div>`);
  const DocSection = ({ title, children }) =>
    raw(`<section class="doc-section">${heading(2, title, slug(title)).s}${render(children)}</section>`);
  const ListRow = ({ title, onPress }) => {
    opened = null;
    onPress?.();
    const path = opened ? docPath(opened) : null;
    if (!path) throw new Error(`privacy-policy.tsx has a row "${title}" that doesn't open one of our documents.`);
    return html`<a class="doc-link" href="${path}"
      >${icon('doc')}<span>${title}</span>${icon('chevron', 'icon chevron')}</a
    >`;
  };

  const modules = {
    'react/jsx-runtime': { jsx: vnode, jsxs: vnode, Fragment: FRAGMENT },
    'expo-router': strict('expo-router', { router: strict('router', { push() {} }) }),
    'react-native': strict('react-native', { ScrollView: Box('privacy-body'), View: Box('stack') }),
    '@/components/legal/legal-content': strict('legal-content', { ...legal, BUSINESS: business }),
    '@/components/legal/legal-document': strict('legal-document', {
      BusinessDetails: parts.BusinessDetails,
      ContactLine: parts.ContactLine,
      DocSection,
      Points: parts.Points,
      VersionLine: parts.VersionLine,
    }),
    '@/components/ui': strict('ui', {
      Card: Box('card intro'),
      Group: Box('doc-links'),
      IconTile: () => '',
      ListRow,
      Text,
    }),
    '@/constants/theme': strict('theme', { Colors: anything, Layout: anything, Spacing: anything, themed: () => ({}) }),
  };
  const mod = run(code, file, (name) => {
    if (!modules[name]) throw new Error(`privacy-policy.tsx now imports "${name}": teach site/lib/legal.mjs about it.`);
    return modules[name];
  });
  if (typeof mod.PrivacyPolicy !== 'function') throw new Error('privacy-policy.tsx no longer exports PrivacyPolicy.');
  return raw(render(vnode(mod.PrivacyPolicy, { onOpenDoc })));
}
