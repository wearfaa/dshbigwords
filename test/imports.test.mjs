// Static checks over the real source tree that the inline bundler's small
// transform depends on: every module parses, every relative specifier
// resolves to a file that exists, nothing uses import.meta or css imports,
// and the full graph from main.js bundles. A discipline break anywhere fails
// here first — at build time — instead of inside the portable site.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
import { buildInlineBundle, transformModule } from '../scripts/lib/inline-graph.mjs';

const SRC = join(import.meta.dirname, '..', 'src');

function walkJs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walkJs(p));
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

const files = walkJs(SRC).map((p) => ({ id: p.slice(SRC.length + 1).split(sep).join('/'), source: readFileSync(p, 'utf8') }));

describe('inline-bundle source discipline', () => {
  it('covers a non-empty source tree', () => {
    assert.ok(files.length > 50, `expected the whole tree, found ${files.length}`);
  });

  it('has no import.meta and no css imports anywhere', () => {
    for (const { id, source } of files) {
      assert.ok(!/import\.meta/.test(source), `${id}: import.meta cannot be inlined`);
      assert.ok(!/['"]\.?[^'"]*\.css['"]/.test(source.replace(/\/\*[\s\S]*?\*\//g, '')) || !/import\s+['"][^'"]+\.css['"]/.test(source), `${id}: css imports are build-time only`);
    }
  });

  it('transforms every module and resolves every specifier to a real file', () => {
    for (const { id, source } of files) {
      const { requires } = transformModule(source, id);
      for (const spec of requires) {
        const target = normalize(join(dirname(id), spec)).split(sep).join('/');
        assert.ok(
          existsSync(join(SRC, ...target.split('/'))) && statSync(join(SRC, ...target.split('/'))).isFile(),
          `${id}: specifier '${spec}' does not resolve`,
        );
      }
    }
  });

  it('bundles the whole graph from main.js, lazily including the camera decoder', () => {
    const bundle = buildInlineBundle(SRC, 'main.js', { 'build-mode.js': { PORTABLE: true, ASSET_BASE: './' } });
    for (const expected of ['main.js', 'paths.js', 'render/display.js', 'remote/console.js', 'vendor/jsqr.js', 'render/font-manifest.js']) {
      assert.ok(bundle.modules.includes(expected), `missing from bundle: ${expected}`);
    }
    assert.ok(!/^\s*import[\s{'"]/.test(bundle.code), 'bundle still contains import statements');
    assert.ok(!/^\s*export\s/.test(bundle.code), 'bundle still contains export statements');
  });
});
