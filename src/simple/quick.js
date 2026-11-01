import { h, siteHeader, toast } from '../chrome.js';
import { copyText } from '../clipboard.js';
import { go } from '../nav.js';
import { sitePath } from '../paths.js';
import { Display } from '../render/display.js';
import { ensureFont, fontStack } from '../render/fonts.js';
import { parseFragment } from '../state/fragment.js';
import { MAX_SECONDS, resolveSettings } from '../state/params.js';
import { parseQr } from '../state/qr-payload.js';
import { splitRawSlides } from '../render/text.js';
import { VIEWER_RETURN_KEY } from '../viewer.js';
import { APP_VERSION } from '../version.js';
import { EFFECTS, effectById, effectFragment, effectHex } from './effects.js';
import { FONT_CHOICES, SIZE_MAX, SIZE_MIN, animLabel, defaultQuickExtras, countdownActive, countdownTarget, extrasForLink, qrCodePayload, } from './extras.js';
import { phoneLayout } from './phone.js';
import { openApkDialog } from './apk-dialog.js';
import { quickMarkup } from './quick-markup.js';
import { canFullscreen } from '../remote/fullscreen.js';
import { addColorHistory, addTextHistory, readColorHistory, readQuickDraft, readQuickExtras, readTextHistory, writeQuickDraft, writeQuickExtras, } from './quick-state.js';
const PALETTE = {
    fg: ['ffffff', 'ffd60a', '111111', 'ff5c5c', '00ff66', '4ea1ff', 'f9d5e5', 'e8f5c8'],
    bg: ['111111', '000000', 'ffffff', 'b00020', '0b3d91', '16382b', 'ffd60a', 'f9d5e5'],
};
function previewText(text) {
    const flat = text.replace(/\s+/g, ' ').trim();
    return flat.length > 14 ? `${flat.slice(0, 14)}…` : flat;
}
function unique(values) {
    return [...new Set(values)];
}
const fontName = (id) => FONT_CHOICES.find(([key]) => key === id)?.[1] ?? '';
/**
 * The first screen: choose a look, write the words, pick two colors, play.
 * 更多设置 folds the rest of the viewer's powers (font, motion, size,
 * countdown, slides, QR code) away until they are wanted, so the page still
 * asks one question first. Recent words and colors can be picked again with
 * one tap. The 控制其他屏幕 button hands this exact sign to the controller
 * console, so the remote flow never asks for the sign twice.
 */
export function mountQuick(app) {
    document.body.className = 'page-site page-quick';
    const light = matchMedia('(prefers-color-scheme: light)').matches;
    const saved = readQuickDraft(light);
    let effect = effectById(saved?.effectId ?? '') ?? EFFECTS[0];
    let text = saved?.text ?? effect.sample;
    let fg = saved?.fg ?? effectHex(effect, 'fg', light);
    let bg = saved?.bg ?? effectHex(effect, 'bg', light);
    let extras = readQuickExtras() ?? defaultQuickExtras();
    let textHistory = readTextHistory();
    let colorHistory = readColorHistory();
    const page = document.createElement('template');
    page.innerHTML = quickMarkup(APP_VERSION);
    app.replaceChildren(siteHeader('home'), page.content);
    const stage = app.querySelector('.quick-stage');
    const rail = app.querySelector('.quick-effect-rail');
    const effectButtons = [...app.querySelectorAll('.quick-effect')];
    const currentName = app.querySelector('.quick-effect-current');
    const field = app.querySelector('.quick-text');
    const historyBox = app.querySelector('.quick-history');
    const fgInput = app.querySelector('.quick-color[data-kind="fg"]');
    const bgInput = app.querySelector('.quick-color[data-kind="bg"]');
    const fgSwatches = app.querySelector('.quick-swatches[data-kind="fg"]');
    const bgSwatches = app.querySelector('.quick-swatches[data-kind="bg"]');
    const play = app.querySelector('.quick-play');
    const remote = app.querySelector('.quick-remote');
    const playerLink = app.querySelector('.quick-player-link');
    const copyBtn = app.querySelector('.quick-share-copy');
    const shareBtn = app.querySelector('.quick-share-qr');
    const hint = app.querySelector('.quick-hint');
    // 更多设置
    const more = app.querySelector('.quick-more');
    const fontRail = app.querySelector('.quick-fonts');
    const fontButtons = [...app.querySelectorAll('.quick-font')];
    const fontCurrent = app.querySelector('.quick-font-current');
    const animRail = app.querySelector('.quick-anims');
    const animButtons = [...app.querySelectorAll('[data-anim]')];
    const animCurrent = app.querySelector('.quick-anim-current');
    const speedSelect = app.querySelector('.quick-speed');
    const sizeRange = app.querySelector('.quick-size');
    const sizeValue = app.querySelector('.quick-size-value');
    const cdModes = app.querySelector('.quick-cd-modes');
    const cdModeButtons = [...app.querySelectorAll('.quick-cd-mode')];
    const cdTimerRow = app.querySelector('.quick-cd-timer');
    const timerInput = app.querySelector('.quick-timer');
    const timerPresets = [...app.querySelectorAll('.quick-timer-preset')];
    const cdUntilRow = app.querySelector('.quick-cd-until');
    const untilInput = app.querySelector('.quick-until');
    const cdZeroRow = app.querySelector('.quick-cd-zero');
    const zeroSelect = app.querySelector('.quick-zero-mode');
    const zeroText = app.querySelector('.quick-zero-text');
    const cdfmtSelect = app.querySelector('.quick-cdfmt');
    const cdTip = app.querySelector('.quick-cd-tip');
    const insertCd = app.querySelector('.quick-insert-cd');
    const insertSlide = app.querySelector('.quick-insert-slide');
    const intervalInput = app.querySelector('.quick-interval');
    const slideCount = app.querySelector('.quick-slide-count');
    const qrKind = app.querySelector('.quick-qr-kind');
    const qrUrl = app.querySelector('.quick-qr-url');
    const qrWifi = app.querySelector('.quick-qr-wifi');
    const qrSsid = app.querySelector('.quick-qr-ssid');
    const qrPass = app.querySelector('.quick-qr-pass');
    const qrSec = app.querySelector('.quick-qr-sec');
    const qrPhone = app.querySelector('.quick-qr-phone');
    const qrText = app.querySelector('.quick-qr-text');
    const qrPos = app.querySelector('.quick-qrpos');
    const qrSize = app.querySelector('.quick-qrsize');
    const qrSizeValue = app.querySelector('.quick-qrsize-value');
    const qrState = app.querySelector('.quick-qr-state');
    field.value = text;
    fgInput.value = `#${fg}`;
    bgInput.value = `#${bg}`;
    hint.textContent = phoneLayout()
        ? canFullscreen()
            ? '点播放全屏，双击切换全屏，返回键退出播放'
            : '点播放全屏，双击退出'
        : '点播放全屏，双击或按 Esc 退出';
    const display = new Display(stage);
    const listeners = [];
    const on = (target, type, fn, options) => {
        target.addEventListener(type, fn, options);
        listeners.push(() => target.removeEventListener(type, fn, options));
    };
    const setValue = (el, value) => {
        if (el.value !== value)
            el.value = value;
    };
    /** The staged settings, as the URL parameters the viewer understands. */
    const linkExtras = () => extrasForLink(extras);
    /** True while the sign has something to show, even without words. */
    const hasContent = () => text.trim() !== '' || countdownActive(extras.countdown) || qrCodePayload(extras.qr) !== '';
    const render = () => {
        const haveContent = hasContent();
        const blank = text.trim() === '';
        stage.classList.toggle('is-empty', !haveContent);
        play.disabled = !haveContent;
        currentName.textContent = effect.name;
        const shown = blank ? (haveContent ? '' : '写点什么') : text;
        display.update(resolveSettings(parseFragment(effectFragment(effect, shown, extras.size, { fg, bg }, linkExtras()))));
        paintExtras();
    };
    const remember = () => {
        writeQuickDraft({ effectId: effect.id, text, fg, bg });
        writeQuickExtras(extras);
    };
    const paintEffects = () => {
        for (const button of effectButtons)
            button.setAttribute('aria-pressed', button.dataset.effect === effect.id ? 'true' : 'false');
    };
    const paintTextHistory = () => {
        historyBox.replaceChildren();
        if (textHistory.length === 0) {
            historyBox.hidden = true;
            return;
        }
        historyBox.hidden = false;
        historyBox.append(h('span', { class: 'quick-history-label' }, '历史'));
        for (const item of textHistory) {
            const chip = h('button', { class: 'quick-history-chip', type: 'button', title: item }, previewText(item));
            chip.addEventListener('click', () => {
                text = item;
                field.value = item;
                remember();
                render();
                field.focus();
                field.setSelectionRange(field.value.length, field.value.length);
            });
            historyBox.append(chip);
        }
    };
    const paintSwatches = () => {
        const rows = [
            ['fg', fgSwatches, colorHistory.fg],
            ['bg', bgSwatches, colorHistory.bg],
        ];
        for (const [kind, box, recent] of rows) {
            const current = kind === 'fg' ? fg : bg;
            const colors = unique([...recent, ...PALETTE[kind]]).slice(0, 8);
            box.replaceChildren();
            box.append(h('span', { class: 'quick-swatch-note' }, recent.length > 0 ? '最近' : '常用'));
            for (const color of colors) {
                const swatch = h('button', {
                    class: 'quick-swatch',
                    type: 'button',
                    'data-color': color,
                    'aria-label': `使用颜色 #${color}`,
                    title: `#${color}`,
                    'aria-pressed': color === current ? 'true' : 'false',
                });
                swatch.style.backgroundColor = `#${color}`;
                box.append(swatch);
            }
        }
    };
    /** Every 更多设置 control, redrawn from `extras`. Never fires an event. */
    const paintExtras = () => {
        const effectFontId = /^[0-6]$/.test(effect.params.font ?? '') ? Number(effect.params.font) : null;
        for (const button of fontButtons) {
            const value = button.dataset.font === 'auto' ? null : Number(button.dataset.font);
            button.setAttribute('aria-pressed', value === extras.font ? 'true' : 'false');
        }
        const ownFont = extras.font !== null;
        fontCurrent.textContent = ownFont
            ? fontName(extras.font)
            : `跟随效果${effectFontId !== null ? ` · ${fontName(effectFontId)}` : ''}`;
        for (const button of animButtons) {
            const value = button.dataset.anim === 'auto' ? null : button.dataset.anim;
            button.setAttribute('aria-pressed', value === extras.anim ? 'true' : 'false');
        }
        animCurrent.textContent =
            extras.anim === null
                ? `跟随效果${effect.params.anim ? ` · ${animLabel(effect.params.anim)}` : ''}`
                : animLabel(extras.anim);
        setValue(speedSelect, extras.speed ?? 'auto');
        setValue(sizeRange, String(extras.size ?? 0));
        sizeValue.textContent = extras.size === null ? '自动铺满' : `字高约 ${Math.round(extras.size)}%`;
        const cd = extras.countdown;
        for (const button of cdModeButtons)
            button.setAttribute('aria-pressed', button.dataset.cd === cd.mode ? 'true' : 'false');
        cdTimerRow.hidden = cd.mode !== 'timer';
        cdUntilRow.hidden = cd.mode !== 'until';
        cdZeroRow.hidden = cd.mode === 'off';
        zeroText.hidden = cd.mode === 'off' || cd.zeroMode !== 'message';
        setValue(timerInput, cd.timer);
        setValue(untilInput, cd.until);
        setValue(zeroSelect, cd.zeroMode);
        setValue(zeroText, cd.zeroText);
        setValue(cdfmtSelect, cd.format);
        const target = countdownTarget(cd);
        const active = countdownActive(cd);
        const typed = (cd.mode === 'timer' ? cd.timer : cd.until).trim();
        cdTip.textContent =
            cd.mode === 'off'
                ? '在文字里写 {countdown}；文字留空时整块显示倒计时。'
                : cd.mode === 'timer'
                    ? active
                        ? '计时从打开屏幕那刻开始；' + (target.timer ? `换算成 ${target.timer}。` : '')
                        : typed
                            ? '时长写法不对：试试 15m、1h30m、30s。'
                            : '填时长，例如 15m、1h30m、30s。'
                    : active
                        ? '到点后按「到点后」的设置处理；服务器不收这个时间。'
                        : typed
                            ? '这个时间读不出来，换一个未来的日期和时间。'
                            : '选一个未来的日期和时间。';
        cdTip.classList.toggle('is-warn', cd.mode !== 'off' && typed !== '' && !active);
        const slides = splitRawSlides(text).length;
        setValue(intervalInput, extras.interval === null ? '' : String(extras.interval));
        slideCount.textContent = `${slides} 页`;
        setValue(qrKind, extras.qr.kind);
        const kind = extras.qr.kind;
        qrUrl.hidden = kind !== 'url';
        qrWifi.hidden = kind !== 'wifi';
        qrPhone.hidden = kind !== 'tel';
        qrText.hidden = kind !== 'text';
        setValue(qrUrl, extras.qr.fields.url);
        setValue(qrSsid, extras.qr.fields.ssid);
        setValue(qrPass, extras.qr.fields.password);
        setValue(qrSec, extras.qr.fields.security);
        setValue(qrPhone, extras.qr.fields.phone);
        setValue(qrText, extras.qr.fields.text);
        // An open network has no password to ask for.
        qrPass.hidden = extras.qr.fields.security === 'nopass';
        setValue(qrPos, extras.qr.pos);
        setValue(qrSize, String(extras.qr.size));
        qrSizeValue.textContent = `${Math.round(extras.qr.size)}%`;
        const payload = qrCodePayload(extras.qr);
        qrState.textContent = payload ? '已开启' : kind === 'text' || kind === 'url' ? '未填写' : '待填写';
        qrState.classList.toggle('is-on', payload !== '');
    };
    let fontsLoaded = false;
    const loadFontSamples = () => {
        if (fontsLoaded)
            return;
        fontsLoaded = true;
        for (const [id] of FONT_CHOICES) {
            void ensureFont(id);
            const sample = app.querySelector(`[data-font-sample="${id}"]`);
            if (sample)
                sample.style.fontFamily = fontStack(id).replace(/"/g, "'");
        }
    };
    // A saved sign with any 更多设置 choice opens the panel, so the reason the
    // screen looks different is visible instead of hidden behind a fold.
    const customised = extras.font !== null ||
        extras.anim !== null ||
        extras.speed !== null ||
        extras.size !== null ||
        extras.interval !== null ||
        extras.countdown.mode !== 'off' ||
        qrCodePayload(extras.qr) !== '';
    if (customised) {
        more.open = true;
        loadFontSamples();
    }
    on(more, 'toggle', () => {
        if (more.open)
            loadFontSamples();
    });
    const setColor = (kind, value, record) => {
        const next = value.replace(/^#/, '').trim().toLowerCase();
        if (!/^[0-9a-f]{6}$/.test(next))
            return;
        if (kind === 'fg') {
            fg = next;
            fgInput.value = `#${next}`;
        }
        else {
            bg = next;
            bgInput.value = `#${next}`;
        }
        if (record)
            colorHistory = addColorHistory(kind, next);
        paintSwatches();
        remember();
        render();
    };
    const selectEffect = (next) => {
        if (next.id === effect.id)
            return;
        const previous = effect;
        const wasSample = text === previous.sample;
        const fgWasDefault = fg === effectHex(previous, 'fg', light);
        const bgWasDefault = bg === effectHex(previous, 'bg', light);
        effect = next;
        if (wasSample) {
            text = next.sample;
            field.value = text;
        }
        if (fgWasDefault)
            fg = effectHex(next, 'fg', light);
        if (bgWasDefault)
            bg = effectHex(next, 'bg', light);
        fgInput.value = `#${fg}`;
        bgInput.value = `#${bg}`;
        paintEffects();
        paintSwatches();
        remember();
        render();
    };
    const rememberText = () => {
        textHistory = addTextHistory(text);
        paintTextHistory();
    };
    const rememberColors = () => {
        colorHistory = addColorHistory('fg', fg);
        colorHistory = addColorHistory('bg', bg);
        paintSwatches();
    };
    const playNow = () => {
        if (!hasContent())
            return;
        rememberText();
        rememberColors();
        remember();
        sessionStorage.setItem(VIEWER_RETURN_KEY, location.href);
        /* go() (pushState) rather than location.assign: staying in this document
           keeps the tap's transient activation, so the viewer enters true
           fullscreen the moment it mounts. */
        go(`/#${effectFragment(effect, text, extras.size, { fg, bg }, linkExtras())}`);
    };
    /** The sign's own address, the thing to hand to another screen. */
    const signUrl = () => new URL(sitePath(`/#${effectFragment(effect, text, extras.size, { fg, bg }, linkExtras())}`), location.href).href;
    const copySign = async () => {
        const ok = await copyText(signUrl());
        toast(ok ? '链接已复制' : '复制失败，请手动选择链接');
    };
    let shareDialog = null;
    let shareBox = null;
    let shareLink = null;
    let shareCopy = null;
    let shareNote = null;
    const ensureShareDialog = () => {
        if (shareDialog)
            return;
        const box = h('div', { class: 'quick-share-code' });
        const note = h('p', { class: 'quick-share-note' });
        const link = h('input', {
            class: 'quick-input quick-share-url',
            type: 'text',
            readonly: true,
            'aria-label': '牌子的链接',
        });
        const copy = h('button', { class: 'btn btn-primary', type: 'button' }, '复制链接');
        const close = h('button', { class: 'btn', type: 'button' }, '关闭');
        const dialog = h('dialog', { class: 'quick-share-dialog', 'aria-label': '分享这块牌子' }, h('h2', {}, '在另一块屏幕上打开'), box, link, note, h('div', { class: 'quick-share-actions' }, copy, close));
        // The toast lives under a modal's top layer, so the button itself says it
        // worked while the sheet stays open.
        let copiedTimer = 0;
        copy.addEventListener('click', async () => {
            const ok = await copyText(link.value || signUrl());
            copy.textContent = ok ? '已复制' : '复制失败';
            clearTimeout(copiedTimer);
            copiedTimer = window.setTimeout(() => {
                copy.textContent = '复制链接';
            }, 1600);
        });
        link.addEventListener('focus', () => link.select());
        close.addEventListener('click', () => dialog.close());
        // A click that reaches the dialog itself landed on the backdrop.
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog)
                dialog.close();
        });
        document.body.append(dialog);
        shareDialog = dialog;
        shareBox = box;
        shareLink = link;
        shareCopy = copy;
        shareNote = note;
    };
    const openShare = async () => {
        ensureShareDialog();
        const url = signUrl();
        if (shareLink)
            shareLink.value = url;
        // The QR chunk (~20 kB) only loads when someone asks for a code.
        const { createQrSvg } = await import('../render/qr.js');
        const svg = createQrSvg(url);
        shareBox?.replaceChildren(svg ?? h('p', { class: 'quick-share-long' }, '链接太长，二维码装不下。复制上面的链接发给另一块屏幕。'));
        if (shareNote) {
            shareNote.textContent = svg
                ? url.length > 600
                    ? '链接很长，二维码比较密，扫码时把相机靠近一点，或者用「复制链接」。'
                    : '用另一块屏幕的相机扫描，打开就是同一块牌子。'
                : '这个牌子链接太长，二维码装不下；用「复制链接」发给另一块屏幕。';
        }
        if (!shareDialog?.open)
            shareDialog?.showModal();
        if (shareLink)
            shareLink.scrollLeft = 0;
        // Focus the primary action, not the long URL, so the field starts at the
        // beginning instead of scrolled to its tail.
        shareCopy?.focus();
    };
    let dialog = null;
    const connectOption = (action, title, detail) => h('button', { class: 'quick-connect-option', type: 'button', 'data-connect': action }, h('strong', {}, title), h('span', {}, detail));
    const handoff = (mode) => {
        go(mode === 'scan' ? '/?role=control' : '/?role=host');
    };
    const onConnect = (action) => {
        if (action === 'control-scan' || action === 'control-show') {
            if (!hasContent()) {
                toast('先写点文字');
                return;
            }
            rememberText();
            rememberColors();
            remember();
            handoff(action === 'control-scan' ? 'scan' : 'show');
            return;
        }
        if (action === 'player-scan')
            go('/?role=player');
        else if (action === 'player-show')
            go('/?role=join');
    };
    const openConnect = (mode) => {
        rememberText();
        rememberColors();
        remember();
        if (!dialog) {
            dialog = h('dialog', { class: 'quick-connect', 'aria-label': '连接屏幕' }, h('h2', {}, '连接屏幕'), h('p', { class: 'quick-connect-lead' }, '牌子已经准备好了。选择这块设备接下来要做的事。'), h('section', { class: 'quick-connect-group', 'data-group': 'control' }, h('h3', {}, '控制其他屏幕'), h('p', { class: 'quick-connect-note', hidden: true }, '先写上文字，才能控制其他屏幕。'), h('div', { class: 'quick-connect-options' }, connectOption('control-scan', '我来扫播放端', '用这台设备扫播放端的码'), connectOption('control-show', '让播放端扫我', '出示二维码，播放端扫码加入'))), h('section', { class: 'quick-connect-group', 'data-group': 'player' }, h('h3', {}, '让这块屏幕播放'), h('div', { class: 'quick-connect-options' }, connectOption('player-scan', '等待控制端扫码', '出示本机二维码，等控制端添加'), connectOption('player-show', '扫控制端加入', '扫控制端的码，或输入 6 位编号'))), h('button', { class: 'btn quick-connect-close', type: 'button', 'data-close': 'true' }, '取消'));
            dialog.addEventListener('click', (event) => {
                const target = event.target;
                if (target?.closest('[data-close]')) {
                    dialog?.close();
                    return;
                }
                const option = target?.closest('[data-connect]');
                if (!option)
                    return;
                const action = option.dataset.connect ?? '';
                dialog?.close();
                onConnect(action);
            });
            dialog.addEventListener('click', (event) => {
                if (event.target === dialog)
                    dialog?.close();
            });
            document.body.append(dialog);
        }
        // Each entry point asks one question, so the sheet shows only its own group.
        for (const group of dialog.querySelectorAll('[data-group]'))
            group.hidden = group.dataset.group !== mode;
        // Being a player never needs words; controlling another screen does.
        for (const option of dialog.querySelectorAll('[data-connect^="control"]'))
            option.disabled = !hasContent();
        const note = dialog.querySelector('.quick-connect-note');
        if (note)
            note.hidden = hasContent();
        if (!dialog.open)
            dialog.showModal();
    };
    const openControl = () => openConnect('control');
    const openPlayer = () => openConnect('player');
    const onRailClick = (event) => {
        const button = event.target?.closest('.quick-effect');
        if (!button)
            return;
        const next = effectById(button.dataset.effect ?? '');
        if (next)
            selectEffect(next);
    };
    const onSwatchClick = (kind) => (event) => {
        const button = event.target?.closest('[data-color]');
        if (button?.dataset.color)
            setColor(kind, button.dataset.color, true);
    };
    const fgSwatchClick = onSwatchClick('fg');
    const bgSwatchClick = onSwatchClick('bg');
    const onHistoryBlur = () => {
        // Showing the history row for the first time moves everything below the
        // field down while the tap is still in progress, so the next control would
        // take the mouseup instead of the click. Repaint only a row that is
        // already on screen; the typed words are stored either way and appear the
        // next time the page shows them.
        const shown = !historyBox.hidden;
        textHistory = addTextHistory(text);
        if (shown)
            paintTextHistory();
    };
    const onFgInput = () => setColor('fg', fgInput.value, false);
    const onBgInput = () => setColor('bg', bgInput.value, false);
    const onFgChange = () => {
        colorHistory = addColorHistory('fg', fg);
        paintSwatches();
    };
    const onBgChange = () => {
        colorHistory = addColorHistory('bg', bg);
        paintSwatches();
    };
    // --- 更多设置 handlers
    const onFontClick = (event) => {
        const button = event.target?.closest('[data-font]');
        if (!button)
            return;
        extras.font = button.dataset.font === 'auto' ? null : Number(button.dataset.font);
        remember();
        render();
    };
    const onAnimClick = (event) => {
        const button = event.target?.closest('[data-anim]');
        if (!button)
            return;
        extras.anim = button.dataset.anim === 'auto' ? null : (button.dataset.anim ?? null);
        remember();
        render();
    };
    const onSpeed = () => {
        extras.speed = speedSelect.value === 'auto' ? null : speedSelect.value;
        remember();
        render();
    };
    const onSizeInput = () => {
        const value = Number(sizeRange.value);
        extras.size = value >= SIZE_MIN ? Math.min(SIZE_MAX, value) : null;
        sizeValue.textContent = extras.size === null ? '自动铺满' : `字高约 ${Math.round(extras.size)}%`;
        remember();
        display.setSize(extras.size === null ? null : { value: extras.size, unit: 'vh' });
    };
    const onSizeChange = () => render();
    const setCountdownMode = (mode) => {
        if (extras.countdown.mode === mode)
            return;
        const wasOff = extras.countdown.mode === 'off';
        extras.countdown.mode = mode;
        // Turning a countdown on with words already written would show nothing;
        // put the token in so the countdown is actually there.
        if (wasOff && mode !== 'off' && text.trim() !== '' && !text.includes('{countdown}')) {
            text = `${text}${text.endsWith('\n') ? '' : '\n'}{countdown}`;
            field.value = text;
        }
        remember();
        render();
    };
    const onCdModeClick = (event) => {
        const button = event.target?.closest('[data-cd]');
        if (!button)
            return;
        setCountdownMode((button.dataset.cd ?? 'off'));
    };
    const onTimerInput = () => {
        extras.countdown.timer = timerInput.value;
        remember();
        render();
    };
    const onTimerPreset = (event) => {
        const button = event.target?.closest('[data-timer]');
        if (!button)
            return;
        extras.countdown.timer = button.dataset.timer ?? '';
        remember();
        render();
    };
    const onUntilInput = () => {
        extras.countdown.until = untilInput.value;
        remember();
        render();
    };
    const onZeroMode = () => {
        extras.countdown.zeroMode = zeroSelect.value;
        remember();
        render();
    };
    const onZeroText = () => {
        extras.countdown.zeroText = zeroText.value;
        remember();
        render();
    };
    const onCdFormat = () => {
        extras.countdown.format = cdfmtSelect.value === 'colon' ? 'colon' : 'label';
        remember();
        render();
    };
    const insertAtCursor = (insert) => {
        const start = field.selectionStart ?? text.length;
        const end = field.selectionEnd ?? start;
        field.value = text.slice(0, start) + insert + text.slice(end);
        const caret = start + insert.length;
        text = field.value;
        field.focus();
        field.setSelectionRange(caret, caret);
        remember();
        render();
    };
    const onInsertCd = () => insertAtCursor('{countdown}');
    const onInsertSlide = () => insertAtCursor(' || ');
    const onInterval = () => {
        const value = Number(intervalInput.value);
        extras.interval =
            intervalInput.value.trim() !== '' && Number.isInteger(value) && value >= 1 ? Math.min(MAX_SECONDS, value) : null;
        remember();
        render();
    };
    const onQrKind = () => {
        extras.qr.kind = qrKind.value;
        remember();
        render();
    };
    const onQrText = () => {
        extras.qr.fields.text = qrText.value;
        remember();
        render();
    };
    const onQrUrl = () => {
        const raw = qrUrl.value.trim();
        // A pasted Wi-Fi or call payload switches the form over instead of sitting
        // in the link field as nonsense.
        if (/^(wifi|tel):/i.test(raw)) {
            const parsed = parseQr(raw);
            if (parsed.kind === 'wifi' || parsed.kind === 'tel') {
                extras.qr.kind = parsed.kind;
                extras.qr.fields = { ...extras.qr.fields, ...parsed.fields };
                qrUrl.value = '';
                remember();
                render();
                return;
            }
        }
        extras.qr.fields.url = qrUrl.value;
        remember();
        render();
    };
    const onQrSsid = () => {
        extras.qr.fields.ssid = qrSsid.value;
        remember();
        render();
    };
    const onQrPass = () => {
        extras.qr.fields.password = qrPass.value;
        remember();
        render();
    };
    const onQrSec = () => {
        extras.qr.fields.security = qrSec.value;
        remember();
        render();
    };
    const onQrPhone = () => {
        extras.qr.fields.phone = qrPhone.value;
        remember();
        render();
    };
    const onQrPos = () => {
        extras.qr.pos = qrPos.value;
        remember();
        render();
    };
    const onQrSize = () => {
        extras.qr.size = Number(qrSize.value);
        remember();
        render();
    };
    const onCopy = () => void copySign();
    const onShare = () => void openShare();
    rail.addEventListener('click', onRailClick);
    fgSwatches.addEventListener('click', fgSwatchClick);
    bgSwatches.addEventListener('click', bgSwatchClick);
    field.addEventListener('input', () => {
        text = field.value;
        remember();
        render();
    });
    field.addEventListener('blur', onHistoryBlur);
    fgInput.addEventListener('input', onFgInput);
    bgInput.addEventListener('input', onBgInput);
    fgInput.addEventListener('change', onFgChange);
    bgInput.addEventListener('change', onBgChange);
    play.addEventListener('click', playNow);
    remote.addEventListener('click', openControl);
    playerLink.addEventListener('click', openPlayer);
    copyBtn.addEventListener('click', onCopy);
    shareBtn.addEventListener('click', onShare);
    on(fontRail, 'click', onFontClick);
    on(animRail, 'click', onAnimClick);
    on(speedSelect, 'change', onSpeed);
    on(sizeRange, 'input', onSizeInput);
    on(sizeRange, 'change', onSizeChange);
    on(cdModes, 'click', onCdModeClick);
    for (const preset of timerPresets)
        on(preset, 'click', onTimerPreset);
    on(timerInput, 'input', onTimerInput);
    on(untilInput, 'input', onUntilInput);
    on(zeroSelect, 'change', onZeroMode);
    on(zeroText, 'input', onZeroText);
    on(cdfmtSelect, 'change', onCdFormat);
    on(insertCd, 'click', onInsertCd);
    on(insertSlide, 'click', onInsertSlide);
    on(intervalInput, 'input', onInterval);
    on(qrKind, 'change', onQrKind);
    on(qrUrl, 'input', onQrUrl);
    on(qrSsid, 'input', onQrSsid);
    on(qrPass, 'input', onQrPass);
    on(qrSec, 'change', onQrSec);
    on(qrPhone, 'input', onQrPhone);
    on(qrText, 'input', onQrText);
    on(qrPos, 'change', onQrPos);
    on(qrSize, 'input', onQrSize);
    // The header's installer download: show the QR dialog instead of leaving
    // the page (a plain download would also work - the href is the APK).
    const onAppClick = (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
        const target = event.target;
        if (!target?.closest?.('a[data-apk]'))
            return;
        event.preventDefault();
        void openApkDialog();
    };
    app.addEventListener('click', onAppClick);
    paintEffects();
    paintTextHistory();
    paintSwatches();
    render();
    return {
        destroy() {
            rail.removeEventListener('click', onRailClick);
            fgSwatches.removeEventListener('click', fgSwatchClick);
            bgSwatches.removeEventListener('click', bgSwatchClick);
            field.removeEventListener('blur', onHistoryBlur);
            fgInput.removeEventListener('input', onFgInput);
            bgInput.removeEventListener('input', onBgInput);
            fgInput.removeEventListener('change', onFgChange);
            bgInput.removeEventListener('change', onBgChange);
            play.removeEventListener('click', playNow);
            remote.removeEventListener('click', openControl);
            playerLink.removeEventListener('click', openPlayer);
            copyBtn.removeEventListener('click', onCopy);
            shareBtn.removeEventListener('click', onShare);
            app.removeEventListener('click', onAppClick);
            for (const off of listeners)
                off();
            if (dialog?.open)
                dialog.close();
            dialog?.remove();
            dialog = null;
            if (shareDialog?.open)
                shareDialog.close();
            shareDialog?.remove();
            shareDialog = null;
            display.destroy();
        },
    };
}
