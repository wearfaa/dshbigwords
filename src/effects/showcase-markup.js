// The effects showcase (/effects and /effects/<id>) as HTML strings. The build
// prerenders them into per-effect static pages, so every effect is its own
// indexable URL that reads without JavaScript, and the runtime modules
// (gallery.ts, showcase.ts) render the same markup before bringing it to life.
// No DOM access here: the build runs this in Node.
//
// Every class is ep-prefixed and every rule in styles/effects.css is scoped
// under .ep: the portable build concatenates all page styles into one file,
// and the showcase must not leak into (or inherit from) the app pages.
import { composerPath, sitePath } from '../paths.js';
import { ICP_NUMBER, ICP_URL } from '../pages.js';
import { qrPathData } from '../render/qr.js';
import { ANIM_CHOICES, FONT_CHOICES } from '../simple/extras.js';
import { EFFECTS, effectById, effectFragment, effectHex } from '../simple/effects.js';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Devices the stage can imitate. The frame itself is pure CSS; the Display
    inside refits on its own when the container's size changes. */
export const DEVICES = [
    ['phone', '手机'],
    ['tablet', '平板'],
    ['pc', 'PC'],
    ['tv', '电视'],
];
/** localStorage key for the device the visitor last picked on any detail page. */
export const DEVICE_KEY = 'bw-showcase-device';
/** The speed segment control; `normal` is the URL's default, so it is what an
    effect without an explicit speed starts on. */
const SPEEDS = [
    ['slow', '慢'],
    ['normal', '常'],
    ['fast', '快'],
];
/** The six bundled fonts (everything but the system default), as the panel offers them. */
const FONT_OPTIONS = FONT_CHOICES.filter(([id]) => id !== 0);
const COPY = {
    poster: {
        lede: '黑底黄字的海报大字，整条消息加粗，接机举牌和应援的经典款。',
        scenes: ['机场、车站的接机举牌', '演唱会和比赛的日子应援', '店门口的促销海报屏', '快闪活动的口号屏'],
        related: ['ticker', 'onair', 'flash', 'sign'],
    },
    onair: {
        lede: '红底白字加呼吸动效，「直播中 / 进行中」一秒看懂。',
        scenes: ['直播间门口的「直播中」门牌', '录制中、勿扰的房间提示', '店铺「营业中」灯牌', '活动「进行中」指示'],
        related: ['flash', 'paper', 'quiet', 'poster'],
    },
    rainbow: {
        lede: '文字自带彩虹流动，生日和应援的气氛担当。',
        scenes: ['生日派对的祝福屏', '婚礼和纪念日应援', '粉丝打 call', '节日祝福'],
        related: ['welcome', 'bounce', 'poster', 'credits'],
    },
    sign: {
        lede: '大标题加正文的指示牌，指路、分流、接机口都合适。',
        scenes: ['展会分场馆导览', '机场车站的接机口', '门店「请从这里进」', '学校和考场的指引'],
        related: ['paper', 'welcome', 'ticker', 'poster'],
    },
    welcome: {
        lede: '柔和粉底配呼吸动效，一句「欢迎回家」。',
        scenes: ['家门口的欢迎屏', '酒店前台迎宾语', '店铺 Wi-Fi 展示', '民宿入住欢迎'],
        related: ['rainbow', 'chalk', 'sign', 'paper'],
    },
    ticker: {
        lede: '绿字黑底一直横向滚动，信息条和跑马灯本灯。',
        scenes: ['店铺促销信息条', '直播间公告滚动', '接机口的跑马灯', '展会通知滚动'],
        related: ['onair', 'flash', 'sign', 'credits'],
    },
    type: {
        lede: '一个字一个字打出来，停一下，再一个个删掉重来。',
        scenes: ['直播暖场文案', '课堂和讲座的开场词', '产品发布的悬念字', '打烊前的预告'],
        related: ['night', 'paper', 'onair', 'bounce'],
    },
    bounce: {
        lede: '弹一下就稳住，提醒注意但不吵。',
        scenes: ['叫号和取餐提醒', '活动开场提醒', '促销重点强调', '课堂注意力召集'],
        related: ['shake', 'flash', 'rainbow', 'poster'],
    },
    quiet: {
        lede: '深色底红字加粗，考场和录制现场的「请安静」。',
        scenes: ['考场「考试中」提示', '录音棚录制中', '会议室勿扰', '图书馆静音提示'],
        related: ['paper', 'sign', 'night', 'onair'],
    },
    flash: {
        lede: '黄黑对比加闪烁，促销重点想被错过都难。',
        scenes: ['限时特价', '清仓甩卖的重点条', '开业酬宾', '活动高潮提醒'],
        related: ['bounce', 'ticker', 'onair', 'poster'],
    },
    chalk: {
        lede: '黑板绿底配手写体，菜单和课程表的味道。',
        scenes: ['咖啡馆手写菜单', '课堂今日课程', '民宿欢迎板', '市集摊位招牌'],
        related: ['welcome', 'paper', 'type', 'credits'],
    },
    paper: {
        lede: '白纸黑字加粗，正式通知和会议提示用它。',
        scenes: ['会议室「会议进行中」', '办公室通知告示', '考试安排公示', '前台访客提示'],
        related: ['quiet', 'sign', 'onair', 'chalk'],
    },
    shake: {
        lede: '抖两下停一拍，排队叫号和安全提醒。',
        scenes: ['排队叫号的注意提醒', '安全警告提示', '重要通知强调', '催场提醒'],
        related: ['bounce', 'flash', 'quiet', 'paper'],
    },
    night: {
        lede: '深紫夜色慢慢淡入，晚间氛围和入场提示。',
        scenes: ['酒吧夜间氛围屏', '电影院入场提示', '晚安屏', '夜市摊位招牌'],
        related: ['credits', 'type', 'quiet', 'rainbow'],
    },
    credits: {
        lede: '白字从下往上滚动谢幕，演出结束的仪式感。',
        scenes: ['演出结束谢幕', '婚礼答谢', '班级毕业致谢', '活动收官感谢名单'],
        related: ['night', 'ticker', 'chalk', 'rainbow'],
    },
};
/** The three steps every detail page shares (写文字 → 调样式 → 全屏播放/扫码). */
const STEPS = [
    '在「内容」框里写下要展示的话，回车换行就是第二行。',
    '挑背景色、文字色、字体和动效，左边的预览即时跟着变。',
    '点「去全屏播放」铺满整块屏幕，或扫二维码把调好的效果送到另一台设备。',
];
/** One QR of a play link, as inline SVG. Empty when the URL is blank (the
    runtime fills it in) or too long for a QR code. */
export function qrSvgMarkup(url, cls, label) {
    const qr = qrPathData(url);
    if (!qr)
        return '';
    return (`<svg viewBox="0 0 ${qr.size} ${qr.size}" class="${cls}" shape-rendering="crispEdges" role="img" aria-label="${esc(label)}">` +
        `<rect width="${qr.size}" height="${qr.size}" fill="#ffffff"></rect>` +
        `<path fill="#000000" d="${qr.d}"></path></svg>`);
}
export function showcaseDefaults(effect) {
    const font = FONT_OPTIONS.some(([id]) => id === Number(effect.params.font)) ? Number(effect.params.font) : FONT_OPTIONS[0][0];
    const anim = ANIM_CHOICES.some(([id]) => id === effect.params.anim) ? effect.params.anim : 'none';
    const speed = SPEEDS.some(([id]) => id === effect.params.speed) ? effect.params.speed : 'normal';
    return {
        text: effect.sample,
        fg: effectHex(effect, 'fg', false),
        bg: effectHex(effect, 'bg', false),
        font,
        anim,
        speed,
    };
}
/** The play fragment for the panel's current values. */
export function showcaseFragment(effect, state) {
    return effectFragment(effect, state.text, null, { fg: state.fg, bg: state.bg }, { font: state.font, anim: state.anim, speed: state.speed });
}
/**
 * The no-JavaScript preview: plain colored text in a stack near the effect's
 * font (the web fonts only load with the app, so the classes fall back to the
 * closest system face). The runtime swaps in a real Display over it.
 */
function staticFallback(effect, state) {
    const weight = effect.bold || effect.heading ? ';font-weight:700' : '';
    return (`<div class="ep-fallback ep-f${state.font}" style="background:#${state.bg};color:#${state.fg}${weight}" aria-hidden="true">` +
        esc(state.text) +
        '</div>');
}
/** The page header, in the landing's look with ep- classes. */
function epHeader() {
    const app = esc(sitePath(composerPath()));
    return ('<header class="ep-nav"><div class="ep-wrap ep-nav-inner">' +
        `<a class="ep-brand" href="${esc(sitePath('/'))}" aria-label="大字屏 BIGWORDS">` +
        '<span class="ep-brand-glyph" aria-hidden="true">大</span>' +
        '<span class="ep-brand-name">大字屏<span class="ep-brand-en">BIGWORDS</span></span></a>' +
        `<nav class="ep-nav-links" aria-label="页面导航">` +
        `<a href="${esc(sitePath('/effects'))}" aria-current="page">效果展厅</a>` +
        `<a href="${app}">写大字</a>` +
        `<a href="${esc(sitePath('/docs'))}">文档</a>` +
        `</nav><a class="ep-btn ep-btn-primary ep-btn-sm" href="${app}">立即使用</a>` +
        '</div></header>');
}
/** The page footer, in the landing's look with ep- classes. */
function epFooter(version) {
    const app = esc(sitePath(composerPath()));
    return ('<footer class="ep-footer"><div class="ep-wrap">' +
        '<div class="ep-footer-grid">' +
        '<div class="ep-footer-brand">' +
        `<a class="ep-brand" href="${esc(sitePath('/'))}">` +
        '<span class="ep-brand-glyph" aria-hidden="true">大</span><span class="ep-brand-name">大字屏<span class="ep-brand-en">BIGWORDS</span></span></a>' +
        '<p>把任何屏幕变成一块醒目的牌子。文字与样式只存在于链接里——我们不保存任何数据。</p></div>' +
        `<nav class="ep-footer-col" aria-label="产品"><h4>产品</h4><a href="${app}">写大字</a><a href="${esc(sitePath('/effects'))}">效果展厅</a><a href="${esc(sitePath('/docs'))}">文档</a></nav>` +
        '<nav class="ep-footer-col" aria-label="项目"><h4>项目</h4>' +
        '<a href="https://github.com/mdview2026/bigwords" target="_blank" rel="noopener">GitHub</a>' +
        '<a href="https://github.com/mdview2026/bigwords/blob/main/LICENSE" target="_blank" rel="noopener">MIT 许可</a>' +
        '<a href="https://github.com/mdview2026/bigwords#self-hosting" target="_blank" rel="noopener">自部署指南</a></nav>' +
        '</div>' +
        `<div class="ep-footer-bottom"><p>© 2026 大字屏 BIGWORDS · v${esc(version)}</p><p>MIT 开源 · 内置字体各自遵循其开源许可 · <a href="${esc(ICP_URL)}" target="_blank" rel="noopener">${esc(ICP_NUMBER)}</a></p></div>` +
        '</div></footer>');
}
/** One card on the overview wall: a real render once it scrolls into view,
    the static fallback until then. */
function galleryCard(effect) {
    const copy = COPY[effect.id];
    const state = showcaseDefaults(effect);
    return (`<a class="ep-card" data-effect="${esc(effect.id)}" href="${esc(sitePath(`/effects/${effect.id}`))}">` +
        `<span class="ep-card-thumb">${staticFallback(effect, state)}</span>` +
        `<span class="ep-card-meta"><strong>${esc(effect.name)}</strong><span>${esc(copy.lede)}</span></span>` +
        '</a>');
}
/** The overview page (/effects): 15 cards, one per effect. */
export function effectsGalleryMarkup(version) {
    const cards = EFFECTS.map(galleryCard).join('\n');
    return ('<div class="ep">' +
        epHeader() +
        '<main class="ep-main">' +
        '<section class="ep-hero"><div class="ep-wrap">' +
        '<nav class="ep-crumbs" aria-label="面包屑"><ol>' +
        `<li><a href="${esc(sitePath('/'))}">首页</a></li>` +
        '<li aria-current="page">效果展厅</li></ol></nav>' +
        `<h1 class="ep-title">效果展厅</h1>` +
        `<p class="ep-lede">15 种全屏大字效果，每一张卡片都是真实渲染：滚过来看动态，点进去换 手机 / 平板 / PC / 电视 试看，改文字、配色和动效后一键全屏播放，或扫二维码带走。</p>` +
        '</div></section>' +
        '<section class="ep-wrap"><ul class="ep-cards">' +
        cards +
        '</ul></section>' +
        '</main>' +
        epFooter(version) +
        '</div>');
}
/** The detail page (/effects/<id>): device stage, settings panel and the
    static SEO copy, all prerendered. `origin` (empty when SITE_URL is unset)
    lets the build bake a scannable QR of the default play link; the runtime
    re-renders it for the visitor's own origin and edits. */
export function showcaseMarkup(effect, version, origin = '') {
    const copy = COPY[effect.id];
    const state = showcaseDefaults(effect);
    const fragment = showcaseFragment(effect, state);
    const playHref = esc(sitePath(`/#${fragment}`));
    const devices = DEVICES.map(([id, label], i) => `<button type="button" class="ep-device" data-device="${id}" role="radio" aria-checked="${i === 0 ? 'true' : 'false'}">${label}</button>`).join('');
    const fonts = FONT_OPTIONS.map(([id, name]) => `<button type="button" class="ep-chip ep-font" data-font="${id}" aria-pressed="${id === state.font ? 'true' : 'false'}">${esc(name)}</button>`).join('');
    const anims = ANIM_CHOICES.map(([id, name]) => `<option value="${id}"${id === state.anim ? ' selected' : ''}>${esc(name)}</option>`).join('');
    const speeds = SPEEDS.map(([id, label]) => `<button type="button" class="ep-chip ep-speed" data-speed="${id}" aria-pressed="${id === state.speed ? 'true' : 'false'}">${label}</button>`).join('');
    const related = copy.related
        .map((id) => effectById(id))
        .filter((e) => !!e)
        .map((e) => `<li><a href="${esc(sitePath(`/effects/${e.id}`))}">${esc(e.name)}</a><span>${esc(COPY[e.id].lede)}</span></li>`)
        .join('');
    const playUrl = origin ? `${origin}${sitePath(`/#${fragment}`)}` : '';
    return ('<div class="ep">' +
        epHeader() +
        '<main class="ep-main ep-wrap">' +
        '<nav class="ep-crumbs" aria-label="面包屑"><ol>' +
        `<li><a href="${esc(sitePath('/'))}">首页</a></li>` +
        `<li><a href="${esc(sitePath('/effects'))}">效果展厅</a></li>` +
        `<li aria-current="page">${esc(effect.name)}</li>` +
        '</ol></nav>' +
        `<h1 class="ep-title">${esc(effect.name)}效果</h1>` +
        `<p class="ep-lede">${esc(copy.lede)}</p>` +
        // ---------- 预览舞台 + 设置面板 ----------
        '<div class="ep-cols">' +
        '<section class="ep-stage-side" aria-label="设备预览">' +
        `<div class="ep-devices" role="radiogroup" aria-label="预览设备">${devices}</div>` +
        '<div class="ep-stage ep-device-phone" data-stage>' +
        `<div class="ep-screen" data-screen>${staticFallback(effect, state)}</div>` +
        '</div>' +
        '<div class="ep-actions">' +
        `<a class="ep-btn ep-btn-primary" data-play href="${playHref}">去全屏播放</a>` +
        '<button type="button" class="ep-btn" data-copy>复制链接</button>' +
        '</div>' +
        `<div class="ep-share"><div class="ep-qr" data-qr>${playUrl ? qrSvgMarkup(playUrl, 'ep-qr-svg', '播放链接的二维码') : ''}</div>` +
        '<p class="ep-qr-note">扫一扫，把调好的效果送到另一台设备</p></div>' +
        '</section>' +
        '<section class="ep-panel" aria-label="设置">' +
        '<div class="ep-field">' +
        `<label class="ep-label" for="ep-text">内容</label>` +
        `<textarea id="ep-text" class="ep-text" rows="3" enterkeyhint="done" aria-label="要展示的文字">${esc(state.text)}</textarea>` +
        '</div>' +
        '<div class="ep-field">' +
        '<span class="ep-label">样式</span>' +
        '<div class="ep-row">' +
        `<label class="ep-mini" for="ep-bg">背景色</label><input type="color" id="ep-bg" class="ep-color" data-bg value="#${state.bg}">` +
        `<label class="ep-mini" for="ep-fg">文字色</label><input type="color" id="ep-fg" class="ep-color" data-fg value="#${state.fg}">` +
        '</div>' +
        '<div class="ep-row"><span class="ep-mini">字体</span>' +
        `<div class="ep-chips ep-fonts" role="group" aria-label="字体">${fonts}</div></div>` +
        '</div>' +
        '<div class="ep-field">' +
        '<span class="ep-label">效果</span>' +
        '<div class="ep-row">' +
        `<label class="ep-mini" for="ep-anim">动效</label><select id="ep-anim" class="ep-select" data-anim>${anims}</select>` +
        '</div>' +
        '<div class="ep-row"><span class="ep-mini">速度</span>' +
        `<div class="ep-chips ep-speeds" role="group" aria-label="动效速度">${speeds}</div></div>` +
        '</div>' +
        '</section>' +
        '</div>' +
        // ---------- 静态 SEO 内容 ----------
        '<section class="ep-seo">' +
        '<h2>使用场景</h2>' +
        `<ul class="ep-scenes">${copy.scenes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` +
        '<h2>操作步骤</h2>' +
        `<ol class="ep-steps">${STEPS.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` +
        '<h2>相关效果</h2>' +
        `<ul class="ep-related">${related}</ul>` +
        '</section>' +
        '</main>' +
        epFooter(version) +
        '</div>');
}
