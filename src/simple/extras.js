import { buildQr, emptyQrFields, normalizeUrl, WIFI_SECURITY, } from '../state/qr-payload.js';
import { ANIMATIONS, MAX_SECONDS, QR_POSITIONS, QR_SIZE_MAX, QR_SIZE_MIN, SPEEDS, formatTimer, parseTimer, parseUntil, } from '../state/params.js';
/** Smallest and largest size the composer's slider offers, in vh. */
export const SIZE_MIN = 4;
export const SIZE_MAX = 70;
/** The QR kinds the composer offers. */
export const COMPOSER_QR_KINDS = ['url', 'wifi', 'tel', 'text'];
/** Font choices, keyed by the numbered `font` parameter. */
export const FONT_CHOICES = [
    [0, '系统字体'],
    [1, 'Inter'],
    [2, 'Montserrat'],
    [3, 'Roboto Slab'],
    [4, 'Bebas Neue'],
    [5, 'JetBrains Mono'],
    [6, 'Caveat'],
];
/** Motions offered in the composer. `draw` needs a wall and stays out. */
export const ANIM_CHOICES = [
    ['none', '静止'],
    ['pulse', '呼吸'],
    ['flash', '闪烁'],
    ['shake', '抖动'],
    ['bounce', '弹跳'],
    ['scroll', '横向滚动'],
    ['crawl', '向上滚动'],
    ['typewriter', '打字机'],
    ['fadein', '淡入'],
    ['rainbow', '彩虹'],
];
export const COUNTDOWN_MODES = [
    ['off', '关闭'],
    ['timer', '定时长'],
    ['until', '到时刻'],
];
export const ZERO_MODES = [
    ['freeze', '停在 0'],
    ['hide', '隐藏'],
    ['message', '显示文字'],
];
export const QR_KIND_LABELS = {
    url: '链接',
    wifi: 'Wi-Fi',
    tel: '电话',
    sms: '短信',
    email: '邮件',
    geo: '地点',
    text: '文字',
};
export const QR_POS_LABELS = {
    below: '文字下方',
    br: '右下角',
    bl: '左下角',
    tr: '右上角',
    tl: '左上角',
};
export function animLabel(id) {
    return ANIM_CHOICES.find(([key]) => key === id)?.[1] ?? id ?? '';
}
export function defaultQuickExtras() {
    return {
        font: null,
        anim: null,
        speed: null,
        size: null,
        interval: null,
        countdown: { mode: 'off', timer: '15m', until: '', zeroMode: 'freeze', zeroText: '', format: 'label' },
        qr: { kind: 'url', fields: emptyQrFields(), pos: 'below', size: 25 },
    };
}
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const asString = (value, fallback = '') => (typeof value === 'string' ? value : fallback);
function asInt(value, min, max) {
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;
}
function oneOf(list, value, fallback) {
    return typeof value === 'string' && list.includes(value) ? value : fallback;
}
function sanitizeFields(value) {
    const raw = isRecord(value) ? value : {};
    const fields = emptyQrFields();
    const textKeys = ['url', 'ssid', 'password', 'phone', 'body', 'email', 'subject', 'lat', 'lng', 'text'];
    for (const key of textKeys) {
        const item = raw[key];
        if (typeof item === 'string')
            fields[key] = item;
    }
    fields.security = oneOf(WIFI_SECURITY, raw.security, 'WPA');
    fields.hidden = raw.hidden === true;
    return fields;
}
/**
 * Coerce anything read from storage (or a half-written draft) into the shape
 * the composer and the viewer can trust. Every field falls back on its own,
 * so a single bad value never loses the rest of the sign.
 */
export function sanitizeQuickExtras(value) {
    const out = defaultQuickExtras();
    if (!isRecord(value))
        return out;
    out.font = asInt(value.font, 0, 6);
    out.anim =
        typeof value.anim === 'string' && ANIMATIONS.includes(value.anim) ? value.anim : null;
    out.speed = typeof value.speed === 'string' && SPEEDS.includes(value.speed) ? value.speed : null;
    const size = typeof value.size === 'number' && Number.isFinite(value.size) ? value.size : null;
    out.size = size !== null && size >= SIZE_MIN && size <= SIZE_MAX ? Math.round(size * 10) / 10 : null;
    const interval = asInt(value.interval, 1, MAX_SECONDS);
    out.interval = interval;
    if (isRecord(value.countdown)) {
        const cd = value.countdown;
        out.countdown = {
            mode: oneOf(['off', 'timer', 'until'], cd.mode, 'off'),
            timer: asString(cd.timer, out.countdown.timer).slice(0, 40),
            until: asString(cd.until).slice(0, 40),
            zeroMode: oneOf(['freeze', 'hide', 'message'], cd.zeroMode, 'freeze'),
            zeroText: asString(cd.zeroText).slice(0, 200),
            format: oneOf(['label', 'colon'], cd.format, 'label'),
        };
    }
    if (isRecord(value.qr)) {
        const qr = value.qr;
        out.qr = {
            kind: oneOf(COMPOSER_QR_KINDS, qr.kind, 'url'),
            fields: sanitizeFields(qr.fields),
            pos: oneOf(QR_POSITIONS, qr.pos, 'below'),
            size: asInt(qr.size, QR_SIZE_MIN, QR_SIZE_MAX) ?? out.qr.size,
        };
    }
    return out;
}
/** The local time a `datetime-local` field holds, written as UTC for the URL. */
export function untilToIso(value) {
    const date = parseUntil(value.trim());
    return date ? date.toISOString().replace(/\.\d{3}Z$/, 'Z') : '';
}
/** Whether the countdown has a usable target, so an empty message still shows. */
export function countdownActive(countdown) {
    if (countdown.mode === 'timer')
        return parseTimer(countdown.timer) !== null;
    if (countdown.mode === 'until')
        return parseUntil(countdown.until) !== null;
    return false;
}
/** The `until`/`timer` pair for the URL, canonically written. */
export function countdownTarget(countdown) {
    if (countdown.mode === 'timer') {
        const seconds = parseTimer(countdown.timer);
        return { until: null, timer: seconds === null ? null : formatTimer(seconds) };
    }
    if (countdown.mode === 'until') {
        const iso = untilToIso(countdown.until);
        return { until: iso || null, timer: null };
    }
    return { until: null, timer: null };
}
/** The text the QR code holds, or '' when the fields are not filled in yet. */
export function qrCodePayload(qr) {
    if (qr.kind === 'url')
        return normalizeUrl(qr.fields.url);
    if (qr.kind === 'wifi')
        return buildQr('wifi', qr.fields);
    if (qr.kind === 'tel')
        return buildQr('tel', qr.fields);
    if (qr.kind === 'text')
        return buildQr('text', qr.fields);
    return '';
}
/**
 * Translate the stored settings into the extra URL parameters the effects
 * module accepts. Inactive pieces stay null so the effect's own look wins.
 */
export function extrasForLink(extras) {
    const out = {
        font: extras.font,
        anim: extras.anim,
        speed: extras.speed,
        interval: extras.interval,
    };
    const target = countdownTarget(extras.countdown);
    out.timer = target.timer;
    out.until = target.until;
    if (extras.countdown.mode !== 'off') {
        out.cdfmt = extras.countdown.format;
        if (extras.countdown.zeroMode === 'hide')
            out.zero = 'hide';
        else if (extras.countdown.zeroMode === 'message')
            out.zero = extras.countdown.zeroText.trim();
    }
    const qr = qrCodePayload(extras.qr);
    if (qr) {
        out.qr = qr;
        out.qrpos = extras.qr.pos;
        out.qrsize = extras.qr.size;
    }
    return out;
}
