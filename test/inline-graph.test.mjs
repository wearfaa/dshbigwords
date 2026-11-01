// Unit tests for the portable inline bundler (scripts/lib/inline-graph.mjs).
// The transform is deliberately small and loud: these fixtures pin down the
// semantics it must keep — evaluation order, aliasing, default interop, lazy
// dynamic imports, overrides, </script escaping — so a regression in the
// regexes fails here instead of inside a double-clicked 网站/ folder.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildInlineBundle, transformModule } from '../scripts/lib/inline-graph.mjs';

const DIR = join(import.meta.dirname, 'fixtures', 'inline');

function fixture(files) {
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  for (const [name, source] of Object.entries(files)) writeFileSync(join(DIR, name), source);
}

async function evalBundle(bundle, overridesGlobally = {}) {
  const run = new Function(
    `${overridesGlobally.prelude ?? ''}${bundle.code};return __bw;`,
  )();
  return run;
}

describe('inline-graph transform', () => {
  it('runs the graph in dependency order with named, aliased and default imports', async () => {
    fixture({
      'a.js': `import { x, y as z } from './b.js';
import d from './d.js';
export const sum = x + z + d.v;
export function twice(n) { return n * 2; }
export class Box { get() { return d.v; } }
`,
      'b.js': `import {
  c,
} from './c.js';
export const x = c + 1;
export const y = 10;
`,
      'c.js': 'export const c = 5;\n',
      'd.js': 'export default { v: 2 };\n',
    });
    const bundle = buildInlineBundle(DIR, 'a.js');
    const __bw = await evalBundle(bundle);
    const a = __bw.req('a.js');
    assert.equal(a.sum, 5 + 1 + 10 + 2);
    assert.equal(a.twice(21), 42);
    assert.ok(new a.Box().get() === 2);
  });

  it('keeps dynamic imports lazy — the module runs only when awaited', async () => {
    fixture({
      'a.js': `export const later = () => import('./lazy.js');
export const ranAtBoot = globalThis.__lazyRan === true;
`,
      'lazy.js': 'globalThis.__lazyRan = true;\nexport const tag = "lazy";\n',
    });
    const bundle = buildInlineBundle(DIR, 'a.js');
    const __bw = await evalBundle(bundle);
    const a = __bw.req('a.js');
    assert.equal(a.ranAtBoot, false, 'dynamic import must not execute at bundle time');
    const lazy = await a.later();
    assert.equal(lazy.tag, 'lazy');
  });

  it('evaluates dependencies before the importer body', async () => {
    fixture({
      'a.js': `import './b.js';
globalThis.__order.push('a');
`,
      'b.js': `import './c.js';
globalThis.__order.push('b');
`,
      'c.js': "globalThis.__order = ['c'];\n",
    });
    const bundle = buildInlineBundle(DIR, 'a.js');
    await evalBundle(bundle, { prelude: 'globalThis.__order = [];' });
    assert.deepEqual(globalThis.__order, ['c', 'b', 'a']);
  });

  it('replaces whole modules through overrides (build-mode constants)', async () => {
    fixture({
      'a.js': "import { P } from './mode.js';\nexport const portable = P;\n",
      'mode.js': 'export const P = false;\n',
    });
    const bundle = buildInlineBundle(DIR, 'a.js', { 'mode.js': { P: true } });
    const __bw = await evalBundle(bundle);
    assert.equal(__bw.req('a.js').portable, true);
  });

  it('escapes </script so the inline module cannot end its own tag', () => {
    fixture({ 'a.js': 'export const s = "</script><b>pwn</b>";\n' });
    const bundle = buildInlineBundle(DIR, 'a.js');
    assert.ok(!bundle.code.includes('</script'));
    assert.ok(bundle.code.includes('<\\/script'));
  });

  it('emits no import/export statements in the bundle body', () => {
    fixture({
      'a.js': "import { u } from './b.js';\nexport const q = u;\n",
      'b.js': 'export const u = 1;\n',
    });
    const bundle = buildInlineBundle(DIR, 'a.js');
    assert.ok(!/^\s*import[\s{'"]/.test(bundle.code.replace(/^var __bw[\s\S]*?^};$/m, '')));
    assert.ok(!/^\s*export\s/.test(bundle.code));
  });

  it('throws loudly on bare specifiers, css imports, re-exports and import.meta', () => {
    assert.throws(() => transformModule("import { x } from 'npm-pkg';\n", 'a.js'), /bare specifier/);
    assert.throws(() => transformModule("import './x.css';\n", 'a.js'), /css import/);
    assert.throws(() => transformModule("export { x } from './b.js';\n", 'a.js'), /unsupported/);
    assert.throws(() => transformModule("export * from './b.js';\n", 'a.js'), /unsupported/);
    assert.throws(() => transformModule('console.log(import.meta.url);\n', 'a.js'), /import\.meta/);
  });
});
