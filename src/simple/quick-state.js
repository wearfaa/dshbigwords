import { sanitizeQuickExtras } from './extras.js';
import { EFFECTS, effectById, effectHex } from './effects.js';
const DRAFT_KEY = 'bw-quick-draft';
const EXTRAS_KEY = 'bw-quick-extras';
const TEXT_HISTORY_KEY = 'bw-quick-texts';
const COLOR_HISTORY_KEY = 'bw-quick-colors';
const TEXT_LIMIT = 10;
const COLOR_LIMIT = 8;
function rawGet(key) {
    try {
        return localStorage.getItem(key) ?? sessionStorage.getItem(key);
    }
    catch {
        return null;
    }
}
function rawSet(key, value) {
    try {
        localStorage.setItem(key, value);
    }
    catch {
        try {
            sessionStorage.setItem(key, value);
        }
        catch {
            // Private mode can refuse both. The page still works for this visit.
        }
    }
}
function hexOrNull(value) {
    if (typeof value !== 'string')
        return null;
    const raw = value.replace(/^#/, '').trim().toLowerCase();
    return /^[0-9a-f]{6}$/.test(raw) ? raw : null;
}
function unique(values) {
    return [...new Set(values)];
}
/** The first-visit draft: the poster effect and its sample words. */
export function defaultQuickDraft(light) {
    const effect = EFFECTS[0];
    return {
        effectId: effect.id,
        text: effect.sample,
        fg: effectHex(effect, 'fg', light),
        bg: effectHex(effect, 'bg', light),
    };
}
export function readQuickDraft(light) {
    const raw = rawGet(DRAFT_KEY);
    if (!raw)
        return null;
    try {
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object')
            return null;
        const effect = effectById(typeof data.effectId === 'string' ? data.effectId : '') ?? EFFECTS[0];
        return {
            effectId: effect.id,
            text: typeof data.text === 'string' ? data.text : effect.sample,
            fg: hexOrNull(data.fg) ?? effectHex(effect, 'fg', light),
            bg: hexOrNull(data.bg) ?? effectHex(effect, 'bg', light),
        };
    }
    catch {
        return null;
    }
}
export function writeQuickDraft(draft) {
    const effect = effectById(draft.effectId) ?? EFFECTS[0];
    const safe = {
        effectId: effect.id,
        text: draft.text,
        fg: hexOrNull(draft.fg) ?? effectHex(effect, 'fg', false),
        bg: hexOrNull(draft.bg) ?? effectHex(effect, 'bg', false),
    };
    rawSet(DRAFT_KEY, JSON.stringify(safe));
}
/**
 * The 更多设置 choices (font, motion, countdown, slides, QR code) live under
 * their own key: they belong to the sign, not to one effect, and a draft
 * without them still loads the way it always did.
 */
export function readQuickExtras() {
    const raw = rawGet(EXTRAS_KEY);
    if (!raw)
        return null;
    try {
        return sanitizeQuickExtras(JSON.parse(raw));
    }
    catch {
        return null;
    }
}
export function writeQuickExtras(extras) {
    rawSet(EXTRAS_KEY, JSON.stringify(sanitizeQuickExtras(extras)));
}
/** Recent words, newest first. Only complete strings are kept. */
export function readTextHistory() {
    const raw = rawGet(TEXT_HISTORY_KEY);
    if (!raw)
        return [];
    try {
        const data = JSON.parse(raw);
        if (!Array.isArray(data))
            return [];
        return unique(data
            .filter((item) => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean)).slice(0, TEXT_LIMIT);
    }
    catch {
        return [];
    }
}
export function addTextHistory(text) {
    const value = text.trim();
    const list = readTextHistory();
    if (!value)
        return list;
    const next = [value, ...list.filter((item) => item !== value)].slice(0, TEXT_LIMIT);
    rawSet(TEXT_HISTORY_KEY, JSON.stringify(next));
    return next;
}
/** Recent text and background colors, newest first, kept apart. */
export function readColorHistory() {
    const raw = rawGet(COLOR_HISTORY_KEY);
    if (!raw)
        return { fg: [], bg: [] };
    try {
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object')
            return { fg: [], bg: [] };
        const clean = (value) => Array.isArray(value)
            ? unique(value.map(hexOrNull).filter((item) => item !== null)).slice(0, COLOR_LIMIT)
            : [];
        return { fg: clean(data.fg), bg: clean(data.bg) };
    }
    catch {
        return { fg: [], bg: [] };
    }
}
export function addColorHistory(kind, color) {
    const value = hexOrNull(color);
    const history = readColorHistory();
    if (!value)
        return history;
    const next = { ...history, [kind]: [value, ...history[kind].filter((item) => item !== value)].slice(0, COLOR_LIMIT) };
    rawSet(COLOR_HISTORY_KEY, JSON.stringify(next));
    return next;
}
