// Bundles the plain-ESM source tree into ONE inline <script type="module">
// string, for the portable build (网站/): browsers refuse external module
// scripts from file://, so the double-click build carries everything inline,
// and every page carries the very same string (android/pack-www.mjs extracts
// it into one shared app.js — that invariant is not negotiable).
//
// The transform stays deliberately tiny because the source discipline is
// known: relative specifiers with .js extensions, named/default imports, no
// import.meta, no export *, no re-exports, no top-level await. Anything else
// throws at build time — a failed build beats a silently miscompiled one.
import { readFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';

/** import d from './x.js';  |  import d, { a as b } from './x.js'; */
const IMPORT_DEFAULT = /import\s+([\w$]+)\s*(?:,\s*\{([\s\S]*?)\})?\s*from\s*['"]([^'"]+)['"]\s*;?/g;
/** import { a, b as c } from './x.js'; (the clause may span lines) */
const IMPORT_NAMED = /import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g;
const SIDE_EFFECT_IMPORT = /import\s*['"]([^'"]+)['"]\s*;?/g;
const DYNAMIC_IMPORT = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
const EXPORT_DECL = /^export\s+(async\s+function\s+[\w$]+|function\s+[\w$]+|class\s+[\w$]+|const\s+[\w$]+|let\s+[\w$]+|var\s+[\w$]+)/gm;
const EXPORT_DEFAULT = /^export\s+default\b\s*/m;
const LEFTOVER = /^\s*(?:import|export)\b/m;

const idOf = (specifier, fromId) => {
  const id = normalize(join(dirname(fromId), specifier)).split(sep).join('/');
  return id.replace(/^\.\//, '');
};

const namedToDestructure = (clause) => {
  const names = clause
    .replace(/^\{|\}$/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^([\w$]+)\s+as\s+([\w$]+)$/);
      return m ? `${m[1]}: ${m[2]}` : s;
    });
  return names.join(', ');
};

/** Transform one module's source into a registered factory. Throws on any
    syntax the transform does not knowingly support. */
export function transformModule(source, id) {
  if (/import\.meta/.test(source)) {
    throw new Error(`${id}: import.meta is not supported in the inline bundle (no bundler to rewrite it)`);
  }
  const requires = [];
  let text = source;

  // Static imports become require-destructuring at the very spot, preserving
  // evaluation order (dependencies run before the importing body).
  text = text.replace(IMPORT_DEFAULT, (full, defName, namedClause, specifier) => {
    if (!specifier.startsWith('.')) throw new Error(`${id}: bare specifier '${specifier}' is not supported`);
    requires.push(specifier);
    const target = JSON.stringify(idOf(specifier, id));
    const named = namedClause ? ` const { ${namedToDestructure(namedClause)} } = __bw.req(${target});` : '';
    return `const { default: ${defName} } = __bw.req(${target});${named}`;
  });
  text = text.replace(IMPORT_NAMED, (full, namedClause, specifier) => {
    if (!specifier.startsWith('.')) throw new Error(`${id}: bare specifier '${specifier}' is not supported`);
    requires.push(specifier);
    return `const { ${namedToDestructure(namedClause)} } = __bw.req(${JSON.stringify(idOf(specifier, id))});`;
  });
  text = text.replace(SIDE_EFFECT_IMPORT, (full, specifier) => {
    if (specifier.endsWith('.css')) throw new Error(`${id}: css import survived into the bundle source`);
    if (!specifier.startsWith('.')) throw new Error(`${id}: bare specifier '${specifier}' is not supported`);
    requires.push(specifier);
    return `__bw.req(${JSON.stringify(idOf(specifier, id))});`;
  });
  // Dynamic imports stay lazy: the camera path (jsQR) must not execute until
  // a scan actually starts.
  text = text.replace(DYNAMIC_IMPORT, (full, specifier) => {
    if (!specifier.startsWith('.')) throw new Error(`${id}: bare dynamic import '${specifier}'`);
    requires.push(specifier);
    return `Promise.resolve().then(() => __bw.req(${JSON.stringify(idOf(specifier, id))}))`;
  });

  const exported = [];
  text = text.replace(EXPORT_DECL, (full, decl) => {
    exported.push(decl.replace(/^(?:async\s+function|function|class|const|let|var)\s+/, ''));
    return decl;
  });
  if (EXPORT_DEFAULT.test(text)) {
    text = text.replace(EXPORT_DEFAULT, 'const __bw_default =');
    exported.push('default');
  }

  if (LEFTOVER.test(text)) {
    const line = text.split('\n').find((l) => LEFTOVER.test(l));
    throw new Error(`${id}: unsupported import/export syntax survived the transform: ${line?.trim()}`);
  }

  const names = exported.map((name) => (name === 'default' ? 'default: __bw_default' : name));
  const ret = names.length ? `\nreturn { ${names.join(', ')} };` : '';
  return { code: `__bw.def(${JSON.stringify(id)}, function (__bw) {\n${text}${ret}\n});\n`, requires };
}

const RUNTIME = `var __bw = { defs: {}, cache: {} };
__bw.def = function (id, factory) { __bw.defs[id] = factory; };
__bw.req = function (id) {
  var cache = __bw.cache;
  if (id in cache) return cache[id];
  var factory = __bw.defs[id];
  if (!factory) throw new Error('module missing: ' + id);
  cache[id] = {};
  Object.assign(cache[id], factory(__bw) || {});
  return cache[id];
};
`;

/**
 * Build the single inline module from the entry's import graph. `overrides`
 * replaces whole modules (id → exports object) — the portable build uses it
 * for build-mode constants and a baked broker URL. Returns the script body
 * (without tags) and the module ids, in graph order.
 */
export function buildInlineBundle(srcDir, entry, overrides = {}) {
  const modules = new Map(); // id → transformed
  const queue = [entry];
  while (queue.length) {
    const id = queue.shift();
    if (modules.has(id)) continue;
    let source;
    try {
      source = readFileSync(join(srcDir, ...id.split('/')), 'utf8');
    } catch {
      throw new Error(`inline bundle: module not found: ${id}`);
    }
    const transformed = transformModule(source, id);
    modules.set(id, transformed);
    queue.push(...transformed.requires.map((spec) => idOf(spec, id)));
  }
  let code = RUNTIME;
  for (const [id, m] of modules) code += `\n${m.code}`;
  for (const [id, exports] of Object.entries(overrides)) {
    code += `\n__bw.cache[${JSON.stringify(id)}] = ${JSON.stringify(exports)};\n`;
  }
  code += `\n__bw.req(${JSON.stringify(entry)});\n`;
  // Only string literals and comments can contain this sequence; escaping it
  // keeps the inline module from terminating its own <script> tag.
  return { code: code.replace(/<\/script/gi, '<\\/script'), modules: [...modules.keys()] };
}
