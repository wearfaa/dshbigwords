import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { effectById, effectFragment } from '../src/simple/effects.js';
import {
  countdownActive,
  countdownTarget,
  defaultQuickExtras,
  extrasForLink,
  qrCodePayload,
  sanitizeQuickExtras,
  untilToIso,
} from '../src/simple/extras.js';
import { readQuickExtras, writeQuickExtras } from '../src/simple/quick-state.js';
import { parseFragment } from '../src/state/fragment.js';
// vitest's toMatchObject: recursive partial deep-equal (arrays and
// primitives compare whole, objects compare the listed keys only).
function matchObject(actual, expected, path = 'value') {
  if (expected !== null && typeof expected === 'object' && !Array.isArray(expected)) {
    assert.ok(actual !== null && typeof actual === 'object', `${path}: expected an object, got ${JSON.stringify(actual)}`);
    for (const key of Object.keys(expected)) matchObject(actual[key], expected[key], `${path}.${key}`);
  } else {
    assert.deepEqual(actual, expected);
  }
}

import './helpers/storage.mjs';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('composer extras', () => {
  it('starts with everything following the effect', () => {
    const extras = defaultQuickExtras();
    assert.deepEqual(extrasForLink(extras), {
      font: null,
      anim: null,
      speed: null,
      interval: null,
      timer: null,
      until: null,
    });
    assert.equal(countdownActive(extras.countdown), false);
    assert.equal(qrCodePayload(extras.qr), '');
  });

  it('overrides the effect font, motion, speed and slide pace', () => {
    const extras = defaultQuickExtras();
    extras.font = 2;
    extras.anim = 'pulse';
    extras.speed = 'fast';
    extras.interval = 8;
    const link = extrasForLink(extras);
    const state = parseFragment(effectFragment(effectById('ticker'), '一 || 二', null, undefined, link));
    assert.equal(state.params.font, '2');
    assert.equal(state.params.anim, 'pulse');
    assert.equal(state.params.speed, 'fast');
    assert.equal(state.params.interval, '8');
  });

  it('lets 静止 switch off an effect that moves', () => {
    const extras = defaultQuickExtras();
    extras.anim = 'none';
    const ticker = effectById('ticker');
    const kept = parseFragment(effectFragment(ticker, '你好', null, undefined, extrasForLink(defaultQuickExtras())));
    assert.equal(kept.params.anim, 'scroll');
    const still = parseFragment(effectFragment(ticker, '你好', null, undefined, extrasForLink(extras)));
    assert.equal(still.params.anim, undefined);
  });

  it('writes a timer, a deadline, and what happens at zero', () => {
    const extras = defaultQuickExtras();
    extras.countdown = { ...extras.countdown, mode: 'timer', timer: '90m', format: 'colon', zeroMode: 'message', zeroText: '开始' };
    assert.deepEqual(countdownTarget(extras.countdown), { until: null, timer: '1h30m' });
    const state = parseFragment(effectFragment(effectById('poster'), '还有 {countdown}', null, undefined, extrasForLink(extras)));
    assert.equal(state.params.timer, '1h30m');
    assert.equal(state.params.cdfmt, 'colon');
    assert.equal(state.params.zero, '开始');

    extras.countdown = { ...extras.countdown, mode: 'until', until: '2026-12-31T23:59', zeroMode: 'hide' };
    assert.equal(countdownTarget(extras.countdown).until, untilToIso('2026-12-31T23:59'));
    assert.match(countdownTarget(extras.countdown).until, /Z$/);
    const timed = parseFragment(effectFragment(effectById('poster'), '', null, undefined, extrasForLink(extras)));
    assert.equal(timed.message, '');
    assert.match(timed.params.until, /Z$/);
    assert.equal(timed.params.timer, undefined);
    assert.equal(timed.params.zero, 'hide');
  });

  it('treats an unusable timer or deadline as off', () => {
    const extras = defaultQuickExtras();
    extras.countdown = { ...extras.countdown, mode: 'timer', timer: 'soon' };
    assert.equal(countdownActive(extras.countdown), false);
    assert.deepEqual(countdownTarget(extras.countdown), { until: null, timer: null });
    extras.countdown = { ...extras.countdown, mode: 'until', until: '2026-12-31T23:59' };
    assert.equal(countdownActive(extras.countdown), true);
    extras.countdown = { ...extras.countdown, until: '2026-02-30T10:00' };
    assert.equal(countdownActive(extras.countdown), false);
  });

  it('builds the QR payload from a typed link or Wi-Fi fields', () => {
    const extras = defaultQuickExtras();
    extras.qr.fields.url = 'example.com/menu';
    extras.qr.pos = 'below';
    extras.qr.size = 35;
    assert.equal(qrCodePayload(extras.qr), 'https://example.com/menu');
    const linked = parseFragment(effectFragment(effectById('poster'), '扫码', null, undefined, extrasForLink(extras)));
    assert.equal(linked.params.qr, 'https://example.com/menu');
    assert.equal(linked.params.qrpos, 'below');
    assert.equal(linked.params.qrsize, '35');

    extras.qr.kind = 'wifi';
    extras.qr.fields.ssid = 'Cafe Guest';
    extras.qr.fields.password = 'latte;art';
    assert.equal(qrCodePayload(extras.qr), 'WIFI:T:WPA;S:Cafe Guest;P:latte\\;art;;');
    const joined = parseFragment(effectFragment(effectById('poster'), '', null, undefined, extrasForLink(extras)));
    assert.equal(joined.params.qr, 'WIFI:T:WPA;S:Cafe Guest;P:latte\\;art;;');

    extras.qr.kind = 'tel';
    extras.qr.fields.phone = '+86 138 0000 0000';
    assert.equal(qrCodePayload(extras.qr), 'tel:+8613800000000');
  });

  it('repairs a broken stored blob one field at a time', () => {
    const clean = sanitizeQuickExtras({
      font: 9,
      anim: 'draw',
      speed: 'warp',
      size: 200,
      interval: 0,
      countdown: { mode: 'timer', timer: '5m', zeroMode: 'nope', format: 'colon' },
      qr: { kind: 'wifi', fields: { ssid: 'Guest', security: 'nope', hidden: 'yes' }, pos: 'middle', size: 99 },
    });
    const base = defaultQuickExtras();
    assert.equal(clean.font, null);
    assert.equal(clean.anim, 'draw');
    assert.equal(clean.speed, null);
    assert.equal(clean.size, null);
    assert.equal(clean.interval, null);
    assert.deepEqual(clean.countdown, { ...base.countdown, mode: 'timer', timer: '5m', format: 'colon' });
    assert.equal(clean.qr.kind, 'wifi');
    matchObject(clean.qr.fields, { ssid: 'Guest', security: 'WPA', hidden: false });
    assert.equal(clean.qr.pos, 'below');
    assert.equal(clean.qr.size, 25);
    assert.deepEqual(sanitizeQuickExtras('nope'), base);
  });

  it('round-trips the stored extras', () => {
    assert.equal(readQuickExtras(), null);
    const extras = defaultQuickExtras();
    extras.font = 4;
    extras.anim = 'rainbow';
    extras.countdown = { ...extras.countdown, mode: 'timer', timer: '10m', zeroMode: 'hide' };
    extras.qr.kind = 'text';
    extras.qr.fields.text = '桌号 4';
    writeQuickExtras(extras);
    assert.deepEqual(readQuickExtras(), extras);
    localStorage.setItem('bw-quick-extras', 'not json');
    assert.equal(readQuickExtras(), null);
  });
});
