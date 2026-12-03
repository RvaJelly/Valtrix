'use strict';
// The one AST walk behind the six voltrix rules (i18n/eslint/index.cjs) and the counting scanner
// (i18n/tools/literals.mjs), so the two cannot disagree (docs/worldwide/DESIGN.md section 10).
//
// It walks TypeScript's own syntax tree. Both callers parse with parse() below, with the apps' TypeScript
// (apps/coach/node_modules/typescript), which they pass in; this file loads no package.
//
//   const { parse, walk, count } = require('./walk.cjs');
//   const result = walk(ts, parse(ts, fileName, text));
//
//   result.findings  [{ rule, start, end, message, why? }] in source order (offsets into the text)
//   result.ignores   the `i18n-ignore: <reason>` comments, with the line each one covers
//   result.disables  the eslint-disable comments that silence a voltrix rule
//   result.keys      the catalogue keys the code names (t('...'), <T k="...">, key-shaped constants)
//   result.ltrOnly   the reason of a first-line `// voltrix: ltr-only, <reason>` comment, or null
//
// What each rule refuses is written next to its code in visit() below.

const RULES = [
  'no-literal-text',
  'no-plural-ternary',
  'no-concat-text',
  'no-top-level-t',
  'no-physical-sides',
  'no-static-fonts',
];

const DESCRIPTIONS = {
  'no-literal-text': 'User-visible English written in code: texts belong in the i18n/en catalogues (DESIGN 10.2).',
  'no-plural-ternary': 'A text chosen by comparing a number: plurals belong in the message (DESIGN 1.8).',
  'no-concat-text': 'A sentence built from pieces: use one message with arguments and tags (DESIGN 1.3, 1.10).',
  'no-top-level-t': 't() at module top level keeps the language of the first run (DESIGN 1.6).',
  'no-physical-sides': 'Left and right styles and I18nManager do not follow the language (DESIGN 5).',
  'no-static-fonts': 'Fonts.* or Type.* inside StyleSheet.create keeps the first script (DESIGN 6.2).',
};

const MESSAGES = {
  literal: 'Move this text into a catalogue and show it with t() or <T> (DESIGN 10.2).',
  plural: 'This chooses words by comparing a number: use a plural (or select) in the message (DESIGN 1.8).',
  plus: 'A translated text joined with +: make it one message with arguments (DESIGN 1.3).',
  template: 'A translated text inside a template literal: make it one message with arguments (DESIGN 1.3).',
  children: 'Text built from pieces inside one element: make it one message with arguments and tags, shown with <T> (DESIGN 1.10).',
  join: 'Translated texts joined with .join(): use a list format or one message (DESIGN 4.4).',
  nested: 'A translated text passed as an argument of t(): pass a code and select on it in the message (DESIGN 1.9).',
  topLevel: 'Call t() while drawing, not at module top level: keep the key in the constant (DESIGN 1.6).',
  i18nManager: 'Use isRTL() and dirSign() from @/i18n instead of I18nManager (DESIGN 5.2).',
  fonts: 'StyleSheet.create keeps the fonts of the first script: build this sheet with themed() (DESIGN 6.2).',
};

// ---------------------------------------------------------------------------------------------------------------
// Shapes of literal values

const LETTER = /\p{L}/u;
const BRANDS = new Set(['Voltrix', 'Voltrix Coach']);
const NAMESPACES = 'shared|coach|client|format|language|errors|server|content|legal|native|site|store';
// A catalogue key: <namespace>.<area>.<path>, segments of [a-z][a-zA-Z0-9]* (DESIGN 1.4).
const KEY_SHAPE = new RegExp(`^(?:${NAMESPACES})(?:\\.[a-z][a-zA-Z0-9]*){2,}$`);
const COLOR_SHAPE = /^(?:#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\([^()]*\))$/;
// A CSS value: lengths, colours, functions such as linear-gradient(), and the keywords that go with them. Only a value
// with a length, a colour or a function counts: keywords and bare numbers ("left", "2 left") may be words; their place
// decides.
const CSS_TOKEN = String.raw`(?:-?[\d.]+(?:px|em|rem|%|deg|ms|s|vh|vw)?|#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?|linear-gradient|radial-gradient|url|calc|var|cubic-bezier)\((?:[^()]|\([^()]*\))*\)|inset|solid|dashed|dotted|to|top|bottom|left|right|center|transparent|ease|ease-in|ease-out|ease-in-out|linear|none|auto|currentColor)`;
const CSS_SHAPE = new RegExp(`^\\s*${CSS_TOKEN}(?:\\s*,?\\s*${CSS_TOKEN})*\\s*$`);
// Route and file paths ("/clients/[id]", "./x"), and URLs ("https://...", "mailto:...").
const PATH_SHAPE = /^\.{0,2}\/\S*$/;
const URL_SHAPE = /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:\/\/\S*|(?:mailto|tel|sms|smsto|data|blob|intent|geo|about):\S*)$/;
// Icon names of the icon set ("body-outline", "chevron-forward-sharp").
const ICON_SHAPE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-(?:outline|sharp)$/;
// A PostgREST column list ("id, starts_on, clients(first_name)", "*, programs!inner(name)"): identifiers, nested
// lists, aliases and foreign-key hints, with an underscore, a parenthesis or a star English does not have.
function columnList(s) {
  if (!/[_(*]/.test(s) || !/[,(]/.test(s)) return false;
  const parts = s.split(/[(),]/).map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 && parts.every((x) => /^(?:\*|[a-z_][a-z0-9_]*(?:[!:.][a-z_][a-z0-9_]*)*(?:->>?'?[a-z0-9_]+'?)*)$/.test(x));
}
// Placeholder joining the parts of a template literal when its shape is tested ("calendar-asked-x").
const HOLE = '\x00';

const NAMED_ENTITIES = {
  nbsp: 0xa0, amp: 0x26, lt: 0x3c, gt: 0x3e, quot: 0x22, apos: 0x27, middot: 0xb7, hellip: 0x2026, mdash: 0x2014,
  ndash: 0x2013, lsquo: 0x2018, rsquo: 0x2019, ldquo: 0x201c, rdquo: 0x201d, times: 0xd7, bull: 0x2022, copy: 0xa9,
  reg: 0xae, trade: 0x2122, rarr: 0x2192, larr: 0x2190, deg: 0xb0, minus: 0x2212, thinsp: 0x2009, ensp: 0x2002,
  emsp: 0x2003, laquo: 0xab, raquo: 0xbb, zwnj: 0x200c, zwj: 0x200d, lrm: 0x200e, rlm: 0x200f,
};

// JSX text keeps HTML entities as written: `&nbsp;` is a space, not the letters n, b, s and p.
function decodeEntities(s) {
  return s.replace(/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z][a-zA-Z0-9]*));/g, (all, dec, hex, name) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return String.fromCodePoint(Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : 0xfffd);
  });
}

function hasLetters(s) {
  return LETTER.test(s);
}

// Code-shaped: printable ASCII with no space that is not a single capitalised or all-capital word ("Settings", "OK",
// "Done." are words). Lower-case words ("primary", "kg") are code-shaped: where they stand decides (classify()).
function codeShaped(s) {
  if (!/^[\x21-\x7e]+$/.test(s)) return false;
  if (/^[A-Z][a-z]*[.!?:,;]?$/.test(s) || /^[A-Z]+[.!?:,;]?$/.test(s)) return false;
  return true;
}

// Code-shaped with a mark English words do not have: one of _ . : / @ # = , { } [ ] | < > or a digit, or a capital
// inside ("emailAddress", "ChakraPetch-Bold"). Hyphenated lower-case words ("no-show", "check-in") are not marked.
function strongCode(s) {
  if (!codeShaped(s)) return false;
  return /[_.:/@#=,{}[\]|<>0-9]/.test(s) || /[a-z][A-Z]/.test(s) || /^[A-Z][A-Za-z]*-[A-Za-z-]*$/.test(s);
}

// ---------------------------------------------------------------------------------------------------------------
// Names of props, variables and functions

// A name read as words: accessibilityLabel -> accessibility label, STEP_LABEL -> step label, X-Client-Info -> x client
// info.
function nameWords(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

// Words that name a shown or spoken text. A code-shaped value under such a name is still text ("kg" as a label):
// props and keys are matched by their last word (accessibilityLabel, headerTitle, CHANNEL_NAMES), functions by any
// word (labelFor, formatWeight).
const TEXT_WORDS = new Set([
  'title', 'label', 'text', 'message', 'placeholder', 'hint', 'caption', 'subtitle', 'description', 'summary',
  'heading', 'headline', 'callout', 'intro', 'lead', 'body', 'note', 'prompt', 'spoken', 'short', 'long', 'word',
  'tooltip', 'alt', 'empty', 'question', 'answer', 'detail', 'line', 'sentence', 'help', 'tip', 'singular', 'plural',
  'suffix', 'prefix', 'name', 'who', 'first', 'noun', 'verb', 'greeting', 'subject', 'reason', 'phrase', 'copy',
]);
const TEXT_FUNCTION_WORDS = new Set([...TEXT_WORDS, 'format', 'describe', 'say', 'words', 'display', 'pretty', 'human', 'ago', 'relative', 'compact']);
// Names that end in a text word but hold codes.
const CODE_NAMES = new Set(['enterKeyHint', 'accessibilityValue', 'textContentType', 'textBreakStrategy',
  'textAlign', 'textAlignVertical', 'textTransform', 'textDecorationLine', 'nameKey', 'titleKey', 'labelKey']);

function singular(w) {
  return w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w;
}

// Is this prop, key or variable name one that holds a text? `jsx`: a JSX attribute, where `name` is an id.
function isTextName(name, { jsx = false } = {}) {
  if (!name || CODE_NAMES.has(name) || /Key$/.test(name)) return false;
  if (jsx && name === 'name') return false;
  const words = nameWords(name);
  if (!words.length) return false;
  const last = words[words.length - 1];
  return TEXT_WORDS.has(last) || TEXT_WORDS.has(singular(last));
}

function isTextFunctionName(name) {
  if (!name) return false;
  return nameWords(name).some((w) => TEXT_FUNCTION_WORDS.has(w) || TEXT_FUNCTION_WORDS.has(singular(w)));
}

// Unambiguous React Native style keys (StyleSheetTypes.d.ts) and a few web ones: their values are style values
// wherever they stand. Keys that are also ordinary words (left, top, position, color, display, size, type, filter,
// transform, width, start, end ...) are not listed: inside a style everything is a style value anyway.
const STYLE_KEYS = new Set([
  'alignContent', 'alignItems', 'alignSelf', 'backfaceVisibility', 'backgroundColor', 'borderBlockColor',
  'borderBlockEndColor', 'borderBlockStartColor', 'borderBottomColor', 'borderColor', 'borderCurve', 'borderEndColor',
  'borderLeftColor', 'borderRightColor', 'borderStartColor', 'borderStyle', 'borderTopColor', 'boxShadow', 'boxSizing',
  'cursor', 'flexDirection', 'flexWrap', 'fontFamily', 'fontStyle', 'fontVariant', 'fontWeight', 'isolation',
  'justifyContent', 'mixBlendMode', 'objectFit', 'outlineColor', 'outlineStyle', 'overflow', 'overlayColor',
  'pointerEvents', 'resizeMode', 'shadowColor', 'textAlign', 'textAlignVertical', 'textDecorationColor',
  'textDecorationLine', 'textDecorationStyle', 'textShadowColor', 'textTransform', 'tintColor', 'transformOrigin',
  'userSelect', 'verticalAlign', 'writingDirection', 'includeFontPadding', 'experimental_backgroundImage',
  'transitionProperty', 'transitionTimingFunction', 'transitionDuration', 'animationTimingFunction', 'touchAction',
  'whiteSpace', 'wordBreak', 'textOverflow', 'outline', 'appearance', 'scrollbarWidth', 'willChange', 'contain',
  'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'visibility', 'objectPosition',
  'placeholderTextColor', 'selectionColor', 'underlineColorAndroid', 'cursorColor', 'barStyle', 'statusBarStyle',
]);
function isStyleName(name) {
  return name === 'style' || /Style$/.test(name) || STYLE_KEYS.has(name);
}

function isIconName(name) {
  return name === 'icon' || name === 'iconName' || name === 'glyph' || /Icon$/.test(name) || /^icon[A-Z]/.test(name);
}
function isIconTag(tag) {
  return /(?:^|\.)(?:Ionicons|[A-Za-z]*Icons?)$/.test(tag) || /(?:^|\.)Icon[A-Z][A-Za-z]*$/.test(tag);
}

// Ids, links and routes: never shown (testID, nativeID, href, React keys, route pathnames).
const ID_NAMES = new Set(['testID', 'nativeID', 'href', 'key', 'id', 'pathname', 'testId', 'dataSet', 'nativeId']);
function isIdName(name) {
  return ID_NAMES.has(name) || /^testID|TestID$|TestId$/.test(name);
}

// Two- and three-letter capitals under a name whose last word is one of these are ISO codes (ZA, ZAR), not words:
// `currency`, `savedCountry`, `regionCode`.
const ISO_WORDS = /^(?:code|country|currency|region|locale|lang|language|iso|iso2|iso3)$/;
// HTTP methods under a name whose last word is `method`.
const HTTP_METHODS = /^(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/;
// Codes by their name: an ISO code or an HTTP method under a name that says so.
function codeByName(raw, name) {
  if (!name) return false;
  const last = nameWords(name).pop() || '';
  return (/^[A-Z]{2,3}$/.test(raw) && ISO_WORDS.test(last)) || (last === 'method' && HTTP_METHODS.test(raw));
}

// PostgREST builder methods whose arguments are column names, filters and codes (the inventories' "column lists").
const DB_METHODS = new Set([
  'select', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'likeAllOf', 'likeAnyOf', 'ilikeAllOf',
  'ilikeAnyOf', 'is', 'in', 'contains', 'containedBy', 'rangeGt', 'rangeGte', 'rangeLt', 'rangeLte', 'rangeAdjacent',
  'overlaps', 'textSearch', 'match', 'not', 'or', 'filter', 'order', 'csv', 'explain',
]);
// Database, realtime, storage and function names (DESIGN 10.2: .rpc(), .from(), .channel(), .storage.from(),
// .functions.invoke()).
const NAME_METHODS = new Set(['rpc', 'from', 'channel', 'invoke', 'removeChannel', 'schema']);
// Storage keys (the inventories' "storage keys"): the methods of AsyncStorage, localStorage, sessionStorage and
// SecureStore, whatever the object is called.
const STORAGE_METHODS = new Set(['getItem', 'setItem', 'removeItem', 'mergeItem', 'multiGet', 'multiSet',
  'multiRemove', 'getItemAsync', 'setItemAsync', 'deleteItemAsync']);
const ROUTE_METHODS = new Set(['push', 'replace', 'navigate', 'dismissTo', 'prefetch', 'setParams']);
const ROUTER_OBJECTS = /^(?:router|navigation|navigator)$/;
// Calls whose arguments are shown: toasts, alerts and confirms, error setters, Error constructors, plural helpers.
const TEXT_SINKS = new Set(['toast', 'alert', 'prompt', 'confirm', 'notice', 'announceForAccessibility',
  'announceForAccessibilityWithOptions', 'showToast', 'showError', 'plural', 'pluralize', 'setOptions']);
const TEXT_SETTER = /^set(?:[A-Z]\w*?)?(?:Error|Message|Text|Title|Label|Hint|Problem|Notice|Note|Caption|Subtitle|Placeholder|Prompt|Words|Line|Summary)$/;

// ---------------------------------------------------------------------------------------------------------------

function parse(ts, fileName, text) {
  const kind = /\.tsx$/i.test(fileName)
    ? ts.ScriptKind.TSX
    : /\.jsx$/i.test(fileName)
      ? ts.ScriptKind.JSX
      : /\.[cm]?js$/i.test(fileName)
        ? ts.ScriptKind.JS
        : ts.ScriptKind.TS;
  return ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, /* setParentNodes */ true, kind);
}

function walk(ts, sf, { explain = false } = {}) {
  const K = ts.SyntaxKind;
  const COMPARISON = new Set([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken,
    K.ExclamationEqualsToken, K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken]);
  const ASSIGNMENT = new Set([K.EqualsToken, K.QuestionQuestionEqualsToken, K.BarBarEqualsToken,
    K.AmpersandAmpersandEqualsToken]);
  const text = sf.text;
  const findings = [];
  const keys = [];

  const report = (rule, node, message, why, start, end) => {
    const f = { rule, start: start ?? node.getStart(sf), end: end ?? node.getEnd(), message };
    if (explain && why) f.why = why;
    findings.push(f);
  };

  // ----- comments ------------------------------------------------------------------------------------------------
  // Found by scanning the text outside every string, template part, regular expression and JSX text (whose ranges the
  // tree gives), so `//` inside a string or a JSX text is never taken for a comment.
  const opaque = [];
  (function collect(node) {
    switch (node.kind) {
      case K.StringLiteral:
      case K.NoSubstitutionTemplateLiteral:
      case K.TemplateHead:
      case K.TemplateMiddle:
      case K.TemplateTail:
      case K.RegularExpressionLiteral:
        opaque.push([node.getStart(sf), node.getEnd()]);
        return;
      case K.JsxText:
        opaque.push([node.pos, node.end]);
        return;
    }
    ts.forEachChild(node, collect);
  })(sf);
  opaque.sort((a, b) => a[0] - b[0]);
  const isLineBreak = (c) => c === 10 || c === 13 || c === 0x2028 || c === 0x2029;
  const comments = [];
  for (let i = 0, oi = 0; i < text.length; ) {
    while (oi < opaque.length && opaque[oi][1] <= i) oi++;
    if (oi < opaque.length && opaque[oi][0] <= i) {
      i = opaque[oi][1];
      continue;
    }
    if (text.charCodeAt(i) === 47 /* / */) {
      const n = text.charCodeAt(i + 1);
      if (n === 47) {
        let e = i + 2;
        while (e < text.length && !isLineBreak(text.charCodeAt(e))) e++;
        comments.push({ start: i, end: e, body: text.slice(i + 2, e) });
        i = e;
        continue;
      }
      if (n === 42) {
        let e = text.indexOf('*/', i + 2);
        e = e < 0 ? text.length : e + 2;
        comments.push({ start: i, end: e, body: text.slice(i + 2, Math.max(i + 2, e - 2)) });
        i = e;
        continue;
      }
    }
    i++;
  }
  const lineStarts = sf.getLineStarts();
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line;
  const lineRange = (line) => [lineStarts[line], line + 1 < lineStarts.length ? lineStarts[line + 1] : text.length];

  // `i18n-ignore: <reason>` (a reason is required): the literals that start on the comment's line are not text. A
  // comment alone on its line ({/* ... */} inside JSX included) covers the next line instead.
  const ignoredLines = new Set();
  const ignores = [];
  const disables = [];
  for (const c of comments) {
    const body = c.body.replace(/^\s*\*?\s*/, '').trim();
    const ig = /^i18n-ignore:\s*(\S[\s\S]*?)\s*$/.exec(body);
    if (ig) {
      const line = lineOf(c.start);
      const [ls, le] = lineRange(line);
      const rest = text.slice(ls, c.start) + text.slice(c.end, le);
      const alone = rest.replace(/[{}\s]/g, '') === '';
      const target = alone ? line + 1 : line;
      ignoredLines.add(target);
      ignores.push({ start: c.start, end: c.end, line: target, reason: ig[1] });
    }
    // eslint-disable, -line and -next-line comments that name a voltrix rule or no rule at all (which silences every
    // rule), and /* eslint voltrix/...: off */ configuration comments.
    const dis = /^eslint-disable(?:-next-line|-line)?(?:\s+([\s\S]*?))?(?:\s+--[\s\S]*)?$/.exec(body);
    if (dis) {
      const names = (dis[1] || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (names.length === 0 || names.some((n) => n.startsWith('voltrix/'))) disables.push({ start: c.start, end: c.end, rules: names });
    } else if (/^eslint\s[\s\S]*voltrix\//.test(body)) {
      disables.push({ start: c.start, end: c.end, rules: ['(configuration)'] });
    }
  }

  // `// voltrix: ltr-only, <reason>` as the first line: the file draws only inside <LtrOnly> (DESIGN 5.6).
  let ltrOnly = null;
  {
    const from = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    const first = /^\/\/[ \t]*voltrix:[ \t]*ltr-only,[ \t]*(\S[^\r\n]*?)[ \t]*(?:\r?\n|$)/.exec(text.slice(from));
    if (first) ltrOnly = first[1];
  }

  // ----- helpers on the tree -------------------------------------------------------------------------------------

  const isFunctionLike = (n) =>
    n.kind === K.FunctionDeclaration ||
    n.kind === K.FunctionExpression ||
    n.kind === K.ArrowFunction ||
    n.kind === K.MethodDeclaration ||
    n.kind === K.GetAccessor ||
    n.kind === K.SetAccessor ||
    n.kind === K.Constructor;

  const enclosingFunction = (n) => {
    for (let p = n.parent; p; p = p.parent) if (isFunctionLike(p)) return p;
    return null;
  };

  const unwrap = (e) => {
    while (
      e &&
      (e.kind === K.ParenthesizedExpression ||
        e.kind === K.NonNullExpression ||
        e.kind === K.AsExpression ||
        e.kind === K.SatisfiesExpression ||
        e.kind === K.TypeAssertionExpression)
    )
      e = e.expression;
    return e;
  };

  const nameText = (name) => {
    if (!name) return null;
    switch (name.kind) {
      case K.Identifier:
      case K.PrivateIdentifier:
      case K.StringLiteral:
      case K.NumericLiteral:
      case K.NoSubstitutionTemplateLiteral:
        return name.text;
      case K.ComputedPropertyName: {
        const e = name.expression;
        return e.kind === K.StringLiteral || e.kind === K.NoSubstitutionTemplateLiteral ? e.text : null;
      }
      case K.JsxNamespacedName:
        return `${name.namespace.text}:${name.name.text}`;
      default:
        return null;
    }
  };

  const tagOf = (attr) => {
    const opening = attr.parent && attr.parent.parent; // JsxAttributes, then the opening or self-closing element
    return opening && opening.tagName ? opening.tagName.getText(sf) : '';
  };

  // The callee's last name and the name of what it is called on: `rpc` on `supabase` in supabase.rpc().
  const calleeInfo = (call) => {
    let e = call.expression;
    while (e && (e.kind === K.ParenthesizedExpression || e.kind === K.NonNullExpression)) e = e.expression;
    if (!e) return { name: null, object: null };
    if (e.kind === K.ImportKeyword) return { name: 'import', object: null };
    if (e.kind === K.Identifier) return { name: e.text, object: null };
    if (e.kind === K.PropertyAccessExpression) {
      let o = e.expression;
      while (o && (o.kind === K.ParenthesizedExpression || o.kind === K.NonNullExpression)) o = o.expression;
      const object =
        o.kind === K.Identifier ? o.text : o.kind === K.PropertyAccessExpression ? o.name.text : o.kind === K.ThisKeyword ? 'this' : null;
      return { name: e.name.text, object: object || (o.kind === K.CallExpression ? '()' : null) };
    }
    return { name: null, object: null };
  };

  // t(), t.plain(), x.t() and x.t.plain() (x a peek() result, DESIGN 1.6).
  const isTCall = (n) => {
    if (!n || n.kind !== K.CallExpression) return false;
    const e = n.expression;
    if (e.kind === K.Identifier) return e.text === 't';
    if (e.kind === K.PropertyAccessExpression) {
      if (e.name.text === 't') return true;
      if (e.name.text === 'plain') {
        const o = e.expression;
        return (o.kind === K.Identifier && o.text === 't') || (o.kind === K.PropertyAccessExpression && o.name.text === 't');
      }
    }
    return false;
  };

  // The name a function goes by: its own, or the variable, key or prop it is assigned to (through useCallback and
  // useMemo).
  const functionName = (fn) => {
    if (!fn) return null;
    if (fn.name) return nameText(fn.name);
    let p = fn.parent;
    while (p && (p.kind === K.ParenthesizedExpression || p.kind === K.AsExpression || p.kind === K.SatisfiesExpression)) p = p.parent;
    if (p && p.kind === K.CallExpression && /^(?:useCallback|useMemo|memo|forwardRef)$/.test(calleeInfo(p).name || '')) {
      p = p.parent;
    }
    if (!p) return null;
    if (p.kind === K.VariableDeclaration || p.kind === K.PropertyAssignment || p.kind === K.PropertyDeclaration) return nameText(p.name);
    if (p.kind === K.BinaryExpression && p.operatorToken.kind === K.EqualsToken) return targetName(p.left);
    if (p.kind === K.JsxExpression && p.parent && p.parent.kind === K.JsxAttribute) return nameText(p.parent.name);
    return null;
  };

  function targetName(left) {
    left = unwrap(left);
    if (!left) return null;
    if (left.kind === K.PropertyAccessExpression) return left.name.text;
    if (left.kind === K.ElementAccessExpression) return nameText(left.argumentExpression);
    if (left.kind === K.Identifier) return left.text;
    return null;
  }

  // How a written type reads: 'code' (a literal union, a named type such as Tone or Key), 'text' (string, ReactNode),
  // or null (nothing written, or a shape that says nothing). `as const` is not read here: see slotOf().
  const typeKind = (t) => {
    if (!t) return null;
    switch (t.kind) {
      case K.LiteralType:
        return t.literal.kind === K.NullKeyword ? null : 'code';
      case K.TemplateLiteralType:
      case K.TypeQuery:
        return 'code';
      case K.StringKeyword:
        return 'text';
      case K.ParenthesizedType:
      case K.TypeOperator:
        return typeKind(t.type);
      case K.ArrayType:
        return typeKind(t.elementType);
      case K.UnionType: {
        let out = null;
        for (const m of t.types) {
          if (m.kind === K.UndefinedKeyword || (m.kind === K.LiteralType && m.literal.kind === K.NullKeyword)) continue;
          const k = typeKind(m);
          if (k !== 'code') return k;
          out = 'code';
        }
        return out;
      }
      case K.TypeReference: {
        const name = t.typeName.getText(sf).split('.').pop();
        if (name === 'const') return null;
        if (name === 'Array' || name === 'ReadonlyArray' || name === 'Set' || name === 'ReadonlySet')
          return t.typeArguments ? typeKind(t.typeArguments[0]) : null;
        if (name === 'String' || name === 'ReactNode') return 'text';
        if (/^(?:Record|Partial|Pick|Omit|Readonly|Required|Map|ReadonlyMap|ReactElement|Element|Promise)$/.test(name)) return null;
        return 'code';
      }
      case K.IndexedAccessType: {
        const idx = t.indexType;
        if (idx.kind === K.LiteralType && idx.literal.kind === K.StringLiteral && isTextName(idx.literal.text)) return 'text';
        return 'code';
      }
      default:
        return null;
    }
  };

  // ----- where a literal stands ------------------------------------------------------------------------------------
  // Climbs from a literal through what passes its value on unchanged (parentheses, a conditional's branches, `||`,
  // `??`, the right of `&&`, arrays, spreads, and `+` and template spans, which make it a piece of a sentence) to the
  // place that uses it. `marks.pieces`: it is joined with other text; `marks.branches`: the conditionals it is a
  // branch of; `marks.asConst`: it passed an `as const`, which keeps the value's type and says nothing about whether it
  // is shown, so the place beyond decides (a code place where nothing else does, judge()); `marks.fallbackFor`: the
  // name of the value it stands in for, the first time it is the right of `??` or `||` (`s.currency ?? 'ZAR'`).
  const isConstType = (t) => !!t && t.kind === K.TypeReference && t.typeName.kind === K.Identifier && t.typeName.text === 'const';
  const fallbackName = (left) => {
    left = unwrap(left);
    while (left && left.kind === K.BinaryExpression &&
      (left.operatorToken.kind === K.QuestionQuestionToken || left.operatorToken.kind === K.BarBarToken)) left = unwrap(left.right);
    return targetName(left);
  };
  const slotOf = (node) => {
    const marks = { pieces: false, branches: [], asConst: false, fallbackFor: null };
    let child = node;
    let parent = node.parent;
    const at = (kind, extra) => ({ kind, node: parent, child, marks, ...extra });
    while (parent) {
      switch (parent.kind) {
        case K.ParenthesizedExpression:
        case K.NonNullExpression:
        case K.SpreadElement:
        case K.AwaitExpression:
        case K.TemplateExpression:
        case K.ArrayLiteralExpression:
          break;
        case K.AsExpression:
        case K.TypeAssertionExpression:
        case K.SatisfiesExpression:
          if (isConstType(parent.type)) {
            marks.asConst = true;
            break;
          }
          if (typeKind(parent.type) === 'code') return at('typed');
          break;
        case K.ConditionalExpression:
          if (child === parent.condition) return at('condition');
          marks.branches.push(parent);
          break;
        case K.BinaryExpression: {
          const op = parent.operatorToken.kind;
          if (op === K.AmpersandAmpersandToken) {
            if (child === parent.left) return at('condition');
            marks.branches.push(parent);
            break;
          }
          if (op === K.BarBarToken || op === K.QuestionQuestionToken) {
            if (child === parent.right && marks.fallbackFor === null) marks.fallbackFor = fallbackName(parent.left);
            break;
          }
          if (op === K.CommaToken) {
            if (child === parent.left) return at('statement');
            break;
          }
          if (op === K.PlusToken) {
            marks.pieces = true;
            break;
          }
          if (COMPARISON.has(op)) return at('compare');
          if (op === K.InKeyword) return at(child === parent.left ? 'key' : 'other');
          if (op === K.PlusEqualsToken) {
            marks.pieces = true;
            return at('assign', { name: targetName(parent.left) });
          }
          if (ASSIGNMENT.has(op) && child === parent.right) return at('assign', { name: targetName(parent.left) });
          return at('other');
        }
        case K.TemplateSpan:
          marks.pieces = true;
          break;
        case K.JsxExpression: {
          const up = parent.parent;
          if (up && up.kind === K.JsxAttribute) return { ...at('jsx-attr'), node: up, name: nameText(up.name), tag: tagOf(up) };
          if (up && (up.kind === K.JsxElement || up.kind === K.JsxFragment)) return { ...at('jsx-child'), node: up };
          return at('other');
        }
        case K.JsxAttribute:
          return at('jsx-attr', { name: nameText(parent.name), tag: tagOf(parent) });
        case K.JsxElement:
        case K.JsxFragment:
          return at('jsx-child');
        case K.PropertyAssignment:
          return child === parent.name ? at('key') : at('prop', { name: nameText(parent.name) });
        case K.ComputedPropertyName:
          return at('key');
        case K.ElementAccessExpression:
          return child === parent.argumentExpression ? at('key') : at('receiver', { name: null });
        case K.PropertyAccessExpression:
          return at('receiver', { name: parent.name.text });
        case K.CallExpression:
        case K.NewExpression:
          if (child === parent.expression) return at('other');
          return at('call-arg', { index: parent.arguments ? parent.arguments.indexOf(child) : -1 });
        case K.TaggedTemplateExpression:
          return at('tagged');
        case K.CaseClause:
          return at(child === parent.expression ? 'case' : 'other');
        case K.ReturnStatement:
        case K.YieldExpression: {
          const fn = enclosingFunction(parent);
          return at('return', { fn, name: functionName(fn) });
        }
        case K.ArrowFunction:
          return child === parent.body ? at('return', { fn: parent, name: functionName(parent) }) : at('other');
        case K.VariableDeclaration:
          return child === parent.initializer ? at('var', { name: nameText(parent.name), type: parent.type }) : at('other');
        case K.Parameter:
        case K.BindingElement:
          return at('default', {
            name: nameText(parent.kind === K.BindingElement && parent.propertyName ? parent.propertyName : parent.name),
            type: parent.type,
          });
        case K.PropertyDeclaration:
          return at('class-prop', { name: nameText(parent.name), type: parent.type });
        case K.EnumMember:
          return at('enum');
        case K.ForOfStatement:
        case K.ForInStatement:
          return at(child === parent.expression ? 'iterate' : 'other');
        case K.ExpressionStatement:
          return at('statement');
        case K.ExportAssignment:
          return at('export');
        case K.ThrowStatement:
          return at('throw');
        case K.ImportDeclaration:
        case K.ExportDeclaration:
        case K.ExternalModuleReference:
        case K.ImportType:
        case K.LiteralType:
        case K.ModuleDeclaration:
        case K.ImportAttribute:
          return at('module');
        default:
          return at('other');
      }
      child = parent;
      parent = parent.parent;
    }
    return { kind: 'other', node: null, child, marks };
  };

  // The module a `require('...')` call loads, or null.
  const requiredModule = (e) => {
    e = unwrap(e);
    if (!e || e.kind !== K.CallExpression || e.expression.kind !== K.Identifier || e.expression.text !== 'require') return null;
    const a = e.arguments[0];
    return a && (a.kind === K.StringLiteral || a.kind === K.NoSubstitutionTemplateLiteral) ? a.text : null;
  };
  // The local names StyleSheet goes by: `import { StyleSheet as SS }`, `const { StyleSheet: SS } = require(...)`.
  const styleSheetNames = new Set(['StyleSheet']);
  (function names(node) {
    if (node.kind === K.ImportSpecifier && (node.propertyName || node.name).text === 'StyleSheet') styleSheetNames.add(node.name.text);
    if (node.kind === K.BindingElement && node.name.kind === K.Identifier &&
      nameText(node.propertyName || node.name) === 'StyleSheet' && node.parent.parent.kind === K.VariableDeclaration &&
      requiredModule(node.parent.parent.initializer)) {
      styleSheetNames.add(node.name.text);
    }
    ts.forEachChild(node, names);
  })(sf);
  // StyleSheet, under any of its local names, or as RN.StyleSheet.
  const isStyleSheet = (e) => {
    e = unwrap(e);
    return !!e && ((e.kind === K.Identifier && styleSheetNames.has(e.text)) || (e.kind === K.PropertyAccessExpression && e.name.text === 'StyleSheet'));
  };

  // Inside a style: a `style` or `*Style` prop or key, StyleSheet.create, .compose or .flatten (under any of its local
  // names), or themed(); also request headers, which are never shown.
  const inStyle = (node) => {
    for (let c = node, p = node.parent; p; c = p, p = p.parent) {
      if (p.kind === K.JsxAttribute) {
        const n = nameText(p.name) || '';
        return n === 'style' || /Style$/.test(n);
      }
      if (p.kind === K.PropertyAssignment && c === p.initializer) {
        const n = nameText(p.name) || '';
        if (n === 'style' || /Style$/.test(n) || n === 'headers') return true;
      } else if ((p.kind === K.CallExpression || p.kind === K.NewExpression) && c !== p.expression) {
        const info = calleeInfo(p);
        if (styleSheetNames.has(info.object) && /^(?:create|compose|flatten)$/.test(info.name || '')) return true;
        if (info.name === 'themed' && !info.object) return true;
      } else if (p.kind === K.JsxElement || p.kind === K.JsxFragment || p.kind === K.JsxSelfClosingElement) {
        return false;
      }
    }
    return false;
  };

  // ----- numbers in a condition (no-plural-ternary) ------------------------------------------------------------
  const COUNT_WORDS = new Set(['n', 'count', 'total', 'num', 'number', 'amount', 'qty', 'quantity', 'length', 'size',
    'left', 'remaining', 'unread', 'days', 'weeks', 'months', 'years', 'hours', 'minutes', 'mins', 'seconds', 'secs',
    'sets', 'reps', 'times', 'items', 'clients', 'sessions']);
  const isCountName = (name) => {
    if (!name) return false;
    if (name === 'n' || name === 'length' || name === 'size') return true;
    const words = nameWords(name);
    return words.length > 0 && COUNT_WORDS.has(words[words.length - 1]) && words[words.length - 1] !== 'n';
  };
  const isNumberLiteral = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (e.kind === K.NumericLiteral) return true;
    return e.kind === K.PrefixUnaryExpression && e.operator === K.MinusToken && unwrap(e.operand).kind === K.NumericLiteral;
  };
  // Constants that hold a number test (`const one = a + b === 1`), per function (or the file), by name: reading one is
  // reading the number.
  const countFlags = new Map();
  const isCountFlag = (ident) => {
    for (let s = enclosingFunction(ident) || sf; s; s = s === sf ? null : enclosingFunction(s) || sf) {
      const m = countFlags.get(s);
      if (m && m.has(ident.text)) return true;
    }
    return false;
  };
  const isCountRead = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (e.kind === K.PropertyAccessExpression) return isCountName(e.name.text);
    if (e.kind === K.Identifier) return isCountName(e.text) || isCountFlag(e);
    if (e.kind === K.CallExpression) {
      const c = calleeInfo(e);
      return /^(?:abs|round|floor|ceil|trunc|Number|parseInt|parseFloat)$/.test(c.name || '') && e.arguments.some(isCountRead);
    }
    return false;
  };
  // A .length or .size read (`items.length`, `seen?.size`): always a number, unlike a count-named value, which may be
  // an array (`!clients`).
  const isSizeRead = (e) => {
    e = unwrap(e);
    return !!e && e.kind === K.PropertyAccessExpression && (e.name.text === 'length' || e.name.text === 'size');
  };
  // A test that reads a number: a comparison with a number, a .length or a count, or (unless `compared`) a bare
  // .length or count. With `compared`, a .length or .size under `!` still counts (`!items.length` asks whether the
  // number is zero), and so does a constant recorded below (`!empty`).
  const readsNumber = (test, { compared = false } = {}) => {
    let found = false;
    (function look(e, negated) {
      e = unwrap(e);
      if (found || !e) return;
      if (e.kind === K.BinaryExpression) {
        const op = e.operatorToken.kind;
        if (COMPARISON.has(op)) {
          if (isNumberLiteral(e.left) || isNumberLiteral(e.right) || isCountRead(e.left) || isCountRead(e.right)) found = true;
        } else if (op === K.AmpersandAmpersandToken || op === K.BarBarToken || op === K.QuestionQuestionToken) {
          look(e.left, negated);
          look(e.right, negated);
        }
        return;
      }
      if (e.kind === K.PrefixUnaryExpression && e.operator === K.ExclamationToken) return look(e.operand, true);
      if (compared ? negated && (isSizeRead(e) || (e.kind === K.Identifier && isCountFlag(e))) : isCountRead(e)) found = true;
    })(test, false);
    return found;
  };
  // A conditional whose two branches are a word and its plural: 'set' and 'sets', 'match' and 'matches'.
  const wordAndPlural = (n) => {
    if (n.kind !== K.ConditionalExpression) return false;
    const a = unwrap(n.whenTrue);
    const b = unwrap(n.whenFalse);
    const lit = (e) => e && (e.kind === K.StringLiteral || e.kind === K.NoSubstitutionTemplateLiteral);
    if (!lit(a) || !lit(b) || !hasLetters(a.text) || !hasLetters(b.text)) return false;
    const [x, y] = a.text.length <= b.text.length ? [a.text, b.text] : [b.text, a.text];
    return y === `${x}s` || y === `${x}es` || (x.endsWith('y') && y === `${x.slice(0, -1)}ies`);
  };
  const isPluralChoice = (n) =>
    n.kind === K.ConditionalExpression ? readsNumber(n.condition) : n.kind === K.BinaryExpression ? readsNumber(n.left) : false;
  // A true-or-false value: a comparison, a `!`, Boolean(), or && and || of those.
  const isBooleanShaped = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (e.kind === K.PrefixUnaryExpression) return e.operator === K.ExclamationToken;
    if (e.kind === K.CallExpression) return e.expression.kind === K.Identifier && e.expression.text === 'Boolean';
    if (e.kind !== K.BinaryExpression) return false;
    const op = e.operatorToken.kind;
    if (COMPARISON.has(op)) return true;
    return (op === K.AmpersandAmpersandToken || op === K.BarBarToken) && isBooleanShaped(e.left) && isBooleanShaped(e.right);
  };
  // Record the constants that hold a comparison with a number or a negated .length or .size (`const empty =
  // !items.length`), in source order, so one built on another is seen too.
  (function recordFlags(node) {
    if (node.kind === K.VariableDeclaration && node.name.kind === K.Identifier && node.initializer &&
      node.parent && node.parent.kind === K.VariableDeclarationList && node.parent.flags & ts.NodeFlags.Const &&
      isBooleanShaped(node.initializer) && readsNumber(node.initializer, { compared: true })) {
      const s = enclosingFunction(node) || sf;
      if (!countFlags.has(s)) countFlags.set(s, new Set());
      countFlags.get(s).add(node.name.text);
    }
    ts.forEachChild(node, recordFlags);
  })(sf);

  // ----- translated texts (no-concat-text) ---------------------------------------------------------------------------
  // Variables holding a t() result ('text') or an array holding one ('array'), per function (or the file), by name.
  const translatedNames = new Map();
  const scopeOf = (n) => enclosingFunction(n) || sf;
  const outerScope = (s) => (s === sf ? null : enclosingFunction(s) || sf);
  const lookupTranslated = (ident) => {
    for (let s = scopeOf(ident); s; s = outerScope(s)) {
      const m = translatedNames.get(s);
      if (m && m.has(ident.text)) return m.get(ident.text);
    }
    return null;
  };
  // A translated text: t(), a variable holding one, or a conditional or logical expression that can give one.
  const isTranslated = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (isTCall(e)) return true;
    if (e.kind === K.Identifier) return lookupTranslated(e) === 'text';
    if (e.kind === K.ConditionalExpression) return isTranslated(e.whenTrue) || isTranslated(e.whenFalse);
    if (e.kind === K.BinaryExpression) {
      const op = e.operatorToken.kind;
      if (op === K.BarBarToken || op === K.QuestionQuestionToken) return isTranslated(e.left) || isTranslated(e.right);
      if (op === K.AmpersandAmpersandToken) return isTranslated(e.right);
    }
    if (e.kind === K.CallExpression && e.expression.kind === K.Identifier && e.expression.text === 'String') return isTranslated(e.arguments[0]);
    return false;
  };
  const ARRAY_PASS = /^(?:filter|slice|concat|reverse|sort|flat|toSorted|toReversed|toSpliced|with)$/;
  const holdsTranslated = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (e.kind === K.ArrayLiteralExpression) return e.elements.some((x) => isTranslated(x.kind === K.SpreadElement ? x.expression : x));
    if (e.kind === K.Identifier) return lookupTranslated(e) === 'array';
    if (e.kind === K.CallExpression && e.expression.kind === K.PropertyAccessExpression && ARRAY_PASS.test(e.expression.name.text)) {
      return holdsTranslated(e.expression.expression) || (e.expression.name.text === 'concat' && e.arguments.some((a) => isTranslated(a) || holdsTranslated(a)));
    }
    return false;
  };
  // First pass: variables initialised with a translation or an array holding one, and arrays a translation is pushed
  // onto.
  (function record(node) {
    if (node.kind === K.VariableDeclaration && node.name.kind === K.Identifier && node.initializer) {
      const s = scopeOf(node);
      const kind = isTranslated(node.initializer) ? 'text' : holdsTranslated(node.initializer) ? 'array' : null;
      if (kind) {
        if (!translatedNames.has(s)) translatedNames.set(s, new Map());
        translatedNames.get(s).set(node.name.text, kind);
      }
    }
    if (node.kind === K.CallExpression && node.expression.kind === K.PropertyAccessExpression &&
      /^(?:push|unshift)$/.test(node.expression.name.text) && node.expression.expression.kind === K.Identifier &&
      node.arguments.some((a) => isTranslated(a))) {
      const id = node.expression.expression;
      let set = false;
      for (let s = scopeOf(node); s && !set; s = outerScope(s)) {
        const m = translatedNames.get(s);
        if (m && m.has(id.text)) {
          m.set(id.text, 'array');
          set = true;
        }
      }
      if (!set) {
        const s = scopeOf(node);
        if (!translatedNames.has(s)) translatedNames.set(s, new Map());
        translatedNames.get(s).set(id.text, 'array');
      }
    }
    ts.forEachChild(node, record);
  })(sf);

  // ----- no-literal-text: one literal ------------------------------------------------------------------------------

  const staticValue = (node) => {
    switch (node.kind) {
      case K.StringLiteral:
      case K.NoSubstitutionTemplateLiteral:
        return node.text;
      case K.TemplateExpression:
        return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(HOLE);
      case K.JsxText:
        return decodeEntities(node.text);
      default:
        return null;
    }
  };
  const shapeOf = (value) => value.split(HOLE).join('x').trim();

  // Calls whose arguments are not text whatever their shape (DESIGN 10.2 and the inventories' counting method).
  const exemptCall = (call, index) => {
    const c = calleeInfo(call);
    if (!c.name) return false;
    if (!c.object && /^(?:require|import|RegExp)$/.test(c.name)) return true;
    if (c.object === 'require' && c.name === 'resolve') return true;
    if (c.object === 'console') return true;
    if (isTCall(call)) return index === 0;
    if (NAME_METHODS.has(c.name) && c.object && c.object !== 'Array' && index === 0) return true;
    if (DB_METHODS.has(c.name) && c.object && !/^(?:Platform|Promise|Object|Array|Math|JSON|Number|String)$/.test(c.object)) return true;
    // Storage keys: the storage methods' names are distinctive, so the object they are called on may have any name.
    if (c.object && STORAGE_METHODS.has(c.name)) return true;
    if (ROUTE_METHODS.has(c.name) && c.object && ROUTER_OBJECTS.test(c.object) && index === 0) return true;
    // Script run inside a WebView.
    if (c.object && c.name === 'injectJavaScript') return true;
    return false;
  };
  const textSink = (call, index) => {
    const c = calleeInfo(call);
    if (!c.name) return false;
    if (c.name === 'plainError') return index === 1;
    if (TEXT_SINKS.has(c.name) || TEXT_SETTER.test(c.name)) return true;
    if (/Error$/.test(c.name) && /^[A-Z]/.test(c.name)) return index === 0;
    return false;
  };
  // The `type` of an action passed to dispatch() (`navigation.dispatch({ type: 'POP' })`): a code.
  const isActionType = (slot) => {
    if (slot.kind !== 'prop' || slot.name !== 'type' || !slot.node) return false;
    let c = slot.node.parent;
    let p = c && c.parent;
    while (p && (p.kind === K.ParenthesizedExpression || p.kind === K.AsExpression || p.kind === K.SatisfiesExpression)) {
      c = p;
      p = p.parent;
    }
    return !!p && p.kind === K.CallExpression && p.arguments.includes(c) && calleeInfo(p).name === 'dispatch';
  };
  const exemptName = (name, slot) =>
    isIdName(name) ||
    isActionType(slot) ||
    /^keys?$/.test(nameWords(name).pop() || '') ||
    /(?:^|[a-z_])(?:columns|COLUMNS|Columns|select|SELECT|Select)$/.test(name) ||
    (slot.kind === 'jsx-attr' && /^(?:allow|sandbox|rel|referrerPolicy|crossOrigin|autoComplete|autoCapitalize|inputMode|keyboardType|returnKeyType)$/.test(name)) ||
    isStyleName(name) ||
    isIconName(name) ||
    (slot.kind === 'jsx-attr' && name === 'name' && (isIconTag(slot.tag) || /(?:^|\.)Screen$/.test(slot.tag))) ||
    (slot.kind === 'jsx-attr' && name === 'k' && slot.tag === 'T');

  // A written type whose values are codes: a named type (`Message`, `Tone`), or a Record or Map of them
  // (`Record<string, ReportReason>`).
  const typeSaysCode = (t) => {
    if (!t) return false;
    if (t.kind === K.TypeReference && t.typeArguments && t.typeArguments.length &&
      /^(?:Record|Map|ReadonlyMap|Partial|Readonly)$/.test(t.typeName.getText(sf).split('.').pop())) {
      return typeSaysCode(t.typeArguments[t.typeArguments.length - 1]);
    }
    return typeKind(t) === 'code';
  };
  // Is the object this property belongs to held, through nested objects and arrays, by a variable or key named as text
  // (`const SPOKEN = { ZAR: ['rand', 'rand'] }`)? Then its values are texts whatever their keys, unless a written type
  // says they are codes (`const message: Message = { kind: 'text' }`).
  const heldByTextName = (prop) => {
    for (let c = prop.parent, p = c && c.parent; p; c = p, p = p.parent) {
      switch (p.kind) {
        case K.AsExpression:
        case K.SatisfiesExpression:
          if (!isConstType(p.type) && typeSaysCode(p.type)) return false;
          continue;
        case K.ParenthesizedExpression:
        case K.ArrayLiteralExpression:
        case K.ObjectLiteralExpression:
          continue;
        case K.PropertyAssignment: {
          if (c !== p.initializer) return false;
          const n = nameText(p.name);
          if (!n || isIdName(n) || isStyleName(n)) return false;
          if (isTextName(n)) return true;
          continue;
        }
        case K.VariableDeclaration:
          return c === p.initializer && isTextName(nameText(p.name)) && !typeSaysCode(p.type);
        default:
          return false;
      }
    }
    return false;
  };

  // Where the value is used, as 'text' (shown: everything with letters is text), 'code' (a value read by code: a
  // code-shaped value is a code), 'neutral' (a return value or a variable with nothing to go by: only a value with a
  // code mark is a code), or null (not text whatever its shape).
  const placeOf = (slot) => {
    const named = (name, opts) => (isTextName(name, opts) ? 'text' : name ? 'code' : 'neutral');
    switch (slot.kind) {
      case 'module':
      case 'key':
      case 'compare':
      case 'case':
      case 'enum':
      case 'typed':
      case 'condition':
      case 'statement':
        return null;
      case 'call-arg':
        if (exemptCall(slot.node, slot.index)) return null;
        return textSink(slot.node, slot.index) ? 'text' : 'code';
      case 'jsx-attr':
      case 'prop':
      case 'assign': {
        const name = slot.name || '';
        if (exemptName(name, slot)) return null;
        if (slot.kind === 'assign') return named(name);
        if (isTextName(name, { jsx: slot.kind === 'jsx-attr' })) return 'text';
        return slot.kind === 'prop' && heldByTextName(slot.node) ? 'text' : 'code';
      }
      case 'receiver':
        if (/^(?:includes|indexOf|lastIndexOf|has|startsWith|endsWith|test|localeCompare)$/.test(slot.name || '')) return null;
        return slot.name === 'join' ? 'text' : 'neutral';
      case 'iterate':
        return 'code';
      case 'jsx-child':
      case 'throw':
      case 'tagged':
        return 'text';
      case 'return': {
        const k = slot.fn ? typeKind(slot.fn.type) : null;
        if (k === 'code') return null;
        if (slot.name) return isTextFunctionName(slot.name) ? 'text' : 'code';
        return 'neutral';
      }
      case 'var':
      case 'default':
      case 'class-prop': {
        if (typeKind(slot.type) === 'code') return null;
        if (slot.name && exemptName(slot.name, slot)) return null;
        return named(slot.name);
      }
      default:
        return 'neutral';
    }
  };

  // The verdict for one literal: null (not text) or a short account of why it is text.
  const judge = (node, value, slot) => {
    if (!hasLetters(value)) return null;
    // `shape` is trimmed, for the shapes below that may stand with spaces around them. `raw` keeps the spaces, for the
    // code-shape tests: a value with spaces around its letters (' and ', ' at ') is a piece of a sentence, never a code.
    const shape = shapeOf(value);
    const raw = value.split(HOLE).join('x');
    // Brand names, catalogue keys, colours, CSS values, paths and URLs are not text wherever they stand.
    if (BRANDS.has(shape)) return null;
    if (KEY_SHAPE.test(shape) || COLOR_SHAPE.test(shape) || (CSS_SHAPE.test(shape) && /\d(?:px|em|rem|%|deg|ms|s|vh|vw)(?![a-zA-Z])|#[0-9a-fA-F]{3}|\(/.test(shape)) || PATH_SHAPE.test(shape) || URL_SHAPE.test(shape) ||
      ICON_SHAPE.test(shape) || columnList(shape)) return null;
    let place = placeOf(slot);
    if (place === null) return null;
    if (inStyle(node)) return null;
    // A value under `as const` where nothing else says what it is: a code where code goes.
    if (place === 'neutral' && slot.marks.asConst) place = 'code';
    // A template with holes where code goes needs a code mark: `${n}m` and `${one}s` are hand-made formats and
    // plurals, `row-${id}` is not marked either, and the place still exempts ids, keys and styles.
    if (place === 'code' && node.kind === K.TemplateExpression) place = 'neutral';
    // A piece of a sentence (joined with +, or a template's part) is text unless it carries a code mark; a branch of a
    // plural chosen in code is text when nothing else says what it is.
    if (slot.marks.pieces && !strongCode(raw)) place = 'text';
    // Anywhere, a word and its plural as the two branches ('set' and 'sets') are text.
    if (place === 'neutral' && slot.marks.branches.some(isPluralChoice)) place = 'text';
    if (place !== 'text' && slot.marks.branches.some((b) => isPluralChoice(b) && wordAndPlural(b))) place = 'text';
    // ... and so is a plural ending chosen by a number (`count > 1 && 's'`, `n === 1 ? '' : 's'`).
    if (place !== 'text' && /^(?:s|es)$/.test(raw) && slot.marks.branches.some(isPluralChoice)) place = 'text';
    const why = `${slot.kind}${slot.name ? ' ' + slot.name : ''}${slot.tag ? ' on ' + slot.tag : ''}: ${place}`;
    if (place === 'text') return why;
    // An ISO code or an HTTP method under a name that says so, or standing in for a value so named
    // (`s.currency ?? 'ZAR'`).
    if (codeByName(raw, slot.name) || codeByName(raw, slot.marks.fallbackFor)) return null;
    if (place === 'code') return codeShaped(raw) ? null : why;
    return strongCode(raw) ? null : why;
  };

  // ----- no-concat-text: children of one element ---------------------------------------------------------------------
  const TEXT_TAG = /(?:^|\.)[A-Za-z]*Text$/;
  const elementTag = (el) =>
    el.kind === K.JsxElement ? el.openingElement.tagName.getText(sf) : el.kind === K.JsxSelfClosingElement ? el.tagName.getText(sf) : '';
  const isJsxValue = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (e.kind === K.JsxElement || e.kind === K.JsxSelfClosingElement || e.kind === K.JsxFragment) return true;
    if (e.kind === K.NullKeyword || e.kind === K.FalseKeyword || (e.kind === K.Identifier && e.text === 'undefined')) return true;
    if (e.kind === K.ConditionalExpression) return isJsxValue(e.whenTrue) && isJsxValue(e.whenFalse);
    if (e.kind === K.BinaryExpression) {
      const op = e.operatorToken.kind;
      if (op === K.AmpersandAmpersandToken) return isJsxValue(e.right);
      if (op === K.BarBarToken || op === K.QuestionQuestionToken) return isJsxValue(e.left) && isJsxValue(e.right);
    }
    return false;
  };
  // A JSX value that can give a Text element: `{x && <Text>...</Text>}`, `{x ? <Text>...</Text> : null}`.
  const givesTextRun = (e) => {
    e = unwrap(e);
    if (!e) return false;
    if (e.kind === K.JsxElement || e.kind === K.JsxSelfClosingElement) return TEXT_TAG.test(elementTag(e));
    if (e.kind === K.ConditionalExpression) return givesTextRun(e.whenTrue) || givesTextRun(e.whenFalse);
    if (e.kind === K.BinaryExpression) {
      const op = e.operatorToken.kind;
      if (op === K.AmpersandAmpersandToken) return givesTextRun(e.right);
      if (op === K.BarBarToken || op === K.QuestionQuestionToken) return givesTextRun(e.left) || givesTextRun(e.right);
    }
    return false;
  };
  // Text runs built with .map() or .flatMap(): `{parts.map((p) => <Text>{p}</Text>)}`. One such child is already runs
  // side by side.
  const mapsTextRuns = (e) => {
    e = unwrap(e);
    if (!e || e.kind !== K.CallExpression || e.expression.kind !== K.PropertyAccessExpression) return false;
    if (!/^(?:map|flatMap)$/.test(e.expression.name.text)) return false;
    const fn = unwrap(e.arguments[0]);
    if (!fn || (fn.kind !== K.ArrowFunction && fn.kind !== K.FunctionExpression)) return false;
    if (fn.body.kind !== K.Block) return givesTextRun(fn.body);
    let found = false;
    (function look(n) {
      if (found || isFunctionLike(n)) return;
      if (n.kind === K.ReturnStatement) {
        if (n.expression && givesTextRun(n.expression)) found = true;
        return;
      }
      ts.forEachChild(n, look);
    })(fn.body);
    return found;
  };
  // The children of one element by kind: letters (text with letters), punct (other visible text), tcall (a
  // translation), expr (any other value), runs (Text elements, also inside a conditional whatever its other branch,
  // and two for a .map() of them), elements (other elements).
  const childKinds = (el) => {
    const out = { letters: 0, punct: 0, tcall: 0, expr: 0, runs: 0, elements: 0 };
    for (const ch of el.children) {
      if (ch.kind === K.JsxText) {
        if (ch.containsOnlyTriviaWhiteSpaces) continue;
        const v = decodeEntities(ch.text);
        if (!v.trim()) continue;
        if (hasLetters(v)) out.letters++;
        else out.punct++;
      } else if (ch.kind === K.JsxExpression) {
        const e = unwrap(ch.expression);
        if (!e) continue;
        if (isTranslated(e)) out.tcall++;
        else if (e.kind === K.StringLiteral || e.kind === K.NoSubstitutionTemplateLiteral) {
          if (!e.text.trim()) continue;
          if (hasLetters(e.text)) out.letters++;
          else out.punct++;
        } else if (givesTextRun(e)) out.runs++;
        else if (mapsTextRuns(e)) out.runs += 2;
        else if (isJsxValue(e)) out.elements++;
        else out.expr++;
      } else if (ch.kind === K.JsxElement || ch.kind === K.JsxSelfClosingElement) {
        if (TEXT_TAG.test(elementTag(ch))) out.runs++;
        else out.elements++;
      } else if (ch.kind === K.JsxFragment) out.elements++;
    }
    return out;
  };

  // ----- no-physical-sides ---------------------------------------------------------------------------------------------
  const LOGICAL = {
    marginLeft: 'marginStart', marginRight: 'marginEnd', paddingLeft: 'paddingStart', paddingRight: 'paddingEnd',
    left: 'start', right: 'end', borderLeftWidth: 'borderStartWidth', borderRightWidth: 'borderEndWidth',
    borderLeftColor: 'borderStartColor', borderRightColor: 'borderEndColor', borderTopLeftRadius: 'borderTopStartRadius',
    borderTopRightRadius: 'borderTopEndRadius', borderBottomLeftRadius: 'borderBottomStartRadius',
    borderBottomRightRadius: 'borderBottomEndRadius',
  };
  // Objects with left and right that are not styles: touch areas and insets, which React Native does not flip.
  const NOT_STYLE_OBJECT = /^(?:hitSlop|pressRetentionOffset|contentInset|scrollIndicatorInsets|contentOffset|insets|safeAreaInsets|initialMetrics|edgeInsets)$/;
  const inNonStyleObject = (prop) => {
    let child = prop.parent;
    let up = child.parent;
    while (up && (up.kind === K.ParenthesizedExpression || up.kind === K.AsExpression || up.kind === K.SatisfiesExpression)) {
      child = up;
      up = up.parent;
    }
    if (!up) return false;
    if (up.kind === K.JsxExpression && up.parent && up.parent.kind === K.JsxAttribute) return NOT_STYLE_OBJECT.test(nameText(up.parent.name) || '');
    if ((up.kind === K.PropertyAssignment && child === up.initializer) || up.kind === K.VariableDeclaration) {
      return NOT_STYLE_OBJECT.test(nameText(up.name) || '');
    }
    return false;
  };
  // `left: 'Left'` is a status word, not a position: a style's left is a number, a percentage or 'auto'.
  const wordValue = (e) => {
    e = unwrap(e);
    return !!e && (e.kind === K.StringLiteral || e.kind === K.NoSubstitutionTemplateLiteral) && hasLetters(e.text) && e.text !== 'auto';
  };
  // The 'left' and 'right' literals a textAlign value can give.
  const sideValues = (e) => {
    const out = [];
    (function look(x) {
      x = unwrap(x);
      if (!x) return;
      if ((x.kind === K.StringLiteral || x.kind === K.NoSubstitutionTemplateLiteral) && (x.text === 'left' || x.text === 'right')) out.push(x);
      else if (x.kind === K.ConditionalExpression) {
        look(x.whenTrue);
        look(x.whenFalse);
      } else if (x.kind === K.BinaryExpression) {
        const op = x.operatorToken.kind;
        if (op === K.BarBarToken || op === K.QuestionQuestionToken) look(x.left);
        if (op === K.BarBarToken || op === K.QuestionQuestionToken || op === K.AmpersandAmpersandToken) look(x.right);
      }
    })(e);
    return out;
  };

  // ----- small helpers for the rules ---------------------------------------------------------------------------------
  const topLevel = (n) => {
    for (let p = n.parent; p; p = p.parent) {
      if (isFunctionLike(p)) return false;
      if (p.kind === K.PropertyDeclaration && !(ts.getCombinedModifierFlags(p) & ts.ModifierFlags.Static)) return false;
    }
    return true;
  };
  const plusLeaves = (n) => {
    const out = [];
    (function leaves(e) {
      const u = unwrap(e);
      if (u && u.kind === K.BinaryExpression && (u.operatorToken.kind === K.PlusToken || u.operatorToken.kind === K.PlusEqualsToken)) {
        leaves(u.left);
        leaves(u.right);
      } else out.push(e);
    })(n);
    return out;
  };
  // The translations inside an argument: the value itself, or the values of an object or array.
  const translatedInside = (e) => {
    const out = [];
    (function look(x) {
      x = unwrap(x);
      if (!x) return;
      if (isTranslated(x)) out.push(x);
      else if (x.kind === K.ObjectLiteralExpression) {
        for (const p of x.properties) {
          if (p.kind === K.PropertyAssignment) look(p.initializer);
          else if (p.kind === K.ShorthandPropertyAssignment && lookupTranslated(p.name) === 'text') out.push(p);
        }
      } else if (x.kind === K.ArrayLiteralExpression) x.elements.forEach(look);
    })(e);
    return out;
  };
  // A text branch (no-plural-ternary): a translation, or a literal judged text where it stands.
  const isTextBranch = (b) => {
    const u = unwrap(b);
    if (!u) return false;
    if (isTranslated(u)) return true;
    if (u.kind === K.StringLiteral || u.kind === K.NoSubstitutionTemplateLiteral || u.kind === K.TemplateExpression) {
      return judge(u, staticValue(u), slotOf(u)) !== null && !ignoredLines.has(lineOf(u.getStart(sf)));
    }
    if (u.kind === K.ConditionalExpression) return isTextBranch(u.whenTrue) || isTextBranch(u.whenFalse);
    if (u.kind === K.BinaryExpression) {
      const op = u.operatorToken.kind;
      if (op === K.PlusToken) return plusLeaves(u).some(isTextBranch);
      if (op === K.BarBarToken || op === K.QuestionQuestionToken) return isTextBranch(u.left) || isTextBranch(u.right);
      if (op === K.AmpersandAmpersandToken) return isTextBranch(u.right);
    }
    return false;
  };

  // ----- the walk ------------------------------------------------------------------------------------------------
  const seenFonts = new Set();

  function visit(node) {
    // Types say nothing at run time.
    if (ts.isTypeNode(node) && node.kind !== K.ExpressionWithTypeArguments) return;
    if (node.kind === K.InterfaceDeclaration || node.kind === K.TypeAliasDeclaration) return;

    if (node.kind === K.ImportDeclaration) {
      // no-physical-sides: an I18nManager import (outside src/i18n, which the scope leaves out; DESIGN 5.2).
      const nb = node.importClause && node.importClause.namedBindings;
      if (nb && nb.kind === K.NamedImports) {
        for (const el of nb.elements) {
          if ((el.propertyName || el.name).text === 'I18nManager') report('no-physical-sides', el, MESSAGES.i18nManager);
        }
      }
      return;
    }
    if (node.kind === K.ExportDeclaration) return;

    // no-literal-text: every string literal, template literal and JSX text with letters, unless its place marks it
    // as not text (judge() and placeOf() above) or its line has an i18n-ignore comment.
    if (node.kind === K.StringLiteral || node.kind === K.NoSubstitutionTemplateLiteral || node.kind === K.TemplateExpression ||
      (node.kind === K.JsxText && !node.containsOnlyTriviaWhiteSpaces)) {
      const value = staticValue(node);
      if (hasLetters(value)) {
        const slot = slotOf(node);
        const shape = shapeOf(value);
        if (slot.kind !== 'module') {
          // The keys the code names (DESIGN 10.3): key-shaped literals, and the fixed part of a t() template.
          if (node.kind !== K.TemplateExpression && KEY_SHAPE.test(shape)) keys.push({ key: shape, pos: node.getStart(sf) });
          else if (node.kind === K.TemplateExpression && slot.kind === 'call-arg' && slot.index === 0 && isTCall(slot.node)) {
            keys.push({ key: node.head.text, pos: node.getStart(sf), dynamic: true });
          }
          const why = judge(node, value, slot);
          if (why) {
            let start = node.getStart(sf);
            let end = node.getEnd();
            if (node.kind === K.JsxText) {
              start = node.pos + (node.text.length - node.text.trimStart().length);
              end = node.end - (node.text.length - node.text.trimEnd().length);
            }
            if (!ignoredLines.has(lineOf(start))) report('no-literal-text', node, MESSAGES.literal, why, start, end);
          }
        }
      }
    }

    // no-plural-ternary: a conditional (or &&) whose test reads a number (a comparison with a number, a .length, a
    // count) and whose branches are texts or t() calls.
    if (node.kind === K.ConditionalExpression ||
      (node.kind === K.BinaryExpression && node.operatorToken.kind === K.AmpersandAmpersandToken)) {
      const test = node.kind === K.ConditionalExpression ? node.condition : node.left;
      const branches = node.kind === K.ConditionalExpression ? [node.whenTrue, node.whenFalse] : [node.right];
      if (readsNumber(test) && branches.some(isTextBranch)) report('no-plural-ternary', node, MESSAGES.plural);
    }

    // no-concat-text: a translated text joined with + (once per chain) ...
    if (node.kind === K.BinaryExpression && (node.operatorToken.kind === K.PlusToken || node.operatorToken.kind === K.PlusEqualsToken)) {
      let up = node.parent;
      while (up && up.kind === K.ParenthesizedExpression) up = up.parent;
      const top = !(up && up.kind === K.BinaryExpression && up.operatorToken.kind === K.PlusToken);
      if (top && plusLeaves(node).some(isTranslated)) report('no-concat-text', node, MESSAGES.plus);
    }
    // ... or inside a template literal ...
    if (node.kind === K.TemplateExpression && node.templateSpans.some((s) => isTranslated(s.expression))) {
      report('no-concat-text', node, MESSAGES.template);
    }
    // ... JSX children of one element that mix a t() result or an {expression} with letters or with another t(), and
    // Text runs side by side inside one Text ...
    if (node.kind === K.JsxElement || node.kind === K.JsxFragment) {
      const k = childKinds(node);
      const tag = node.kind === K.JsxElement ? elementTag(node) : '';
      const content = k.letters + k.punct + k.tcall + k.expr + k.runs + k.elements;
      const mixed =
        (k.tcall > 0 && (k.letters > 0 || k.punct > 0 || k.tcall > 1 || k.expr > 0 || k.runs > 0)) ||
        (k.expr > 0 && k.letters > 0) ||
        (TEXT_TAG.test(tag) && k.runs > 0 && content > 1);
      if (mixed) {
        const opening = node.kind === K.JsxElement ? node.openingElement : node.openingFragment;
        report('no-concat-text', node, MESSAGES.children, null, opening.getStart(sf), opening.getEnd());
      }
    }
    // ... .join() on an array that holds a t() result ...
    if (node.kind === K.CallExpression && node.expression.kind === K.PropertyAccessExpression &&
      node.expression.name.text === 'join' && holdsTranslated(node.expression.expression)) {
      report('no-concat-text', node, MESSAGES.join);
    }
    // ... and a t() result passed as an argument of t() or <T args>.
    if (isTCall(node)) {
      for (const arg of node.arguments.slice(1)) for (const inner of translatedInside(arg)) report('no-concat-text', inner, MESSAGES.nested);
    }
    if (node.kind === K.JsxAttribute && nameText(node.name) === 'args' && tagOf(node) === 'T' && node.initializer &&
      node.initializer.kind === K.JsxExpression) {
      for (const inner of translatedInside(node.initializer.expression)) report('no-concat-text', inner, MESSAGES.nested);
    }

    // no-top-level-t: t() outside any function.
    if (isTCall(node) && topLevel(node)) report('no-top-level-t', node, MESSAGES.topLevel);

    // no-physical-sides: left and right style keys (except in touch areas and insets, and status words), and textAlign
    // 'left' or 'right'; not in a file whose first line is `// voltrix: ltr-only, <reason>`.
    if ((node.kind === K.PropertyAssignment || node.kind === K.ShorthandPropertyAssignment) && !ltrOnly) {
      const name = nameText(node.name);
      if (name && Object.prototype.hasOwnProperty.call(LOGICAL, name) && !inNonStyleObject(node) &&
        !(node.kind === K.PropertyAssignment && wordValue(node.initializer))) {
        report('no-physical-sides', node.name, `Use ${LOGICAL[name]} instead of ${name}, so right-to-left languages flip it (DESIGN 5.3).`);
      }
      if (name === 'textAlign' && node.kind === K.PropertyAssignment) {
        for (const lit of sideValues(node.initializer)) {
          report('no-physical-sides', lit, `Use align('${lit.text === 'left' ? 'start' : 'end'}') instead of '${lit.text}' (DESIGN 5.3).`);
        }
      }
    }
    if (node.kind === K.PropertyAccessExpression && node.name.text === 'I18nManager') {
      report('no-physical-sides', node.name, MESSAGES.i18nManager);
    }
    // ... and `const { I18nManager } = require('react-native')`.
    if (node.kind === K.BindingElement && nameText(node.propertyName || node.name) === 'I18nManager' &&
      node.parent.parent.kind === K.VariableDeclaration && requiredModule(node.parent.parent.initializer) === 'react-native') {
      report('no-physical-sides', node, MESSAGES.i18nManager);
    }

    // no-static-fonts: Fonts.* (and Type.*, which applyScript rebuilds the same way) inside StyleSheet.create, under
    // any local name of StyleSheet.
    if (node.kind === K.CallExpression && node.expression.kind === K.PropertyAccessExpression &&
      isStyleSheet(node.expression.expression) && node.expression.name.text === 'create') {
      for (const arg of node.arguments) {
        (function find(n) {
          if ((n.kind === K.PropertyAccessExpression || n.kind === K.ElementAccessExpression) &&
            n.expression.kind === K.Identifier && (n.expression.text === 'Fonts' || n.expression.text === 'Type')) {
            if (!seenFonts.has(n)) {
              seenFonts.add(n);
              report('no-static-fonts', n, MESSAGES.fonts);
            }
            return;
          }
          ts.forEachChild(n, find);
        })(arg);
      }
    }

    if (node.kind === K.TemplateExpression) {
      for (const s of node.templateSpans) visit(s.expression);
      return;
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);

  findings.sort((a, b) => a.start - b.start || a.end - b.end || RULES.indexOf(a.rule) - RULES.indexOf(b.rule));
  return { findings, ignores, disables, keys, ltrOnly };
}

// Counts per rule, plus the i18n-ignore and eslint-disable comments (DESIGN 10.3).
const COUNTED = [...RULES, 'i18n-ignore', 'eslint-disable'];
function count(result) {
  const out = {};
  for (const r of COUNTED) out[r] = 0;
  for (const f of result.findings) out[f.rule]++;
  out['i18n-ignore'] = result.ignores.length;
  out['eslint-disable'] = result.disables.length;
  return out;
}

module.exports = {
  RULES,
  COUNTED,
  DESCRIPTIONS,
  MESSAGES,
  KEY_SHAPE,
  parse,
  walk,
  count,
  codeShaped,
  strongCode,
  decodeEntities,
  nameWords,
  isTextName,
};
