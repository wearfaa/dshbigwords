// The landing's ticker chips are the hero demo's presets: each one must be a
// real <button> carrying its words and colors as data attributes, and the
// group must be exposed to readers (it used to be aria-hidden decoration).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { landingMarkup } from '../src/landing/landing-markup.js';

const html = landingMarkup('0.0.0-test');

describe('landing ticker chips', () => {
  it('renders every chip as a button with its words and colors', () => {
    const chips = [...html.matchAll(/<button type="button" class="lp-chip" data-text="([^"]*)" data-bg="([0-9a-f]{6})" data-fg="([0-9a-f]{6})" style="--cbg:#[0-9a-f]{6};--cfg:#[0-9a-f]{6}">/g)];
    assert.equal(chips.length, 12, `expected 12 chips, found ${chips.length}`);
    for (const [, text, bg, fg] of chips) {
      assert.ok(text.length > 0, 'a chip with no words');
      assert.notEqual(bg, fg, `chip "${text}" would be invisible`);
    }
  });

  it('carries the label that shows in the demo and the display link', () => {
    assert.ok(html.includes('<button type="button" class="lp-chip" data-text="ON AIR" data-bg="b00020" data-fg="ffffff" style="--cbg:#b00020;--cfg:#ffffff">ON AIR</button>'));
  });

  it('labels the ticker instead of hiding it', () => {
    assert.ok(html.includes('class="lp-ticker" role="group" aria-label="'));
    assert.ok(!html.includes('lp-ticker" aria-hidden'), 'the ticker must not be aria-hidden now that it is interactive');
  });
});
