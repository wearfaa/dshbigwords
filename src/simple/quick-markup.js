import { EFFECTS, effectHex } from './effects.js';
import { ANIM_CHOICES, COMPOSER_QR_KINDS, COUNTDOWN_MODES, FONT_CHOICES, QR_KIND_LABELS, QR_POS_LABELS, SIZE_MAX, ZERO_MODES, } from './extras.js';
import { QR_POSITIONS } from '../state/params.js';
import { ICP_NUMBER, ICP_URL } from '../pages.js';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const chip = (attr, value, label, extra = '') => `<button type="button" class="quick-chip" ${attr}="${esc(value)}" aria-pressed="false"${extra}>${esc(label)}</button>`;
/**
 * The first screen as HTML: one composer, no steps. The build prerenders it
 * into index.html, so the page reads without JavaScript; quick.ts renders the
 * same markup at runtime and then brings it to life.
 * No DOM access here: the build runs this in Node.
 */
export function quickMarkup(version = '') {
    const first = EFFECTS[0];
    const chips = EFFECTS.map((effect) => {
        const fg = effectHex(effect, 'fg', false);
        const bg = effectHex(effect, 'bg', false);
        const selected = effect.id === first.id;
        return (`<button type="button" class="quick-effect" data-effect="${esc(effect.id)}" aria-pressed="${selected}" aria-label="${esc(effect.name)}">` +
            `<span class="quick-effect-demo" style="background:#${bg};color:#${fg}">Aa</span>` +
            `<span class="quick-effect-name">${esc(effect.name)}</span>` +
            '</button>');
    }).join('');
    // The font samples get their family from quick.ts once the panel opens, so a
    // visitor who never opens 更多设置 downloads no font.
    const fonts = [
        chip('data-font', 'auto', '跟随效果'),
        ...FONT_CHOICES.map(([id, name]) => `<button type="button" class="quick-chip quick-font" data-font="${id}" aria-pressed="false">` +
            `<span class="quick-font-sample" data-font-sample="${id}">Aa 12</span>` +
            `<span class="quick-font-name">${esc(name)}</span>` +
            '</button>'),
    ].join('');
    const anims = [
        chip('data-anim', 'auto', '跟随效果'),
        ...ANIM_CHOICES.map(([id, name]) => chip('data-anim', id, name)),
    ].join('');
    const cdModes = COUNTDOWN_MODES.map(([id, name]) => `<button type="button" class="quick-chip quick-cd-mode" data-cd="${id}" aria-pressed="${id === 'off'}">${name}</button>`).join('');
    const qrKinds = COMPOSER_QR_KINDS.map((id) => `<option value="${id}">${QR_KIND_LABELS[id]}</option>`).join('');
    const zeroModes = ZERO_MODES.map(([id, name]) => `<option value="${id}">${name}</option>`).join('');
    const qrPositions = QR_POSITIONS.map((id) => `<option value="${id}"${id === 'below' ? ' selected' : ''}>${QR_POS_LABELS[id]}</option>`).join('');
    return ('<main class="quick">' +
        '<section class="quick-stage-wrap" aria-label="预览">' +
        '<div class="quick-stage is-empty" tabindex="0" aria-label="预览"></div>' +
        '<div class="quick-stage-foot">' +
        '<p class="quick-hint">点播放全屏，双击切换全屏</p>' +
        (version ? `<span class="quick-version">v${esc(version)}</span>` : '') +
        '</div></section>' +
        '<section class="quick-panel" aria-label="设置">' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">效果</span><span class="quick-effect-current">' +
        esc(first.name) +
        '</span></div>' +
        `<div class="quick-effect-rail" role="group" aria-label="选择效果">${chips}</div>` +
        '</div>' +
        '<div class="quick-field">' +
        '<label class="quick-label" for="quick-text">文字</label>' +
        '<textarea id="quick-text" class="quick-text" rows="2" enterkeyhint="done" aria-label="要展示的文字" placeholder="写上要展示的文字，回车可以换行">' +
        esc(first.sample) +
        '</textarea>' +
        '<div class="quick-history" aria-label="历史文字" hidden></div>' +
        '</div>' +
        '<div class="quick-field quick-colors">' +
        '<div class="quick-color-row">' +
        '<span class="quick-color-label">文字颜色</span>' +
        `<input type="color" class="quick-color" data-kind="fg" aria-label="文字颜色" value="#${effectHex(first, 'fg', false)}">` +
        '<div class="quick-swatches" data-kind="fg" aria-label="最近的文字颜色"></div>' +
        '</div>' +
        '<div class="quick-color-row">' +
        '<span class="quick-color-label">背景颜色</span>' +
        `<input type="color" class="quick-color" data-kind="bg" aria-label="背景颜色" value="#${effectHex(first, 'bg', false)}">` +
        '<div class="quick-swatches" data-kind="bg" aria-label="最近的背景颜色"></div>' +
        '</div></div>' +
        // ---------- 更多设置 ----------
        '<details class="quick-more">' +
        '<summary><span class="quick-label">更多设置</span><span class="quick-more-hint">字体 · 动效 · 倒计时 · 分页 · 二维码</span></summary>' +
        '<div class="quick-more-body">' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">字体</span><span class="quick-sub quick-font-current">跟随效果</span></div>' +
        `<div class="quick-chips quick-fonts" role="group" aria-label="字体">${fonts}</div>` +
        '</div>' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">动效</span><span class="quick-sub quick-anim-current">跟随效果</span></div>' +
        `<div class="quick-chips quick-anims" role="group" aria-label="动效">${anims}</div>` +
        '<div class="quick-inline">' +
        '<span class="quick-color-label">速度</span>' +
        '<select class="quick-select quick-speed" aria-label="动效速度">' +
        '<option value="auto">跟随效果</option><option value="slow">慢</option><option value="normal">正常</option><option value="fast">快</option>' +
        '</select></div>' +
        '</div>' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">文字大小</span><span class="quick-sub quick-size-value">自动铺满</span></div>' +
        `<input type="range" class="quick-range quick-size" min="0" max="${SIZE_MAX}" step="1" value="0" aria-label="文字大小，0 为自动铺满">` +
        '<p class="quick-tip">0 为自动铺满；播放时上下滑动也能调。</p>' +
        '</div>' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">倒计时</span>' +
        '<button type="button" class="quick-mini quick-insert-cd">插入 {countdown}</button></div>' +
        `<div class="quick-chips quick-cd-modes" role="group" aria-label="倒计时方式">${cdModes}</div>` +
        '<div class="quick-inline quick-cd-timer" hidden>' +
        '<input class="quick-input quick-timer" type="text" inputmode="text" spellcheck="false" placeholder="15m" aria-label="倒计时时长">' +
        '<button type="button" class="quick-chip quick-timer-preset" data-timer="5m">5 分钟</button>' +
        '<button type="button" class="quick-chip quick-timer-preset" data-timer="15m">15 分钟</button>' +
        '<button type="button" class="quick-chip quick-timer-preset" data-timer="1h">1 小时</button>' +
        '</div>' +
        '<div class="quick-inline quick-cd-until" hidden>' +
        '<input class="quick-input quick-until" type="datetime-local" aria-label="倒计时终点">' +
        '</div>' +
        '<div class="quick-inline quick-cd-zero">' +
        '<span class="quick-color-label">到点后</span>' +
        `<select class="quick-select quick-zero-mode" aria-label="倒计时结束后的样子">${zeroModes}</select>` +
        '<select class="quick-select quick-cdfmt" aria-label="倒计时格式">' +
        '<option value="label">天 时 分 秒</option><option value="colon">00:00:00</option>' +
        '</select></div>' +
        '<input class="quick-input quick-zero-text" type="text" placeholder="到点后显示的话" aria-label="到点后显示的文字" hidden>' +
        '<p class="quick-tip quick-cd-tip">在文字里写 {countdown}；文字留空时整块显示倒计时。</p>' +
        '</div>' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">分页轮播</span>' +
        '<button type="button" class="quick-mini quick-insert-slide">插入分页</button></div>' +
        '<div class="quick-inline">' +
        '<span class="quick-color-label">每页停留</span>' +
        '<input class="quick-input quick-interval" type="number" min="1" step="1" placeholder="5" aria-label="每页停留秒数">' +
        '<span class="quick-unit">秒</span><span class="quick-sub quick-slide-count">1 页</span>' +
        '</div>' +
        '<p class="quick-tip">用 || 把文字分成多页，会按时自动翻页。</p>' +
        '</div>' +
        '<div class="quick-field">' +
        '<div class="quick-field-head"><span class="quick-label">二维码</span><span class="quick-sub quick-qr-state">未开启</span></div>' +
        '<div class="quick-inline">' +
        `<select class="quick-select quick-qr-kind" aria-label="二维码内容">${qrKinds}</select>` +
        '<input class="quick-input quick-qr-url" type="text" spellcheck="false" autocapitalize="off" placeholder="example.com/menu" aria-label="二维码里的链接">' +
        '</div>' +
        '<div class="quick-qr-wifi" hidden>' +
        '<input class="quick-input quick-qr-ssid" type="text" autocomplete="off" placeholder="Wi-Fi 名称" aria-label="Wi-Fi 名称">' +
        '<input class="quick-input quick-qr-pass" type="text" autocomplete="off" placeholder="密码" aria-label="Wi-Fi 密码">' +
        '<select class="quick-select quick-qr-sec" aria-label="Wi-Fi 加密方式">' +
        '<option value="WPA">WPA/WPA2/WPA3</option><option value="WEP">WEP</option><option value="nopass">开放网络</option>' +
        '</select></div>' +
        '<input class="quick-input quick-qr-phone" type="tel" inputmode="tel" spellcheck="false" placeholder="+86 138 0000 0000" aria-label="二维码里的电话号码" hidden>' +
        '<input class="quick-input quick-qr-text" type="text" spellcheck="false" placeholder="二维码里的文字" aria-label="二维码里的文字" hidden>' +
        '<div class="quick-inline">' +
        '<span class="quick-color-label">位置</span>' +
        `<select class="quick-select quick-qrpos" aria-label="二维码位置">${qrPositions}</select>` +
        '<span class="quick-color-label">大小</span>' +
        '<input type="range" class="quick-range quick-qrsize" min="10" max="50" step="5" value="25" aria-label="二维码大小">' +
        '<span class="quick-sub quick-qrsize-value">25%</span>' +
        '</div>' +
        '<p class="quick-tip">扫码打开链接、连 Wi-Fi、打电话或看一段文字，全部在本机生成。</p>' +
        '</div>' +
        '</div></details>' +
        '<div class="quick-actions">' +
        '<button type="button" class="btn btn-primary quick-play">播放</button>' +
        '<button type="button" class="btn quick-remote" title="控制其他屏幕播放；也可以让这块屏幕作为播放端加入">控制其他屏幕</button>' +
        '</div>' +
        '<div class="quick-foot">' +
        `<p class="quick-note">文字、颜色和更多设置会记在这台设备上 · <a href="${esc(ICP_URL)}" target="_blank" rel="noopener">${esc(ICP_NUMBER)}</a></p>` +
        '<div class="quick-links">' +
        '<button type="button" class="quick-link quick-share-copy">复制链接</button>' +
        '<button type="button" class="quick-link quick-share-qr">分享二维码</button>' +
        '<button type="button" class="quick-link quick-player-link">让这块屏幕播放</button>' +
        '<a class="quick-link quick-source-link" href="https://github.com/mdview2026/bigwords" rel="noopener">原作者：mdview2026</a>' +
        '<a class="quick-link quick-source-link" href="https://github.com/wearfaa/dshbigwords" rel="noopener">修改者：wearfaa</a>' +
        '</div>' +
        '</div>' +
        '</section></main>');
}
