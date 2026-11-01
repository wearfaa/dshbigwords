import { h } from '../chrome.js';
import { readOrient, saveOrient } from '../orient.js';
/** Landscape / portrait switch. Shown on phones; hidden on a desktop layout. */
export function orientToggle(onChange) {
    const land = h('button', { class: 'btn', type: 'button' }, '横屏');
    const port = h('button', { class: 'btn', type: 'button' }, '竖屏');
    const paint = (value) => {
        land.setAttribute('aria-pressed', value === 'landscape' ? 'true' : 'false');
        port.setAttribute('aria-pressed', value === 'portrait' ? 'true' : 'false');
    };
    const pick = (value) => {
        saveOrient(value);
        paint(value);
        onChange?.(value);
    };
    land.addEventListener('click', () => pick('landscape'));
    port.addEventListener('click', () => pick('portrait'));
    paint(readOrient());
    return h('div', { class: 'orient-toggle', role: 'group', 'aria-label': '播放方向' }, land, port);
}
