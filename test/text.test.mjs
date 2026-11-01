import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseMessage, splitRawSlides, slideToPlainText } from '../src/render/text.js';

const plain = (msg) => parseMessage(msg).map((s) => slideToPlainText(s, '<CD>'));

describe('text pipeline', () => {
  it('splits slides on ||', () => {
    assert.deepEqual(plain('a||b||c'), ['a', 'b', 'c']);
  });

  it('honors escapes', () => {
    assert.deepEqual(plain('a\\||b'), ['a||b']);
    assert.deepEqual(plain('\\{countdown}'), ['{countdown}']);
    assert.deepEqual(plain('\\*not italic\\*'), ['*not italic*']);
    assert.deepEqual(plain('\\# not a heading'), ['# not a heading']);
    assert.deepEqual(plain('\\\\'), ['\\']);
    assert.deepEqual(plain('\\q'), ['q']);
  });

  it('renders headings, bold and italic', () => {
    const [slide] = parseMessage('# Big\n## Mid\nplain **bold** and *it* and ***both***');
    assert.deepEqual(slide.lines.map((l) => l.level), [1, 2, 0]);
    assert.deepEqual(slide.lines[2].runs, [
      { text: 'plain ', bold: false, italic: false },
      { text: 'bold', bold: true, italic: false },
      { text: ' and ', bold: false, italic: false },
      { text: 'it', bold: false, italic: true },
      { text: ' and ', bold: false, italic: false },
      { text: 'both', bold: true, italic: true },
    ]);
  });

  it('carries emphasis across the line breaks of a paragraph', () => {
    const [slide] = parseMessage('**WELCOME HOME,\nGRANDMA!**');
    assert.deepEqual(slide.lines.map((l) => l.runs), [
      [{ text: 'WELCOME HOME,', bold: true, italic: false }],
      [{ text: 'GRANDMA!', bold: true, italic: false }],
    ]);
    const [two] = parseMessage('a *b\nc* d');
    assert.deepEqual(two.lines[1].runs[0], { text: 'c', bold: false, italic: true });
  });

  it('ends emphasis at a blank line or a heading', () => {
    assert.equal(parseMessage('**a\n\nb**')[0].lines.flatMap((l) => l.runs).some((r) => r.bold), false);
    assert.equal(parseMessage('**a\n# b**')[0].lines.flatMap((l) => l.runs).some((r) => r.bold), false);
    assert.deepEqual(plain('**a\n\nb**'), ['**a\n\nb**']);
  });

  it('keeps code spans on one line', () => {
    const [slide] = parseMessage('a `b\nc` d');
    assert.equal(slide.lines.flatMap((l) => l.runs).some((r) => r.code), false);
  });

  it('leaves unmatched markers alone', () => {
    assert.deepEqual(plain('2 * 3 = 6'), ['2 * 3 = 6']);
    assert.deepEqual(plain('#nospace'), ['#nospace']);
    assert.deepEqual(plain('### three'), ['### three']);
  });

  it('marks countdown tokens in any slide', () => {
    const slides = parseMessage('Welcome!||Doors open in\n{countdown}||Enjoy');
    assert.deepEqual(slides.map((s) => s.hasCountdown), [false, true, false]);
    assert.equal(slideToPlainText(slides[1], '1d'), 'Doors open in\n1d');
  });

  it('splits raw slides without altering text', () => {
    assert.deepEqual(splitRawSlides('a\\||b||c *d*'), ['a\\||b', 'c *d*']);
  });
});

import { formatCountdown } from '../src/render/countdown.js';
describe('countdown format', () => {
  const ms = ((2 * 24 + 14) * 3600 + 6 * 60 + 32) * 1000;
  it('label', () => {
    assert.equal(formatCountdown(ms, 'label'), '2d 14h 06m 32s');
    assert.equal(formatCountdown(24 * 3600 * 1000, 'label'), '1d 00h 00m 00s');
    assert.equal(formatCountdown((3 * 3600 + 12 * 60 + 5) * 1000, 'label'), '3h 12m 05s');
    assert.equal(formatCountdown((12 * 60 + 48) * 1000, 'label'), '12m 48s');
    assert.equal(formatCountdown(7000, 'label'), '7s');
    assert.equal(formatCountdown(-5000, 'label'), '0s');
  });
  it('colon', () => {
    assert.equal(formatCountdown(ms, 'colon'), '02:14:06:32');
    assert.equal(formatCountdown(-5000, 'colon'), '00:00:00:00');
  });
});

describe('strikethrough, code and underscores', () => {
  const runs = (msg) => parseMessage(msg)[0].lines[0].runs;
  const styled = (msg) =>
    runs(msg).map((r) => [r.text, [r.bold && 'b', r.italic && 'i', r.strike && 's', r.code && 'c'].filter(Boolean).join('')]);

  it('renders ~~strikethrough~~', () => {
    assert.deepEqual(styled('~~$20~~ $15'), [['$20', 's'], [' $15', '']]);
    assert.deepEqual(styled('~~**sold** out~~'), [['sold', 'bs'], [' out', 's']]);
  });

  it('leaves single tildes alone', () => {
    assert.deepEqual(plain('about ~5 min'), ['about ~5 min']);
  });

  it('renders `code` verbatim', () => {
    assert.deepEqual(styled('Wi-Fi: `my*pass*word`'), [['Wi-Fi: ', ''], ['my*pass*word', 'c']]);
    assert.deepEqual(styled('`C:\\temp\\new`'), [['C:\\temp\\new', 'c']]);
    assert.deepEqual(styled('`a||b`'), [['a||b', 'c']]);
    assert.deepEqual(styled('`{countdown}`'), [['{countdown}', 'c']]);
    assert.deepEqual(styled('`# not a heading`'), [['# not a heading', 'c']]);
    assert.equal((parseMessage('`a||b`')).length, 1);
  });

  it('keeps an unmatched backtick literal', () => {
    assert.deepEqual(plain('it`s'), ['it`s']);
    assert.deepEqual(plain('`open\nclose`'), ['`open\nclose`']);
  });

  it('renders _italic_, __bold__ and ___both___', () => {
    assert.deepEqual(styled('_soft_ and __loud__ and ___both___'), [
      ['soft', 'i'],
      [' and ', ''],
      ['loud', 'b'],
      [' and ', ''],
      ['both', 'bi'],
    ]);
  });

  it('ignores underscores inside words', () => {
    assert.deepEqual(plain('Home_Guest_5G'), ['Home_Guest_5G']);
    assert.deepEqual(plain('snake_case_name and __init__'), ['snake_case_name and init']);
    assert.deepEqual(plain('my_wifi_ and _x'), ['my_wifi_ and _x']);
    assert.deepEqual(plain('first_name@example.com'), ['first_name@example.com']);
    assert.deepEqual(plain('a _ b _ c'), ['a _ b _ c']);
    assert.deepEqual(styled('_a and __b__ then _c'), [
      ['_a and ', ''],
      ['b', 'b'],
      [' then _c', ''],
    ]);
  });

  it('parses many unclosed underscores in linear time', () => {
    const msg = '_a '.repeat(20000);
    const t = performance.now();
    assert.deepEqual(plain(msg), [msg]);
    // Quadratic scanning took seconds here; linear takes a few milliseconds.
    assert.ok((performance.now() - t) < (500));
  });

  it('escapes the new characters', () => {
    assert.deepEqual(plain('\\~\\~not struck\\~\\~'), ['~~not struck~~']);
    assert.deepEqual(plain('\\`not code\\`'), ['`not code`']);
    assert.deepEqual(plain('\\_not italic\\_'), ['_not italic_']);
  });

  it('splits raw slides around code spans', () => {
    assert.deepEqual(splitRawSlides('`a||b`||c'), ['`a||b`', 'c']);
  });
});
