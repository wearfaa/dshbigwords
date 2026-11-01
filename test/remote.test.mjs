import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFragment } from '../src/state/fragment.js';
import { buildConnect, buildPublish, readPackets } from '../src/remote/mqtt.js';
import { deviceId, inAppShell } from '../src/remote/device-id.js';
import { movePlayer, removePlayer, upsertPlayer } from '../src/remote/roster.js';
import {
  blackFragment,
  commandWall,
  decodeCommand,
  decodeInfo,
  encodeCommand,
  encodeInfo,
  formatPlayerId,
  isBrokerUrl,
  isPlayerId,
  parsePairing,
  playerInfoTopic,
  playerTopic,
  wallFragment,
} from '../src/remote/protocol.js';
import { MQTT_PASSWORD, MQTT_USERNAME } from '../src/remote/local_settings.js';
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

const ID = '0123456789abcdef';
const OTHER = 'fedcba9876543210';
const THIRD = '0011223344556677';

describe('player pairing', () => {
  it('accepts a bare id or a qr payload', () => {
    assert.deepEqual(parsePairing(`  ${ID}  `), { id: ID, broker: 'wss://mqtt.mdview.cn/mqtt' });
    assert.deepEqual(parsePairing('0123 4567 89AB cdef'), { id: ID, broker: 'wss://mqtt.mdview.cn/mqtt' });
    assert.deepEqual(parsePairing(JSON.stringify({ k: 'bw', v: 1, id: ID, url: 'wss://example.test/mqtt' })), {
      id: ID,
      broker: 'wss://example.test/mqtt',
    });
    assert.equal(parsePairing(JSON.stringify({ k: 'bw', v: 1, id: ID, url: 'https://example.test/mqtt' })), null);
    assert.equal(parsePairing('not-a-code'), null);
    assert.equal(parsePairing(JSON.stringify({ k: 'other', v: 1, id: ID, url: 'wss://example.test/mqtt' })), null);
  });

  it('encodes a display fragment and rejects a bad command', () => {
    assert.equal(decodeCommand(encodeCommand('你好&bg=111')), '你好&bg=111');
    assert.equal(decodeCommand('{"v":1,"fragment":""}'), null);
    assert.equal(decodeCommand(`{"v":1,"fragment":"${'x'.repeat(4001)}"}`), null);
    assert.equal(decodeCommand('{"v":1,"fragment":"a\\u0000b"}'), null);
    assert.equal(decodeCommand('{"v":2,"fragment":"hi"}'), null);
    assert.equal(playerTopic(ID), `bw/v1/${ID}/play`);
    assert.equal(playerInfoTopic(ID), `bw/v1/${ID}/info`);
    assert.equal(formatPlayerId(ID), '0123 4567 89ab cdef');
    assert.equal(isBrokerUrl('ws://127.0.0.1:1883/mqtt'), true);
  });

  it('round-trips a screen number and rejects a bad one', () => {
    assert.deepEqual(decodeInfo(encodeInfo({ slot: 2, total: 3 })), { slot: 2, total: 3 });
    // An empty payload is the tombstone that clears a removed screen's number.
    assert.equal(decodeInfo(''), null);
    assert.equal(decodeInfo(JSON.stringify({ v: 1, slot: 0, total: 3 })), null);
    assert.equal(decodeInfo(JSON.stringify({ v: 1, slot: 4, total: 3 })), null);
    assert.equal(decodeInfo(JSON.stringify({ v: 1, slot: 1.5, total: 3 })), null);
    assert.equal(decodeInfo(JSON.stringify({ v: 2, slot: 1, total: 3 })), null);
  });

  it('gives each screen of a wall its own slice of the sign', () => {
    const first = wallFragment('HELLO&anim=scroll&bg=111', 1, 3);
    const second = wallFragment('HELLO&anim=scroll&bg=111', 2, 3);
    assert.deepEqual(commandWall(first), { slot: 1, total: 3 });
    assert.deepEqual(commandWall(second), { slot: 2, total: 3 });
    // The message and the other settings are untouched, and the slice is
    // written back in the fragment's own key order.
    assert.equal(first, 'HELLO&bg=111&anim=scroll&wall=1/3');
    assert.equal(second, 'HELLO&bg=111&anim=scroll&wall=2/3');
    // A message with spaces and Chinese survives the trip.
    assert.deepEqual(commandWall(wallFragment('你好 世界&bg=111', 3, 3)), { slot: 3, total: 3 });
    // A sign on its own is not a wall, and a bad slice changes nothing.
    assert.equal(commandWall('HELLO&wall=1/1'), null);
    assert.equal(commandWall('HELLO'), null);
    assert.equal(wallFragment('HELLO&bg=111', 2, 1), 'HELLO&bg=111');
    assert.equal(wallFragment('HELLO&bg=111', 4, 3), 'HELLO&bg=111');
  });
});

describe('the waiting screen', () => {
  it('is black and empty, ready for the next command', () => {
    const seen = parseFragment(blackFragment());
    assert.equal(seen.message, '');
    assert.equal(seen.params.bg, '000000');
  });
});

describe('browser player ids', () => {
  it('gives each page its own id, keeping one across reloads', () => {
    localStorage.clear();
    sessionStorage.clear();
    // A page from before the per-page upgrade keeps the id it was paired
    // with, and frees the old per-browser copy so other pages fork their own.
    localStorage.setItem('bw-device-id', ID);
    assert.equal(deviceId(), ID);
    assert.equal(localStorage.getItem('bw-device-id'), null);
    assert.equal(sessionStorage.getItem('bw-device-id'), ID);
    // The same page, reloaded: the id survives.
    assert.equal(deviceId(), ID);
    // A page opened later of the same browser starts fresh.
    sessionStorage.clear();
    const fresh = deviceId();
    assert.equal(isPlayerId(fresh), true);
    assert.notEqual(fresh, ID);
    assert.equal(isPlayerId(deviceId()), true);
  });

  it('knows the app shell, and lets its id win over the page store', () => {
    assert.equal(inAppShell(), false);
    const host = window;
    sessionStorage.setItem('bw-device-id', OTHER);
    host.BigwordsAndroid = { getDeviceId: () => ID };
    try {
      // Inside the app the button that needs a browser Fullscreen API hides itself.
      assert.equal(inAppShell(), true);
      // The device's own id wins over anything the page stored.
      assert.equal(deviceId(), ID);
    } finally {
      delete host.BigwordsAndroid;
      sessionStorage.removeItem('bw-device-id');
    }
    assert.equal(inAppShell(), false);
  });
});

describe('player roster', () => {
  it('numbers screens in the order they were added', () => {
    localStorage.clear();
    assert.deepEqual(upsertPlayer({ id: ID, broker: 'wss://a.test/mqtt' }).map((p) => p.slot), [1]);
    assert.deepEqual(upsertPlayer({ id: OTHER, broker: 'wss://a.test/mqtt' }).map((p) => p.slot), [1, 2]);
    assert.deepEqual(upsertPlayer({ id: THIRD, broker: 'wss://a.test/mqtt' }).map((p) => p.slot), [1, 2, 3]);
    // Re-adding a known screen keeps its place instead of making a duplicate.
    assert.deepEqual(upsertPlayer({ id: ID, broker: 'wss://a.test/mqtt' }).map((p) => p.id), [ID, OTHER, THIRD]);
  });

  it('renumbers after a move or a removal', () => {
    localStorage.clear();
    for (const id of [ID, OTHER, THIRD]) upsertPlayer({ id, broker: 'wss://a.test/mqtt' });
    assert.deepEqual(movePlayer(THIRD, -1).map((p) => `${p.slot}:${p.id}`), [`1:${ID}`, `2:${THIRD}`, `3:${OTHER}`]);
    assert.deepEqual(movePlayer(ID, -1).map((p) => p.id), [ID, THIRD, OTHER]);
    assert.deepEqual(removePlayer(THIRD).map((p) => `${p.slot}:${p.id}`), [`1:${ID}`, `2:${OTHER}`]);
  });
});

describe('mqtt packets', () => {
  it('reads a connack and a qos 0 publish', () => {
    const connack = readPackets(Uint8Array.from([0x20, 0x02, 0x00, 0x00]));
    assert.deepEqual(connack.packets, [{ kind: 'connack', returnCode: 0 }]);
    assert.equal((connack.rest).length, 0);

    const published = buildPublish('bw/v1/x/play', '{"v":1}');
    const parsed = readPackets(published);
    matchObject(parsed.packets[0], { kind: 'publish', topic: 'bw/v1/x/play', payload: '{"v":1}' });
    // The retain bit is set for the numbering topic, so a screen that connects later still gets it.
    assert.equal(buildPublish('bw/v1/x/info', '{}', true)[0], 0x31);
    assert.equal(buildPublish('bw/v1/x/info', '{}')[0], 0x30);

    const split = readPackets(published.subarray(0, 3));
    assert.equal((split.packets).length, 0);
    assert.equal((split.rest).length, 3);
    const rest = new Uint8Array(split.rest.length + published.length - 3);
    rest.set(split.rest, 0);
    rest.set(published.subarray(3), split.rest.length);
    assert.equal(readPackets(rest).packets[0]?.kind, 'publish');
  });

  it('starts a clean mqtt 3.1.1 session with credentials', () => {
    const packet = buildConnect('p0123456789abcdef', 30);
    assert.equal(packet[0], 0x10);
    assert.equal(packet[8], 0x04); // mqtt 3.1.1
    assert.equal(packet[9], 0xc2); // clean session + username + password flags
    const text = new TextDecoder().decode(packet);
    assert.ok((text).includes('MQTT'));
    assert.ok((text).includes('p0123456789abcdef'));
    assert.ok((text).includes(MQTT_USERNAME));
    assert.ok((text).includes(MQTT_PASSWORD));
  });
});
