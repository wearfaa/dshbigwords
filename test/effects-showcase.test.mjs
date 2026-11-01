import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, effectById } from '../src/simple/effects.js';
import { EFFECT_PAGES, PAGES } from '../src/pages.js';
import { parseFragment } from '../src/state/fragment.js';
import {
  effectsGalleryMarkup,
  showcaseDefaults,
  showcaseFragment,
  showcaseMarkup,
} from '../src/effects/showcase-markup.js';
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


const count = (html, needle) => html.split(needle).length - 1;

describe('effects showcase pages', () => {
  it('gives every effect a detail page meta and a sitemap entry', () => {
    assert.equal(PAGES.effects.path, '/effects');
    for (const effect of EFFECTS) {
      const meta = EFFECT_PAGES[effect.id];
      assert.notEqual(meta, effect.id, undefined);
      assert.equal(meta.path, `/effects/${effect.id}`);
      assert.ok((meta.title).includes(effect.name));
      assert.ok((meta.description.length) > (20));
    }
  });

  it('renders one card per effect on the overview, each linking to its page', () => {
    const html = effectsGalleryMarkup('1.2.3');
    assert.ok((html).includes('<h1 class="ep-title">效果展厅</h1>'));
    assert.equal(count(html, 'data-effect='), EFFECTS.length);
    for (const effect of EFFECTS) {
      assert.ok((html).includes(`href="/effects/${effect.id}"`));
    }
    // The no-JavaScript preview: colored static text inside every card.
    assert.equal(count(html, 'ep-fallback'), EFFECTS.length);
  });

  it('prerenders the detail page with breadcrumb, H1, static preview and /effects/ links', () => {
    const ticker = effectById('ticker');
    const html = showcaseMarkup(ticker, '1.2.3', 'https://bigwords.cn');
    // H1 效果名 + 一句话说明
    assert.ok((html).includes('<h1 class="ep-title">滚动字幕效果</h1>'));
    assert.ok((html).includes('绿字黑底'));
    // 面包屑：真实 <a> 链接 + 当前页
    assert.ok((html).includes('<li><a href="/">首页</a></li>'));
    assert.ok((html).includes('<li><a href="/effects">效果展厅</a></li>'));
    assert.ok((html).includes('<li aria-current="page">滚动字幕</li>'));
    // 无 JS 的静态预览，按效果默认 bg/fg 近似呈现
    assert.ok((html).includes('class="ep-fallback'));
    assert.ok((html).includes('background:#000000'));
    assert.ok((html).includes('color:#00ff66'));
    // 使用场景 3–4 条 + 操作步骤 3 步
    assert.ok((count(html.match(/<ul class="ep-scenes">.*?<\/ul>/s)[0], '<li>')) >= (3));
    assert.equal(count(html.match(/<ol class="ep-steps">.*?<\/ol>/s)[0], '<li>'), 3);
    // 相关效果：3–4 个指向其他 /effects/ 页的内链
    const related = html.match(/<ul class="ep-related">.*?<\/ul>/s)[0];
    assert.ok((count(related, 'href="/effects/')) >= (3));
    assert.ok(!(related).includes('href="/effects/ticker"'));
    // 设备切换与设置面板
    assert.ok((html).includes('role="radiogroup"'));
    assert.ok((html).includes('data-device="phone"'));
    assert.ok((html).includes('aria-checked="true"'));
    assert.ok((html).includes(`>${ticker.sample}</textarea>`));
    // 播放链接（fragment 落在 /# 之后）
    assert.match(html, /data-play href="\/#[^"]*anim=scroll/);
    assert.ok(!(html).includes('data-editor'));
    // 构建传入 origin 时预渲染二维码
    assert.ok((html).includes('<svg'));
  });

  it('starts each effect in its own state and builds a playable fragment from it', () => {
    const ticker = effectById('ticker');
    const state = showcaseDefaults(ticker);
    matchObject(state, { text: '这条消息会一直滚过去', bg: '000000', fg: '00ff66', font: 4, anim: 'scroll', speed: 'normal' });
    const edited = { ...state, text: '半价', anim: 'none' };
    const fragment = showcaseFragment(ticker, edited);
    assert.equal(parseFragment(fragment).message, '半价');
    assert.equal(parseFragment(fragment).params.bg, '000000');
    assert.equal(parseFragment(fragment).params.anim, undefined); // none is the default and pruned

    // night carries its own slow speed; rainbow falls back to black on white
    assert.equal(showcaseDefaults(effectById('night')).speed, 'slow');
    matchObject(showcaseDefaults(effectById('rainbow')), { bg: '000000', fg: 'ffffff', anim: 'rainbow' });
  });

  it('keeps the showcase markup free of raw effect ids in the wrong places', () => {
    // Unknown copy targets would render without a name; every related id must exist.
    const html = showcaseMarkup(effectById('poster'), '', '');
    for (const [, href] of html.matchAll(/href="(\/effects\/[a-z]+)"/g)) {
      assert.notEqual(EFFECT_PAGES[href.slice('/effects/'.length)], href, undefined);
    }
  });
});
