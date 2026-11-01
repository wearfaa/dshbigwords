import { toast } from '../chrome.js';
export function fullscreenElement() {
    const doc = document;
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}
/** Hide the browser's own bars so the sign owns the whole screen. Entering needs a tap, so the button is the gesture. */
export function toggleFullscreen() {
    const doc = document;
    const root = document.documentElement;
    const done = fullscreenElement()
        ? (doc.exitFullscreen ?? doc.webkitExitFullscreen)?.call(doc)
        : (root.requestFullscreen ?? root.webkitRequestFullscreen)?.call(root);
    Promise.resolve(done).catch(() => toast('无法进入全屏'));
}
export function canFullscreen() {
    const root = document.documentElement;
    return typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function';
}
