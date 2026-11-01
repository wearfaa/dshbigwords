// The effect detail page (/effects/<id>): the same markup the build
// prerendered, brought to life. One Display instance lives in the device stage
// for the page's whole lifetime — switching devices only resizes its container
// (the Display's own ResizeObserver refits the text), and every control change
// rebuilds the play fragment, updates the preview, the play link and the QR.
import { toast } from '../chrome.js';
import { copyText } from '../clipboard.js';
import { go } from '../nav.js';
import { sitePath } from '../paths.js';
import { Display } from '../render/display.js';
import { parseFragment } from '../state/fragment.js';
import { resolveSettings } from '../state/params.js';
import { APP_VERSION } from '../version.js';
import { DEVICES, DEVICE_KEY, qrSvgMarkup, showcaseDefaults, showcaseFragment, showcaseMarkup, } from './showcase-markup.js';
/** The device the last detail page used, so the choice survives across pages
    and visits. Anything unknown falls back to the phone. */
function savedDevice() {
    try {
        const id = localStorage.getItem(DEVICE_KEY) ?? '';
        return DEVICES.some(([d]) => d === id) ? id : 'phone';
    }
    catch {
        return 'phone';
    }
}
export function mountShowcase(app, effect) {
    document.body.className = 'page-site';
    const page = document.createElement('template');
    page.innerHTML = showcaseMarkup(effect, APP_VERSION, location.protocol === 'file:' ? '' : location.origin);
    app.replaceChildren(page.content);
    const root = app.querySelector('.ep');
    const stage = root.querySelector('[data-stage]');
    const screen = root.querySelector('[data-screen]');
    const deviceButtons = [...root.querySelectorAll('.ep-device')];
    const field = root.querySelector('.ep-text');
    const bgInput = root.querySelector('[data-bg]');
    const fgInput = root.querySelector('[data-fg]');
    const fontChips = root.querySelector('.ep-fonts');
    const animSelect = root.querySelector('[data-anim]');
    const speedChips = root.querySelector('.ep-speeds');
    const play = root.querySelector('[data-play]');
    const copyBtn = root.querySelector('[data-copy]');
    const qrBox = root.querySelector('[data-qr]');
    const state = showcaseDefaults(effect);
    const setDevice = (id) => {
        stage.className = `ep-stage ep-device-${id}`;
        for (const button of deviceButtons)
            button.setAttribute('aria-checked', button.dataset.device === id ? 'true' : 'false');
        try {
            localStorage.setItem(DEVICE_KEY, id);
        }
        catch {
            // Private modes refuse storage; the choice just won't persist.
        }
    };
    setDevice(savedDevice());
    // The static fallback answered the no-JavaScript case; the real renderer
    // takes the screen from here.
    screen.querySelector('.ep-fallback')?.remove();
    const display = new Display(screen);
    /** Everything a change touches: the preview, the play link and its QR. */
    const render = () => {
        const fragment = showcaseFragment(effect, state);
        display.update(resolveSettings(parseFragment(fragment)));
        const href = sitePath(`/#${fragment}`);
        play.setAttribute('href', href);
        const url = new URL(href, location.href).href;
        const svg = qrSvgMarkup(url, 'ep-qr-svg', '播放链接的二维码');
        qrBox.innerHTML = svg;
        qrBox.classList.toggle('ep-qr-empty', !svg);
    };
    render();
    const listeners = [];
    const on = (target, type, fn) => {
        target.addEventListener(type, fn);
        listeners.push(() => target.removeEventListener(type, fn));
    };
    on(field, 'input', () => {
        state.text = field.value;
        render();
    });
    const hex = (value) => value.replace(/^#/, '').trim().toLowerCase();
    on(bgInput, 'input', () => {
        state.bg = hex(bgInput.value);
        render();
    });
    on(fgInput, 'input', () => {
        state.fg = hex(fgInput.value);
        render();
    });
    on(fontChips, 'click', (event) => {
        const chip = event.target?.closest('.ep-font');
        if (!chip)
            return;
        state.font = Number(chip.dataset.font);
        for (const other of fontChips.querySelectorAll('.ep-font'))
            other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
        render();
    });
    on(animSelect, 'change', () => {
        state.anim = animSelect.value;
        render();
    });
    on(speedChips, 'click', (event) => {
        const chip = event.target?.closest('.ep-speed');
        if (!chip)
            return;
        state.speed = chip.dataset.speed ?? 'normal';
        for (const other of speedChips.querySelectorAll('.ep-speed'))
            other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
        render();
    });
    for (const button of deviceButtons) {
        on(button, 'click', () => setDevice((button.dataset.device ?? 'phone')));
    }
    on(copyBtn, 'click', () => {
        void copyText(new URL(play.getAttribute('href') ?? '/', location.href).href).then((ok) => toast(ok ? '链接已复制' : '复制失败，请手动复制链接'));
    });
    /* A left click on 去全屏播放 stays in this document (go() is pushState): the
       tap's transient activation survives, so the viewer enters true fullscreen
       the moment it mounts — the same reason the composer plays via go(). */
    on(play, 'click', (event) => {
        const e = event;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
            return;
        event.preventDefault();
        go(play.getAttribute('href') ?? '/');
    });
    return {
        destroy() {
            for (const off of listeners)
                off();
            display.destroy();
        },
    };
}
