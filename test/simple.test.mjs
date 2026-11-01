import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, effectById, effectFragment, effectHex, presentMessage } from '../src/simple/effects.js';
import { parseFragment } from '../src/state/fragment.js';

describe('simple effects', () => {
  it('keeps formatting markers out of the text a person edits', () => {
    const poster = effectById('poster');
    assert.equal(poster.sample.includes('*'), false);
    assert.equal(presentMessage(poster, '说大一点'), '**说大一点**');
    assert.equal(presentMessage(effectById('sign'), '12 号门\n请从这里进'), '# 12 号门\n请从这里进');
  });

  it('writes a chosen size into the viewer link and drops a size cap', () => {
    const ticker = effectById('ticker');
    const state = parseFragment(effectFragment({ ...ticker, params: { ...ticker.params, 'size-max': '20vh' } }, '你好', 12.34));
    assert.equal(state.message, '你好');
    assert.equal(state.params.size, '12.3vh');
    assert.equal(state.params['size-max'], undefined);
    assert.equal(state.params.anim, 'scroll');
    assert.equal(state.params.bg, '000000');
  });

  it('keeps an effect color until a person picks a different one', () => {
    const poster = effectById('poster');
    assert.equal(effectHex(poster, 'fg', true), 'ffd60a');
    const same = parseFragment(effectFragment(poster, '你好', null, { fg: null, bg: null }));
    assert.equal(same.params.fg, 'ffd60a');
    assert.equal(same.params.bg, '111111');
    const picked = parseFragment(effectFragment(poster, '你好', null, { fg: 'ffffff', bg: '0b3d91' }));
    assert.equal(picked.params.fg, 'ffffff');
    assert.equal(picked.params.bg, '0b3d91');
    const paced = parseFragment(effectFragment(poster, '你好', null, { pace: 1.25 }));
    assert.equal(paced.params.pace, '1.25');
  });

  it('uses a unique id for every effect', () => {
    assert.equal(new Set(EFFECTS.map((effect) => effect.id)).size, EFFECTS.length);
  });
});
