import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFragment, serializeFragment, safeDecode } from '../src/state/fragment.js';
import { MAX_TIMER, PARAM_ORDER, parsePad, formatPad, parseRatio, parseTimer, formatTimer, parseUntil, pruneDefaults, resolveSettings } from '../src/state/params.js';
import { parseSize, sizeToPx } from '../src/state/size.js';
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


describe('fragment', () => {
  it('splits message from params on the first unencoded &', () => {
    const s = parseFragment('#Hello%20World%26more&bg=000000&fg=ffffff&anim=pulse');
    assert.equal(s.message, 'Hello World&more');
    assert.deepEqual(s.params, { bg: '000000', fg: 'ffffff', anim: 'pulse' });
  });

  it('undoes a second round of percent-encoding', () => {
    const s = parseFragment('#Hello,%2520**world**!%257C%257C%257Bcountdown%257D&until=2026-10-06T18:15:00Z&bg=%2523000000');
    assert.equal(s.message, 'Hello, **world**!||{countdown}');
    assert.deepEqual(s.params, { until: '2026-10-06T18:15:00Z', bg: '#000000' });
  });

  it('keeps a literal %XX when the fragment is encoded once', () => {
    assert.equal(parseFragment('#50%25%20off%2520today').message, '50% off%20today');
    assert.equal(parseFragment('#100%25').message, '100%');
  });

  it('encodes trailing punctuation so linkifiers keep it in the link', () => {
    const f = serializeFragment({ message: 'Hello, **world**!', params: {} }, []);
    assert.equal(f, 'Hello,%20**world%2A%2A%21');
    assert.equal(serializeFragment({ message: 'Wait...', params: {} }, []), 'Wait%2E%2E%2E');
    assert.equal(serializeFragment({ message: 'Hi!', params: { size: '3' } }, ['size']), 'Hi!&size=3');
    assert.equal(parseFragment(f).message, 'Hello, **world**!');
  });

  it('handles a fragment with no message', () => {
    const s = parseFragment('#&bg=ff0000');
    assert.equal(s.message, '');
    assert.equal(s.params.bg, 'ff0000');
  });

  it('decodes newlines, percent signs and literal pipes', () => {
    assert.equal(parseFragment('a%0Ab%25c|d').message, 'a\nb%c|d');
  });

  it('survives malformed percent-encoding', () => {
    assert.equal(safeDecode('100%'), '100%');
    assert.equal(safeDecode('a%20b%zz'), 'a b%zz');
    assert.equal(safeDecode('%E2%82'), '%E2%82');
  });

  it('round-trips through serialize', () => {
    const state = { message: 'Hi & #1 100%\nnext || {countdown} \\* ok', params: { until: '2026-12-31T19:00:00', qr: 'https://x.dev/a?b=1&c=2', bg: '112233' } };
    const hash = serializeFragment(state, PARAM_ORDER);
    assert.ok((hash).includes('until=2026-12-31T19:00:00'));
    assert.equal(hash.startsWith('Hi%20%26%20%231%20100%25%0Anext%20%7C%7C%20%7Bcountdown%7D%20%5C*%20ok&bg=112233'), true);
    assert.deepEqual(parseFragment(hash), state);
  });
});

describe('params', () => {
  it('falls back to defaults on invalid values', () => {
    const s = resolveSettings({ message: '', params: { bg: 'red', font: '9', anim: 'spin', pad: '1,2,3', interval: '-2', until: '2026-02-30T10:00', wake: 'maybe' } });
    assert.equal(s.bg, null);
    assert.equal(s.font, 0);
    assert.equal(s.anim, 'none');
    assert.deepEqual(s.pad, [5, 5, 5, 5]);
    assert.equal(s.interval, 5);
    assert.equal(s.until, null);
    assert.equal(s.wake, true);
  });

  it('caps refresh and interval so browser timers never overflow', () => {
    const s = resolveSettings({ message: '', params: { refresh: '2147484', interval: '9999999999' } });
    assert.equal(s.refresh, 86400);
    assert.equal(s.interval, 86400);
    matchObject(resolveSettings({ message: '', params: { refresh: '30', interval: '86400' } }), { refresh: 30, interval: 86400 });
  });

  it('parses padding shorthand', () => {
    assert.deepEqual(parsePad('5'), [5, 5, 5, 5]);
    assert.deepEqual(parsePad('5,10'), [5, 10, 5, 10]);
    assert.deepEqual(parsePad('1,2,3,4'), [1, 2, 3, 4]);
    assert.equal(parsePad('1,2,3'), null);
    assert.equal(formatPad([5, 10, 5, 10]), '5,10');
    assert.equal(formatPad([3, 3, 3, 3]), '3');
  });

  it('parses ratios', () => {
    assert.deepEqual(parseRatio('16:9'), [16, 9]);
    assert.equal(parseRatio('0:9'), null);
    assert.equal(parseRatio('wide'), null);
  });

  it('parses until in local time', () => {
    const d = parseUntil('2026-12-31T23:59:00');
    assert.equal(d.getFullYear(), 2026);
    assert.equal(d.getHours(), 23);
    assert.equal(d.getMinutes(), 59);
    assert.equal(parseUntil('2026-12-31T23:59:00Z').toISOString(), '2026-12-31T23:59:00.000Z');
    assert.equal(parseUntil('nope'), null);
  });

  it('parses timer as seconds or d/h/m/s in any order', () => {
    assert.equal(parseTimer('14400'), 14400);
    assert.equal(parseTimer('4h'), 14400);
    assert.equal(parseTimer('1h30m'), 5400);
    assert.equal(parseTimer('30m1h'), 5400);
    assert.equal(parseTimer('3m2d5s9h'), 2 * 86400 + 9 * 3600 + 3 * 60 + 5);
    assert.equal(parseTimer('1d28h'), 52 * 3600);
    assert.equal(parseTimer('90M'), 5400);
    assert.equal(parseTimer('1h 30m'), 5400);
    assert.equal(parseTimer('1h1h'), 7200);
    assert.equal(parseTimer('1000d'), MAX_TIMER);
    for (const bad of ['', '0', '0h', 'h', '1.5h', '1x', '-5', '1h-2m', 'PT4H']) assert.equal(parseTimer(bad), null);
  });

  it('formats timer in whole units, largest first', () => {
    assert.equal(formatTimer(52 * 3600), '2d4h');
    assert.equal(formatTimer(5400), '1h30m');
    assert.equal(formatTimer(45), '45s');
    assert.equal(formatTimer(86401), '1d1s');
  });

  it('until and timer are mutually exclusive: the first in the URL wins', () => {
    const timerFirst = resolveSettings(parseFragment('#{countdown}&timer=4h&until=2027-01-01T00:00:00Z'));
    assert.equal(timerFirst.timer, 14400);
    assert.equal(timerFirst.until, null);
    const untilFirst = resolveSettings(parseFragment('#{countdown}&until=2027-01-01T00:00:00Z&timer=4h'));
    assert.equal(untilFirst.timer, null);
    assert.notEqual(untilFirst.until, null);
    // An empty value doesn't count as coming first.
    assert.equal(resolveSettings(parseFragment('#&until=&timer=5m')).timer, 300);
  });

  it('zero accepts freeze, hide or a message', () => {
    assert.deepEqual(resolveSettings({ message: '', params: { zero: 'hide' } }).zero, { kind: 'hide' });
    assert.deepEqual(resolveSettings({ message: '', params: { zero: 'Go!' } }).zero, { kind: 'message', message: 'Go!' });
  });

  it('qrsize is a percent from 10 to 50, defaulting to 25', () => {
    const qrsize = (v) => resolveSettings({ message: '', params: v === undefined ? {} : { qrsize: v } }).qrsize;
    assert.equal(qrsize(), 25);
    assert.equal(qrsize('40'), 40);
    assert.equal(qrsize('5'), 10);
    assert.equal(qrsize('90'), 50);
    assert.equal(qrsize('big'), 25);
  });

  it('prunes defaults', () => {
    assert.deepEqual(pruneDefaults({ bg: 'auto', fg: 'ffffff', pad: '5,5', anim: 'none', speed: 'fast', qr: '', qrsize: '25' }), { fg: 'ffffff', speed: 'fast' });
  });
});

describe('size', () => {
  it('parses px, vh, vw', () => {
    assert.deepEqual(parseSize('48'), { value: 48, unit: 'px' });
    assert.deepEqual(parseSize('5vh'), { value: 5, unit: 'vh' });
    assert.deepEqual(parseSize('8VW'), { value: 8, unit: 'vw' });
    assert.equal(parseSize('auto'), null);
    assert.equal(parseSize('0'), null);
    assert.equal(sizeToPx({ value: 10, unit: 'vh' }, 1000, 500), 50);
    assert.equal(sizeToPx({ value: 10, unit: 'vw' }, 1000, 500), 100);
  });
});
