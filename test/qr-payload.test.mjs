import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFragment } from '../src/state/fragment.js';
import {
  buildQr,
  emptyQrFields,
  normalizeUrl,
  parseQr,
  qrCodeText,
  QR_KINDS,
} from '../src/state/qr-payload.js';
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


const fields = (f) => ({ ...emptyQrFields(), ...f });

describe('QR payloads', () => {
  it('builds the formats phone cameras act on', () => {
    assert.equal(buildQr('url', fields({ url: ' https://example.com/a ' })), 'https://example.com/a');
    assert.equal(buildQr('wifi', fields({ ssid: 'Guest', password: 'sunshine' })), 'WIFI:T:WPA;S:Guest;P:sunshine;;');
    assert.equal(buildQr('wifi', fields({ ssid: 'Cafe', password: 'ignored', security: 'nopass', hidden: true })), 'WIFI:T:nopass;S:Cafe;H:true;;');
    assert.equal(buildQr('tel', fields({ phone: '+1 (555) 123-4567' })), 'tel:+15551234567');
    assert.equal(buildQr('sms', fields({ phone: '555 123 4567', body: 'Found your dog: at the park' })), 'SMSTO:5551234567:Found your dog: at the park');
    assert.equal(buildQr('sms', fields({ phone: '5551234567' })), 'SMSTO:5551234567');
    assert.equal(buildQr('email', fields({ email: 'a@example.com', subject: 'Hi & bye', body: 'Line 1\nLine 2' })), 'mailto:a@example.com?subject=Hi%20%26%20bye&body=Line%201%0ALine%202');
    assert.equal(buildQr('geo', fields({ lat: '40.6892', lng: '-74.0445' })), 'geo:40.6892,-74.0445');
    assert.equal(buildQr('text', fields({ text: 'Table 4' })), 'Table 4');
  });

  it('escapes Wi-Fi syntax characters', () => {
    const payload = buildQr('wifi', fields({ ssid: 'a;b:c', password: 'p\\q,"r"' }));
    assert.equal(payload, 'WIFI:T:WPA;S:a\\;b\\:c;P:p\\\\q\\,\\"r\\";;');
    matchObject(parseQr(payload).fields, { ssid: 'a;b:c', password: 'p\\q,"r"' });
  });

  it('gives an empty payload when a required field is missing', () => {
    assert.equal(buildQr('wifi', fields({ password: 'x' })), '');
    assert.equal(buildQr('tel', fields({ phone: ' - ' })), '');
    assert.equal(buildQr('sms', fields({ body: 'hi' })), '');
    assert.equal(buildQr('email', fields({ subject: 'hi' })), '');
    assert.equal(buildQr('geo', fields({ lat: '91', lng: '0' })), '');
    assert.equal(buildQr('geo', fields({ lat: 'north', lng: '0' })), '');
    assert.equal(buildQr('text', fields({ text: '  ' })), '');
  });

  it('round-trips every kind', () => {
    const samples = {
      url: { url: 'https://example.com/?a=1&b=2' },
      wifi: { ssid: 'Home 5G', password: 'x;y', security: 'WEP', hidden: true },
      tel: { phone: '+15551234567' },
      sms: { phone: '+15551234567', body: 'Hello: there' },
      email: { email: 'a@example.com', subject: 'Lost cat', body: 'Seen at 5pm?' },
      geo: { lat: '-33.8568', lng: '151.2153' },
      text: { text: 'Hello there' },
    };
    for (const kind of QR_KINDS) {
      const f = fields(samples[kind]);
      const parsed = parseQr(buildQr(kind, f));
      assert.equal(parsed.kind, kind);
      assert.deepEqual(parsed.fields, f);
    }
  });

  it('reads other common spellings', () => {
    matchObject(parseQr('sms:+15551234567?body=Hi%20there'), { kind: 'sms', fields: { phone: '+15551234567', body: 'Hi there' } });
    matchObject(parseQr('sms:+15551234567&body=Hi'), { kind: 'sms', fields: { phone: '+15551234567&body=Hi' } });
    matchObject(parseQr('WIFI:S:Open;;'), { kind: 'wifi', fields: { ssid: 'Open', security: 'nopass' } });
    matchObject(parseQr('WIFI:S:Net;T:WPA;P:pw;;'), { kind: 'wifi', fields: { ssid: 'Net', password: 'pw', security: 'WPA' } });
    matchObject(parseQr('TEL:555'), { kind: 'tel', fields: { phone: '555' } });
  });

  it('falls back to a link or plain text', () => {
    matchObject(parseQr(''), { kind: 'url', fields: { url: '' } });
    assert.equal(parseQr('geo:999,0').kind, 'url');
    assert.equal(parseQr('example.com').kind, 'text');
    assert.equal(parseQr('Call me maybe').kind, 'text');
  });

  it('tidies hand-typed calls, emails and locations for the code', () => {
    assert.equal(qrCodeText('tel:+1 555 123 4567'), 'tel:+15551234567');
    assert.equal(qrCodeText('mailto:a@example.com?subject=Lost cat&body=Seen her'), 'mailto:a@example.com?subject=Lost%20cat&body=Seen%20her');
    assert.equal(qrCodeText('geo: 40.5, -74'), 'geo:40.5,-74');
    assert.equal(qrCodeText('WIFI:S:My Net;P:a b;;'), 'WIFI:S:My Net;P:a b;;');
    assert.equal(qrCodeText('SMSTO:555:hi there'), 'SMSTO:555:hi there');
    assert.equal(qrCodeText('https://example.com/a b'), 'https://example.com/a b');
  });

  it('reads the examples in the reference as the type they document', () => {
    const md = readFileSync(resolve(import.meta.dirname, '../docs/REFERENCE.md'), 'utf8');
    const section = md.slice(md.indexOf('## QR code'), md.indexOf('## Image'));
    const links = [...section.matchAll(/\]\(\{origin\}\/(#[^)]+)\)/g)].map((m) => parseFragment(m[1].replaceAll('{origin}', 'https://example.com')).params.qr);
    assert.deepEqual(links.map((qr) => parseQr(qr).kind), ['url', 'wifi', 'tel', 'sms', 'email', 'geo']);
    matchObject(parseQr(links[1]).fields, { ssid: 'Cafe Guest', password: 'latte;art', security: 'WPA' });
    matchObject(parseQr(links[4]).fields, { email: 'hello@example.com', subject: 'Question', body: 'Hi!' });
    const inline = [...section.matchAll(/`qr=([^`<]+)`/g)].map((m) => parseQr(parseFragment('#&qr=' + m[1]).params.qr));
    assert.deepEqual(inline.map((p) => p.kind), ['wifi', 'wifi', 'wifi', 'text']);
    matchObject(inline[2].fields, { ssid: 'Back Office', hidden: true });
  });
});

describe('typed links', () => {
  it('adds a scheme to a bare host and leaves everything else alone', () => {
    assert.equal(normalizeUrl('  example.com/menu  '), 'https://example.com/menu');
    assert.equal(normalizeUrl('bigwords.cn'), 'https://bigwords.cn');
    assert.equal(normalizeUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
    assert.equal(normalizeUrl('WIFI:T:WPA;S:Guest;;'), 'WIFI:T:WPA;S:Guest;;');
    assert.equal(normalizeUrl('mailto:a@example.com'), 'mailto:a@example.com');
    assert.equal(normalizeUrl('Table 4'), 'Table 4');
    assert.equal(normalizeUrl('   '), '');
  });
});
