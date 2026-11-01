import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DISPLAY_GUARD_HASH } from '../scripts/lib/pages.mjs';

describe('Content-Security-Policy', () => {
  it('allows the inline display guard in index.html by its hash', () => {
    const caddyfile = readFileSync(resolve(import.meta.dirname, '../Caddyfile'), 'utf8');
    const scriptSrc = caddyfile.match(/script-src [^;"]*/)?.[0] ?? '';
    assert.ok((scriptSrc.split(' ')).includes(DISPLAY_GUARD_HASH));
  });
});
