import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildConnect, readPackets } from '../src/remote/mqtt.js';
import { DEFAULT_BROKER, MAX_SLOTS } from '../src/remote/protocol.js';
import { MQTT_PASSWORD } from '../src/remote/local_settings.js';
import {
  clearJoin,
  clearStaged,
  decodeJoin,
  encodeJoin,
  formatRoomCode,
  isRoomCode,
  makeRoomCode,
  orderedMembers,
  parseRoomInput,
  readHostRoom,
  readJoin,
  readStaged,
  roomJoinFilter,
  roomJoinTopic,
  roomPlayTopic,
  roomQrText,
  stageFragment,
  writeHostRoom,
  writeJoin,
} from '../src/remote/room.js';
import './helpers/storage.mjs';

const ROOM = '482913';
const ID = '0123456789abcdef';
const OTHER = 'fedcba9876543210';

describe('room codes', () => {
  it('makes and reads six digits, and groups them for reading aloud', () => {
    for (let i = 0; i < 20; i++) assert.equal(isRoomCode(makeRoomCode()), true);
    assert.notEqual(makeRoomCode(), makeRoomCode());
    assert.equal(isRoomCode('48291'), false);
    assert.equal(isRoomCode('4829134'), false);
    assert.equal(isRoomCode('48291a'), false);
    assert.equal(formatRoomCode(ROOM), '482 913');
  });

  it('names the room topics and the qr text', () => {
    assert.equal(roomPlayTopic(ROOM), 'bw/v1/r/482913/play');
    assert.equal(roomJoinTopic(ROOM, ID), 'bw/v1/r/482913/j/0123456789abcdef');
    assert.equal(roomJoinFilter(ROOM), 'bw/v1/r/482913/j/+');
    assert.equal(roomQrText(ROOM), JSON.stringify({ k: 'bwr', v: 1, room: ROOM, url: DEFAULT_BROKER }));
  });
});

describe('join announcements', () => {
  it('round-trips an announcement and rejects a bad one', () => {
    assert.deepEqual(decodeJoin(encodeJoin(ID, 1718333000000)), { id: ID, t: 1718333000000 });
    // An empty payload is the tombstone a departure leaves behind.
    assert.equal(decodeJoin(''), null);
    assert.equal(decodeJoin(JSON.stringify({ v: 2, id: ID, t: 1 })), null);
    assert.equal(decodeJoin(JSON.stringify({ v: 1, id: 'not-an-id', t: 1 })), null);
    assert.equal(decodeJoin(JSON.stringify({ v: 1, id: ID, t: 1.5 })), null);
    assert.equal(decodeJoin(JSON.stringify({ v: 1, id: ID, t: 0 })), null);
    assert.equal(decodeJoin('not-json'), null);
  });

  it('numbers the room in join order and stops at the cap', () => {
    const times = new Map([
      [ID, 30],
      [OTHER, 10],
    ]);
    assert.deepEqual(orderedMembers(times), [
      { id: OTHER, t: 10, slot: 1 },
      { id: ID, t: 30, slot: 2 },
    ]);
    // Same moment: the id breaks the tie, so the order is stable everywhere.
    const tie = new Map([
      [OTHER, 10],
      [ID, 10],
    ]);
    assert.deepEqual(orderedMembers(tie).map((m) => m.id), [ID, OTHER]);
    const many = new Map();
    for (let i = 0; i < MAX_SLOTS + 5; i++) many.set(`${i}`.padStart(16, '0'), i);
    const members = orderedMembers(many);
    assert.equal((members).length, MAX_SLOTS);
    assert.equal(members[MAX_SLOTS - 1]?.slot, MAX_SLOTS);
  });
});

describe('room input', () => {
  it('accepts a bare code, a join URL, and the qr payload', () => {
    assert.deepEqual(parseRoomInput('  482 913 '), { ok: true, room: ROOM, broker: DEFAULT_BROKER });
    assert.deepEqual(parseRoomInput('482-913'), { ok: true, room: ROOM, broker: DEFAULT_BROKER });
    assert.deepEqual(parseRoomInput('https://bigwords.cn/?role=join&room=482913'), { ok: true, room: ROOM, broker: DEFAULT_BROKER });
    assert.deepEqual(parseRoomInput(roomQrText(ROOM, 'wss://example.test/mqtt')), { ok: true, room: ROOM, broker: 'wss://example.test/mqtt' });
  });

  it('tells a player pairing apart from a room code', () => {
    assert.deepEqual(parseRoomInput(ID), { ok: false, reason: 'player-code' });
    assert.deepEqual(parseRoomInput('0123 4567 89ab cdef'), { ok: false, reason: 'player-code' });
    assert.deepEqual(parseRoomInput(JSON.stringify({ k: 'bw', v: 1, id: ID, url: DEFAULT_BROKER })), { ok: false, reason: 'player-code' });
  });

  it('rejects anything that is not a room', () => {
    assert.deepEqual(parseRoomInput('not-a-code'), { ok: false, reason: 'bad' });
    assert.deepEqual(parseRoomInput('48291'), { ok: false, reason: 'bad' });
    assert.deepEqual(parseRoomInput('https://example.test/'), { ok: false, reason: 'bad' });
    assert.deepEqual(parseRoomInput('https://example.test/?room=abc'), { ok: false, reason: 'bad' });
    assert.deepEqual(parseRoomInput(JSON.stringify({ k: 'bwr', v: 1, room: '48291', url: DEFAULT_BROKER })), { ok: false, reason: 'bad' });
    assert.deepEqual(parseRoomInput(JSON.stringify({ k: 'bwr', v: 1, room: ROOM, url: 'https://example.test/mqtt' })), { ok: false, reason: 'bad' });
  });
});

describe('room storage', () => {
  it('stages a fragment for the host and guards what it reads back', () => {
    localStorage.clear();
    assert.equal(readStaged(), null);
    stageFragment('你好&bg=111');
    assert.equal(readStaged()?.fragment, '你好&bg=111');
    localStorage.setItem('bw-staged', JSON.stringify({ fragment: 'x'.repeat(4001), t: 1 }));
    assert.equal(readStaged(), null);
    localStorage.setItem('bw-staged', JSON.stringify({ fragment: '你好', t: 'soon' }));
    assert.equal(readStaged(), null);
    clearStaged();
    assert.equal(readStaged(), null);
  });

  it('keeps a host room and a per-tab join with their moments', () => {
    localStorage.clear();
    sessionStorage.clear();
    assert.equal(readHostRoom(), null);
    writeHostRoom(ROOM);
    assert.equal(readHostRoom(), ROOM);
    localStorage.setItem('bw-host-room', '4829');
    assert.equal(readHostRoom(), null);

    assert.equal(readJoin(), null);
    const first = writeJoin(ROOM);
    assert.equal(first.room, ROOM);
    // Rejoining the same room keeps the moment, so the screen keeps its place.
    assert.equal(writeJoin(ROOM).t, first.t);
    // A different room starts a new moment.
    const second = writeJoin('654321', 'wss://example.test/mqtt');
    assert.equal(second.room, '654321');
    assert.equal(second.broker, 'wss://example.test/mqtt');
    assert.ok((second.t) >= (first.t));
    assert.deepEqual(readJoin(), second);
    sessionStorage.setItem('bw-join', JSON.stringify({ room: '4829', t: 1 }));
    assert.equal(readJoin(), null);
    clearJoin();
    assert.equal(readJoin(), null);
  });
});

describe('connect packets with a will', () => {
  const will = { topic: roomJoinTopic(ROOM, ID), payload: '', retain: true };

  it('stays byte-identical without one', () => {
    assert.equal(buildConnect('p0123456789abcdef', 30)[9], 0xc2);
  });

  it('carries the tombstone as a retained will, qos 0', () => {
    const packet = buildConnect('p0123456789abcdef', 30, will);
    assert.equal(packet[9], 0xe6);
    // Field order: clientId, will topic, will payload (empty = two zero bytes), username, password.
    const text = new TextDecoder().decode(packet);
    const clientIdAt = text.indexOf('p0123456789abcdef');
    const topic = roomJoinTopic(ROOM, ID);
    const topicAt = text.indexOf(topic);
    assert.ok((clientIdAt) >= (0));
    assert.ok((topicAt) > (clientIdAt));
    // The empty will payload: its two length bytes sit straight after the topic.
    assert.equal(packet[topicAt - 2], 0x00);
    assert.equal(packet[topicAt - 1], topic.length);
    assert.equal(packet[topicAt + topic.length], 0x00);
    assert.equal(packet[topicAt + topic.length + 1], 0x00);
    // The password comes from local_settings.ts, so the test reads it rather
    // than hard-coding whatever credential this checkout happens to carry.
    assert.ok((text.indexOf(MQTT_PASSWORD)) > (topicAt));
  });

  it('leaves the retain bit off when asked', () => {
    assert.equal(buildConnect('p0123456789abcdef', 30, { ...will, retain: false })[9], 0xc6);
  });

  it('still parses as mqtt on the wire', () => {
    const packets = readPackets(buildConnect('p0123456789abcdef', 30, will));
    assert.equal((packets.packets).length, 1);
    assert.equal((packets.rest).length, 0);
  });
});
