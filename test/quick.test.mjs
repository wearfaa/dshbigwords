import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addColorHistory,
  addTextHistory,
  defaultQuickDraft,
  readColorHistory,
  readQuickDraft,
  readTextHistory,
  writeQuickDraft,
} from '../src/simple/quick-state.js';
import './helpers/storage.mjs';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('quick draft', () => {
  it('starts on the poster effect and returns null before anything is stored', () => {
    assert.equal(readQuickDraft(false), null);
    assert.deepEqual(defaultQuickDraft(false), { effectId: 'poster', text: '说大一点', fg: 'ffd60a', bg: '111111' });
  });

  it('round-trips the effect, words and colors', () => {
    writeQuickDraft({ effectId: 'rainbow', text: '生日快乐', fg: '#FF0000', bg: '000000' });
    assert.deepEqual(readQuickDraft(false), { effectId: 'rainbow', text: '生日快乐', fg: 'ff0000', bg: '000000' });
  });

  it('falls back to the poster effect and safe colors for a broken draft', () => {
    localStorage.setItem('bw-quick-draft', JSON.stringify({ effectId: 'nope', text: '留下', fg: '#fff', bg: 'zzzzzz' }));
    const draft = readQuickDraft(false);
    assert.equal(draft.effectId, 'poster');
    assert.equal(draft.text, '留下');
    assert.equal(draft.fg, 'ffd60a');
    assert.equal(draft.bg, '111111');
    localStorage.setItem('bw-quick-draft', 'not json');
    assert.equal(readQuickDraft(false), null);
  });
});

describe('text history', () => {
  it('keeps recent complete words, newest first, without duplicates or blanks', () => {
    assert.deepEqual(readTextHistory(), []);
    assert.deepEqual(addTextHistory('  你好  '), ['你好']);
    assert.deepEqual(addTextHistory('再见'), ['再见', '你好']);
    assert.deepEqual(addTextHistory('你好'), ['你好', '再见']);
    assert.deepEqual(addTextHistory('   '), ['你好', '再见']);
  });

  it('caps the list at ten entries', () => {
    for (let i = 0; i < 14; i++) addTextHistory(`第 ${i} 条`);
    const history = readTextHistory();
    assert.equal((history).length, 10);
    assert.equal(history[0], '第 13 条');
    assert.equal(history[9], '第 4 条');
  });
});

describe('color history', () => {
  it('keeps text and background colors apart, newest first', () => {
    assert.deepEqual(readColorHistory(), { fg: [], bg: [] });
    assert.deepEqual(addColorHistory('fg', '#AAbbCC'), { fg: ['aabbcc'], bg: [] });
    assert.deepEqual(addColorHistory('bg', '000000'), { fg: ['aabbcc'], bg: ['000000'] });
    assert.deepEqual(addColorHistory('fg', 'aabbcc'), { fg: ['aabbcc'], bg: ['000000'] });
    assert.deepEqual(addColorHistory('fg', 'not-a-color'), { fg: ['aabbcc'], bg: ['000000'] });
  });

  it('caps each list at eight entries', () => {
    for (let i = 0; i < 12; i++) addColorHistory('fg', i.toString(16).padStart(6, '0'));
    assert.equal((readColorHistory().fg).length, 8);
  });
});
