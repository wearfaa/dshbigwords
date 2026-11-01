import { effectIdFromPath, routeFromLocation } from './paths.js';
import { EFFECT_PAGES, NOT_FOUND, PAGES, SITE_NAME } from './pages.js';
import { effectById } from './simple/effects.js';
import { syncPlayerLink } from './remote/player-link.js';
import { syncJoinLink } from './remote/join-link.js';
import { mountViewer } from './viewer.js';
const app = document.getElementById('app');
// index.html carries the prerendered landing page (the composer, in the
// portable build). Keep it for the route it belongs to — the docs page is
// prerendered too and only needs bringing to life; everything else clears it,
// and the mount functions render their own markup over it.
if (app.hasAttribute('data-prerendered')) {
    const first = currentRoute();
    if (first !== 'landing' && first !== 'app' && first !== 'docs')
        app.replaceChildren();
    app.removeAttribute('data-prerendered');
}
let route = null;
let mounted = null;
let generation = 0;
/* The landing remounts its whole tree when the route comes back to it, which
   happens after the browser's own scroll restoration has already run (and
   clamped to 0 against the viewer's fixed stage). Remember where it was
   scrolled to, and put it back when the viewer hands the page back. */
let landingScrollY = 0;
function currentRoute() {
    return routeFromLocation(location.pathname, location.search, location.hash);
}
function titleFor(r) {
    if (r === 'viewer')
        return SITE_NAME;
    if (r === 'notfound')
        return NOT_FOUND.title;
    if (r === 'studio') {
        const effect = effectById(new URLSearchParams(location.search).get('e') ?? '');
        return effect ? `${effect.name} · ${SITE_NAME}` : `调整文字 · ${SITE_NAME}`;
    }
    if (r === 'player' || r === 'join')
        return `播放端 · ${SITE_NAME}`;
    if (r === 'control' || r === 'host')
        return `控制端 · ${SITE_NAME}`;
    if (r === 'effect') {
        // The build prerendered this page with the same title (EFFECT_PAGES).
        const id = effectIdFromPath(location.pathname);
        return (id ? EFFECT_PAGES[id] : undefined)?.title ?? PAGES.effects.title;
    }
    return PAGES[r].title;
}
async function load(r) {
    switch (r) {
        case 'viewer':
            return mountViewer(app);
        case 'studio':
            return (await import('./simple/studio.js')).mountStudio(app);
        case 'player':
            return (await import('./remote/player-page.js')).mountPlayer(app);
        case 'control':
            return (await import('./remote/console.js')).mountConsole(app, 'scan');
        case 'host':
            return (await import('./remote/console.js')).mountConsole(app, 'show');
        case 'join':
            return (await import('./remote/join-page.js')).mountJoin(app);
        case 'docs':
            return (await import('./docs.js')).mountDocs(app);
        case 'effects':
            return (await import('./effects/gallery.js')).mountEffectsGallery(app);
        case 'effect': {
            const effect = effectById(effectIdFromPath(location.pathname) ?? '');
            if (effect)
                return (await import('./effects/showcase.js')).mountShowcase(app, effect);
            return (await import('./notfound.js')).mountNotFound(app);
        }
        case 'landing':
            return (await import('./landing/landing.js')).mountLanding(app);
        case 'notfound':
            return (await import('./notfound.js')).mountNotFound(app);
        default:
            // 'app' and anything unexpected: the composer.
            return (await import('./simple/quick.js')).mountQuick(app);
    }
}
async function render() {
    const r = currentRoute();
    if (r === route) {
        // The viewer and the not-found page re-render in place when the fragment
        // changes; the editor and docs pages handle their own fragment changes.
        if (r === 'viewer' || r === 'notfound')
            mounted?.update?.();
        return;
    }
    const gen = ++generation;
    const prev = route;
    if (prev === 'landing')
        landingScrollY = window.scrollY;
    mounted?.destroy();
    mounted = null;
    route = r;
    // The viewer's title never includes the message.
    document.title = titleFor(r);
    // The reference is in English; everything else is Chinese (see pages.ts).
    document.documentElement.lang = r === 'docs' ? 'en' : 'zh-CN';
    syncPlayerLink(r);
    syncJoinLink(r);
    const m = await load(r);
    if (gen !== generation) {
        m.destroy();
        return;
    }
    mounted = m;
    if (r === 'landing' && prev === 'viewer')
        window.scrollTo(0, landingScrollY);
}
window.addEventListener('hashchange', () => void render());
window.addEventListener('popstate', () => void render());
void render();
