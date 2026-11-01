import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { drawChipX, drawPlan, drawWinner } from '../src/render/draw.js';
import { drawFragment } from '../src/remote/protocol.js';
import { parseFragment } from '../src/state/fragment.js';

describe('lucky draw winner', () => {
  it('spreads consecutive seeds over every screen', () => {
    for (const total of [2, 3, 5, 20]) {
      const seen = new Set(new Array(total).fill(0).map((_, seed) => drawWinner(seed, total)));
      assert.equal(seen.size, total);
    }
  });

  it('is a valid slot for any seed', () => {
    for (const seed of [0, 1, 999999999, Number.MAX_SAFE_INTEGER]) {
      for (const total of [1, 2, 7]) {
        const w = drawWinner(seed, total);
        assert.ok((w) >= (1));
        assert.ok((w) <= (total));
      }
    }
  });

  it('lets a lone screen win by default', () => {
    assert.equal(drawWinner(5, 1), 1);
    assert.equal(drawWinner(5, 0), 1);
  });
});

describe('lucky draw flight', () => {
  const boxW = 400;
  it('starts parked at the left edge and rests exactly on the winner', () => {
    for (const total of [1, 2, 3, 6, 20]) {
      for (let seed = 0; seed < total; seed++) {
        const winner = drawWinner(seed, total);
        const plan = drawPlan(boxW, total, winner);
        assert.ok(Math.abs(drawChipX(plan, 0) - (plan.minX)) < 0.5 * 10 ** -(9));
        assert.ok(Math.abs(drawChipX(plan, plan.seconds) - ((winner - 0.5) * boxW)) < 0.5 * 10 ** -(9));
        assert.ok(Math.abs(drawChipX(plan, plan.seconds * 2) - ((winner - 0.5) * boxW)) < 0.5 * 10 ** -(9)); // stays at rest
      }
    }
  });

  it('never leaves the wall', () => {
    const plan = drawPlan(boxW, 4, 3);
    for (let i = 0; i <= 400; i++) {
      const x = drawChipX(plan, (i / 400) * plan.seconds);
      assert.ok((x) >= (plan.minX - 1e-9));
      assert.ok((x) <= (plan.maxX + 1e-9));
    }
  });

  it('accelerates from a crawl and decelerates into the stop', () => {
    const plan = drawPlan(boxW, 3, drawWinner(2, 3));
    const speed = (t) =>
      Math.abs(drawChipX(plan, t + 0.05) - drawChipX(plan, t - 0.05)) / 0.1;
    const early = speed(plan.seconds * 0.1);
    const middle = speed(plan.seconds * 0.5);
    const late = speed(plan.seconds * 0.95);
    assert.ok((middle) > (early * 5));
    assert.ok((middle) > (late * 5));
  });

  it('keeps the flight long enough to be worth watching', () => {
    assert.ok((drawPlan(boxW, 2, 1).seconds) >= (8));
    assert.ok((drawPlan(boxW, 20, 1).seconds) <= (24));
  });
});

describe('draw fragment', () => {
  it('numbers each screen and shares the seed and colours', () => {
    const state = parseFragment(drawFragment(2, 5, 48271));
    assert.equal(state.message, '**2**');
    assert.equal(state.params.anim, 'draw');
    assert.equal(state.params.draw, '48271');
    assert.equal(state.params.wall, '2/5');
    assert.equal(state.params.bg, '000000');
    assert.equal(state.params.fg, 'ffffff');
  });

  it('leaves a lone screen without a wall', () => {
    const state = parseFragment(drawFragment(1, 1, 7));
    assert.equal(state.params.wall, undefined);
  });

  it('carries the same seed to every screen of a wall', () => {
    const seeds = new Set([1, 2, 3].map((slot) => parseFragment(drawFragment(slot, 3, 99)).params.draw));
    assert.equal(seeds.size, 1);
  });
});
