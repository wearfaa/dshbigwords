import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatWall, MAX_WALL, noteWallStart, parseWall, wallElapsed, wallMarquee, wallShift } from '../src/wall.js';
import './helpers/storage.mjs';

describe('wall parameter', () => {
  it('reads a slice of a wall and writes it back', () => {
    assert.deepEqual(parseWall('2/3'), { slot: 2, total: 3 });
    assert.deepEqual(parseWall(' 2 / 3 '), { slot: 2, total: 3 });
    assert.equal(formatWall({ slot: 2, total: 3 }), '2/3');
    assert.deepEqual(parseWall(`${MAX_WALL}/${MAX_WALL}`), { slot: MAX_WALL, total: MAX_WALL });
  });

  it('refuses anything that is not a wall', () => {
    // A sign on its own is not a wall, so it keeps no wall parameter.
    assert.equal(parseWall('1/1'), null);
    assert.equal(parseWall(''), null);
    assert.equal(parseWall(undefined), null);
    assert.equal(parseWall('0/2'), null);
    assert.equal(parseWall('3/2'), null);
    assert.equal(parseWall('2/3/4'), null);
    assert.equal(parseWall('2.5/3'), null);
    assert.equal(parseWall('a/b'), null);
    assert.equal(parseWall(`${MAX_WALL + 1}/${MAX_WALL + 1}`), null);
  });
});

describe('wall geometry', () => {
  const box = 400;
  const pad = 0.05; // 5% of the box, the default padding
  const total = 3;
  // What one screen of this wall lays out, as display.ts works it out.
  const left = pad * box;
  const textW = box * total - 2 * pad * box;
  const areaW = box - 2 * left;
  const perScreen = textW / total;
  const shift = (slot) => wallShift(box, left, textW, left, areaW, { slot, total });

  it('offsets each screen by exactly one screen width', () => {
    assert.equal(shift(2) - shift(1), -box);
    assert.equal(shift(3) - shift(2), -box);
  });

  it('puts the text in the same place in the wall on every screen', () => {
    // Where the middle of the text lands, measured in the wall's own
    // coordinates rather than this screen's.
    const virtualCenter = (slot) => (slot - 1) * box + left + shift(slot) + areaW / 2;
    const center = left + textW / 2;
    for (const slot of [1, 2, 3]) assert.ok(Math.abs(virtualCenter(slot) - center) < 0.5 * 10 ** -6);
  });

  it('keeps the wall margins at the two outer edges', () => {
    // A block as wide as the wall's text area starts at the left margin and
    // ends at the right one.
    const virtualLeft = (slot) => (slot - 1) * box + left + shift(slot) + (areaW - textW) / 2;
    assert.ok(Math.abs(virtualLeft(1) - left) < 0.5 * 10 ** -6);
    assert.ok(Math.abs(virtualLeft(1) + textW - (left + textW)) < 0.5 * 10 ** -6);
    assert.ok(Math.abs(left + textW - (box * total - left)) < 0.5 * 10 ** -6);
  });

  it('sends a marquee across the whole wall, at one screen speed', () => {
    const m = wallMarquee(box, perScreen, 1000, total);
    assert.equal(m.from - m.to, 1000 + box * total);
    assert.ok(Math.abs(m.seconds - ((box * total + 1000) / perScreen) * 6) < 0.5 * 10 ** -6);
  });
});

describe('wall clock', () => {
  it('counts from the moment the wall started', () => {
    const realNow = Date.now;
    let now = 1_700_000_000_000;
    Date.now = () => now;
    try {
      noteWallStart();
      assert.equal(wallElapsed(), 0);
      now += 2500;
      assert.ok(Math.abs(wallElapsed() - 2.5) < 0.5 * 10 ** -3);
      // A second message restarts the wall, which is how a controller lines up
      // a screen that drifted.
      noteWallStart();
      assert.equal(wallElapsed(), 0);
    } finally {
      Date.now = realNow;
    }
  });

  it('is null on a screen that was never told about a wall', async () => {
    sessionStorage.clear();
    // A fresh evaluation of the module — the query string busts Node's ESM
    // cache — reads the empty store and never saw a wall start.
    const fresh = await import(new URL(`../src/wall.js?fresh=${Date.now()}`, import.meta.url).href);
    assert.equal(fresh.wallElapsed(), null);
  });
});
