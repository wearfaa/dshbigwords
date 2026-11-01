import { parseSize } from './size.js';
import { parseWall } from '../wall.js';
export const ANIMATIONS = ['none', 'pulse', 'flash', 'shake', 'bounce', 'scroll', 'crawl', 'typewriter', 'fadein', 'rainbow', 'draw'];
export const SPEEDS = ['slow', 'normal', 'fast'];
export const QR_POSITIONS = ['tl', 'tr', 'bl', 'br', 'below'];
export const IMG_POSITIONS = ['bg', 'full', 'above', 'below'];
export const CD_FORMATS = ['label', 'colon'];
/** Canonical parameter order and the default value of each, as written in a URL. */
export const PARAM_DEFAULTS = {
    bg: 'auto',
    fg: 'auto',
    font: '0',
    size: 'auto',
    'size-min': '',
    'size-max': '',
    pad: '5',
    anim: 'none',
    speed: 'normal',
    ratio: '',
    qr: '',
    qrpos: 'br',
    qrsize: '25',
    img: '',
    imgpos: 'bg',
    refresh: '',
    until: '',
    timer: '',
    cdfmt: 'label',
    zero: 'freeze',
    interval: '5',
    wake: 'on',
    wall: '',
    draw: '0',
};
export const PARAM_ORDER = Object.keys(PARAM_DEFAULTS);
const HEX_RE = /^[0-9a-f]{6}$/i;
const INT_RE = /^\d+$/;
function parsePace(v) {
    const n = Number(v?.trim() ?? '');
    if (!Number.isFinite(n) || n <= 0)
        return null;
    return Math.min(4, Math.max(0.25, n));
}
function oneOf(list, v, def) {
    const lv = v?.trim().toLowerCase();
    return list.includes(lv ?? '') ? lv : def;
}
function hex(v) {
    const s = v?.trim().replace(/^#/, '') ?? '';
    return HEX_RE.test(s) ? s.toLowerCase() : null;
}
function posInt(v) {
    const s = v?.trim() ?? '';
    if (!INT_RE.test(s))
        return null;
    const n = parseInt(s, 10);
    return n > 0 && Number.isSafeInteger(n) ? n : null;
}
/** A lucky-draw seed: any whole number, 0 when absent or unreadable. */
function seedInt(v) {
    const n = parseInt(v?.trim() ?? '', 10);
    return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
/** Longest `refresh` or `interval`, in seconds. Browsers fire timers set past ~24.8 days at once. */
export const MAX_SECONDS = 86400;
function seconds(v) {
    const n = posInt(v);
    return n === null ? null : Math.min(n, MAX_SECONDS);
}
export function parsePad(v) {
    if (v === undefined)
        return null;
    const parts = v.split(',').map((p) => p.trim());
    if (![1, 2, 4].includes(parts.length))
        return null;
    const nums = parts.map((p) => (/^\d+(\.\d+)?$/.test(p) ? parseFloat(p) : NaN));
    if (nums.some((n) => !Number.isFinite(n) || n < 0 || n >= 50))
        return null;
    if (nums.length === 1)
        return [nums[0], nums[0], nums[0], nums[0]];
    if (nums.length === 2)
        return [nums[0], nums[1], nums[0], nums[1]];
    return nums;
}
/** Shortest CSS-shorthand form of a padding tuple. */
export function formatPad(p) {
    const [t, r, b, l] = p.map((n) => String(Math.round(n * 100) / 100));
    if (t === r && r === b && b === l)
        return t;
    if (t === b && r === l)
        return `${t},${r}`;
    return `${t},${r},${b},${l}`;
}
export function parseRatio(v) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)\s*$/i.exec(v ?? '');
    if (!m)
        return null;
    const w = parseFloat(m[1]);
    const h = parseFloat(m[2]);
    return w > 0 && h > 0 ? [w, h] : null;
}
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?)?(Z|[+-]\d{2}:?\d{2})?$/i;
/** ISO 8601 datetime. Without a zone designator it is interpreted in local time. */
export function parseUntil(v) {
    const m = ISO_RE.exec(v?.trim() ?? '');
    if (!m)
        return null;
    const [, y, mo, d, h = '0', mi = '0', s = '0', ms = '0', zone] = m;
    const parts = [+y, +mo - 1, +d, +h, +mi, +s, +ms.padEnd(3, '0')];
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59 || +s > 59)
        return null;
    let date;
    if (zone) {
        let offset = 0;
        if (zone.toUpperCase() !== 'Z') {
            const z = zone.replace(':', '');
            offset = (z[0] === '-' ? -1 : 1) * (parseInt(z.slice(1, 3), 10) * 60 + parseInt(z.slice(3, 5), 10));
        }
        date = new Date(Date.UTC(...parts) - offset * 60_000);
    }
    else {
        date = new Date(...parts);
    }
    // Reject impossible dates such as Feb 30.
    const check = zone ? new Date(Date.UTC(...parts)) : date;
    const day = zone ? check.getUTCDate() : check.getDate();
    if (Number.isNaN(date.getTime()) || day !== +d)
        return null;
    return date;
}
/** Longest `timer`, in seconds (99 days). */
export const MAX_TIMER = 99 * 86400;
const UNIT_SECONDS = { d: 86400, h: 3600, m: 60, s: 1 };
/**
 * A `timer` length in seconds: a whole number of seconds (`14400`), or amounts
 * of d, h, m and s in any order (`4h`, `1h30m`, `30m1h`). Repeated units add up
 * and a unit may overflow into the next (`90m` is 1h 30m). Longer than
 * MAX_TIMER counts as MAX_TIMER.
 */
export function parseTimer(v) {
    const str = v?.trim().toLowerCase().replace(/\s+/g, '') ?? '';
    let total;
    if (INT_RE.test(str))
        total = parseInt(str, 10);
    else if (/^(\d+[dhms])+$/.test(str)) {
        total = 0;
        for (const [, n, unit] of str.matchAll(/(\d+)([dhms])/g))
            total += parseInt(n, 10) * UNIT_SECONDS[unit];
    }
    else
        return null;
    return total > 0 ? Math.min(total, MAX_TIMER) : null;
}
/** Seconds as the shortest `timer` value, largest unit first (`2d4h`, `1h30m`). */
export function formatTimer(total) {
    let rest = Math.max(0, Math.floor(total));
    let out = '';
    for (const [unit, size] of Object.entries(UNIT_SECONDS)) {
        const n = Math.floor(rest / size);
        rest -= n * size;
        if (n)
            out += `${n}${unit}`;
    }
    return out;
}
/**
 * `until` and `timer` are mutually exclusive: whichever comes first in the URL
 * is used and the other is ignored.
 */
export function countdownSource(params) {
    for (const k of Object.keys(params)) {
        if ((k === 'until' || k === 'timer') && params[k].trim() !== '')
            return k;
    }
    return null;
}
/** Smallest and largest `qrsize`, in percent of the display's shorter side. */
export const QR_SIZE_MIN = 10;
export const QR_SIZE_MAX = 50;
function qrSize(v) {
    const n = posInt(v);
    return n === null ? 25 : Math.min(QR_SIZE_MAX, Math.max(QR_SIZE_MIN, n));
}
function url(v) {
    const s = v?.trim() ?? '';
    return s ? s : null;
}
function imageUrl(v) {
    const s = url(v);
    if (!s)
        return null;
    return /^(https?:\/\/|data:image\/)/i.test(s) ? s : null;
}
export function resolveSettings(state) {
    const p = state.params;
    const size = p.size?.trim().toLowerCase() === 'auto' ? null : parseSize(p.size ?? '');
    const zeroRaw = p.zero ?? '';
    const zeroKey = zeroRaw.trim().toLowerCase();
    const source = countdownSource(p);
    const zero = zeroKey === 'hide' ? { kind: 'hide' } : zeroKey === 'freeze' || zeroRaw.trim() === '' ? { kind: 'freeze' } : { kind: 'message', message: zeroRaw };
    return {
        message: state.message,
        bg: hex(p.bg),
        fg: hex(p.fg),
        font: /^[0-6]$/.test(p.font?.trim() ?? '') ? parseInt(p.font, 10) : 0,
        size,
        sizeMin: parseSize(p['size-min'] ?? ''),
        sizeMax: parseSize(p['size-max'] ?? ''),
        pad: parsePad(p.pad) ?? [5, 5, 5, 5],
        anim: oneOf(ANIMATIONS, p.anim, 'none'),
        speed: oneOf(SPEEDS, p.speed, 'normal'),
        pace: parsePace(p.pace),
        ratio: parseRatio(p.ratio),
        qr: url(p.qr),
        qrpos: oneOf(QR_POSITIONS, p.qrpos, 'br'),
        qrsize: qrSize(p.qrsize),
        img: imageUrl(p.img),
        imgpos: oneOf(IMG_POSITIONS, p.imgpos, 'bg'),
        refresh: seconds(p.refresh),
        until: source === 'until' ? parseUntil(p.until) : null,
        timer: source === 'timer' ? parseTimer(p.timer) : null,
        cdfmt: oneOf(CD_FORMATS, p.cdfmt, 'label'),
        zero,
        interval: seconds(p.interval) ?? 5,
        wake: (p.wake?.trim().toLowerCase() ?? 'on') !== 'off',
        wall: parseWall(p.wall),
        drawSeed: seedInt(p.draw),
    };
}
/** Drop params that are empty or equal to their default, so generated URLs stay short. */
export function pruneDefaults(params) {
    const out = {};
    for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v.trim() === '')
            continue;
        const def = PARAM_DEFAULTS[k];
        if (def !== undefined && v.trim().toLowerCase() === def)
            continue;
        if (k === 'pad' && formatPad(parsePad(v) ?? []) === '5')
            continue;
        out[k] = v;
    }
    return out;
}
