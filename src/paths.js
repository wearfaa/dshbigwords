/**
 * Paths that work both on a web server and when the page is opened as a file.
 */
import { PORTABLE } from './build-mode.js';
import { effectById } from './simple/effects.js';
/**
 * True in the portable build (网站/, embedded in the APK), where the root is
 * the composer rather than the landing page: the app must work offline-first
 * with no marketing in between. A build constant (see build-mode.ts), so the
 * same code runs in the browser, in the APK and while the build prerenders.
 */
function portableBuild() {
    return PORTABLE;
}
/**
 * Turn a root-absolute site path into a relative file path.
 * `/editor` becomes `./editor.html`, `/?e=poster` becomes `./index.html?e=poster`.
 * Files that already have an extension, such as `/favicon.svg`, stay as files.
 */
export function portablePath(path) {
    if (!path.startsWith('/') || path.startsWith('//'))
        return path;
    const query = path.indexOf('?');
    const hash = path.indexOf('#');
    let cut = path.length;
    if (query >= 0)
        cut = Math.min(cut, query);
    if (hash >= 0)
        cut = Math.min(cut, hash);
    const pathname = path.slice(0, cut);
    const tail = path.slice(cut);
    if (pathname === '/' || pathname === '')
        return `./index.html${tail}`;
    const rel = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
    if (rel.includes('/') || /\.[a-z0-9]+$/i.test(rel))
        return `./${rel}${tail}`;
    return `./${rel}.html${tail}`;
}
/** Rewrite root-absolute links in built HTML so a double-clicked file can follow them. */
export function rewritePortableHrefs(html) {
    return html.replace(/href="(\/[^"]*)"/g, (_match, href) => `href="${portablePath(href)}"`);
}
/**
 * Link to another page of this site. The portable build uses relative files;
 * a normal build keeps root paths such as `/editor`.
 * Safe to call while the build prerenders in Node.
 */
export function sitePath(path) {
    return PORTABLE ? portablePath(path) : path;
}
/**
 * The composer's address. A web build keeps the marketing page at `/` and puts
 * the composer at `/app`; the portable build (files and the APK) has no
 * landing page, so the composer is the root there.
 */
export function composerPath() {
    return portableBuild() ? '/' : '/app';
}
/**
 * The last two segments of a decoded path, each without a trailing `.html`:
 * `parent` is the directory the page sits in ('' at the root), `name` the page
 * itself, and `root` true when the path is a single top-level segment.
 */
function pathTail(pathname) {
    let path = pathname;
    try {
        path = decodeURIComponent(pathname);
    }
    catch {
        // Keep the raw path when it is not valid percent-encoding.
    }
    const segs = path.split('/').filter(Boolean);
    const name = (segs.pop() ?? '').replace(/\.html$/i, '');
    const parent = segs.length > 0 ? segs[segs.length - 1].replace(/\.html$/i, '') : '';
    return { parent, name, root: segs.length === 0 };
}
/**
 * The effect id an /effects/<id> path names (with or without `.html`), or null
 * when the path is not an effect page or does not name a real effect.
 */
export function effectIdFromPath(pathname) {
    const { parent, name } = pathTail(pathname);
    return parent === 'effects' && effectById(name) ? name : null;
}
/** Which screen the URL is asking for. Accepts `/docs` and `.../docs.html`. */
export function routeFromLocation(pathname, search, hash) {
    const { parent, name, root } = pathTail(pathname);
    // /effects/<id> (also as <id>.html): the id must name a real effect, so an
    // unknown one is an ordinary 404.
    if (parent === 'effects')
        return effectById(name) ? 'effect' : 'notfound';
    if (name === 'docs')
        return 'docs';
    if (name === 'app')
        return 'app';
    // The showcase's index page; only at the site root, so /app/effects stays a
    // 404 the way any other unknown path is.
    if (root && name === 'effects')
        return 'effects';
    if (name !== '' && name !== 'index')
        return 'notfound';
    if (hash.length > 1)
        return 'viewer';
    const role = new URLSearchParams(search).get('role');
    if (role === 'player')
        return 'player';
    if (role === 'control')
        return 'control';
    if (role === 'host')
        return 'host';
    if (role === 'join')
        return 'join';
    if (new URLSearchParams(search).get('e'))
        return 'studio';
    // The deployed site opens on the landing page; the portable build (opened as
    // a file, or embedded in the APK) opens straight into the composer.
    return portableBuild() ? 'app' : 'landing';
}
