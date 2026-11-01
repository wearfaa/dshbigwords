// Assembles the prerendered HTML pages from the source index.html template.
// Ported verbatim from vite-plugin-docs.ts; the page bodies come from the same
// Node-safe src modules the old plugin executed.
import fontManifest from '../../src/render/font-manifest.js';
import { landingMarkup } from '../../src/landing/landing-markup.js';
import { quickMarkup } from '../../src/simple/quick-markup.js';
import { effectsGalleryMarkup, showcaseMarkup } from '../../src/effects/showcase-markup.js';
import { NOT_FOUND, PAGES } from '../../src/pages.js';
import { APP_VERSION, DISPLAY_GUARD_TAGS, escapeAttr, headTags, staticHeader } from './pages.mjs';

export function fillPage(template, page, site, noindex) {
  let html = template
    .replace('<!-- seo:head -->', () => headTags(page, site, noindex))
    .replace('<!-- seo:noscript -->', () => '');
  if (page.lang) html = html.replace('<html lang="zh-CN">', `<html lang="${page.lang}">`);
  return html;
}

/**
 * @font-face rules for the site's display font (the wordmark and headings),
 * as ensureFont() in src/render/fonts.js registers them. In the prerendered
 * pages' <head>, the font loads as soon as text uses it rather than after the
 * script runs, so headings don't paint in the fallback first.
 */
export function displayFontFaces(assetBase) {
  const entry = Object.values(fontManifest).find((f) => f.slug === 'bebas-neue');
  if (!entry) throw new Error('build: Bebas Neue missing from the font manifest');
  const prefix = `${assetBase}fonts/`;
  return entry.faces
    .map((f) => `@font-face{font-family:"bw-${entry.slug}";src:url("${prefix}${f.file}") format("woff2");font-weight:${f.weight};font-style:${f.style};font-display:swap;unicode-range:${f.range};}`)
    .join('');
}

/**
 * A site page (header + main) prerendered into #app, with the site styles
 * linked up front so it's styled before, or without, JavaScript. The client
 * renders the same markup over it.
 */
export function prerender(html, cssLinks, body, assetBase, appAttrs = '') {
  return html
    .replace('</head>', `  ${cssLinks}\n    <style>${displayFontFaces(assetBase)}</style>\n  </head>`)
    .replace('<body>', '<body class="page-site">')
    .replace('<div id="app"></div>', () => `<div id="app"${appAttrs}>${body}</div>`);
}

/**
 * The composer page: /app in the deployed build, and index.html in the
 * portable build. Prerendered with the display guard when the file also
 * serves display links (index.html); app.html is only ever the composer, so
 * it skips the guard. Marked data-prerendered: the guard hides it on display
 * links, and main.js keeps it until mountQuick renders over it.
 */
export function appPage(template, cssLinks, site, noindex, assetBase, guard) {
  const note = '<noscript><p class="noscript-note">写大字和连接屏幕需要 JavaScript。</p></noscript>';
  const html = prerender(fillPage(template, PAGES.app, site, noindex), cssLinks, `${staticHeader('home')}${note}${quickMarkup(APP_VERSION)}`, assetBase, ' data-prerendered');
  // First in <head>, so it runs before anything else loads.
  return guard ? html.replace('<head>', `<head>\n    ${DISPLAY_GUARD_TAGS}`) : html;
}

/**
 * The landing page, prerendered into the deployed build's index.html. The
 * guard runs first in <head>: a display link (/#…) never flashes the landing
 * while the script loads. `cssLinks` carries the full stylesheet set, so the
 * page is styled before — or without — JavaScript.
 */
export function landingPage(template, cssLinks, site, noindex, assetBase) {
  const html = prerender(fillPage(template, PAGES.landing, site, noindex), cssLinks, landingMarkup(APP_VERSION), assetBase, ' data-prerendered');
  return html.replace('<head>', `<head>\n    ${DISPLAY_GUARD_TAGS}`);
}

/** /guide, the original reference home, retired into a redirect to /. */
export function guideRedirect() {
  return `<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n<title>大字屏</title>\n<meta name="robots" content="noindex">\n<meta http-equiv="refresh" content="0;url=/">\n</head>\n<body></body>\n</html>\n`;
}

/** Static copy of what mountNotFound() in src/notfound.js renders, minus the fragment link. */
export function notFoundPage(template, cssLinks, assetBase) {
  const head = [
    `<title>${escapeAttr(NOT_FOUND.title)}</title>`,
    `<meta name="description" content="${escapeAttr(NOT_FOUND.description)}" />`,
    '<meta name="robots" content="noindex" />',
  ].join('\n    ');
  const body =
    '<h1>Page not found</h1><p>There’s no page at this address. Displays live on the home page, after the # in the URL.</p>' +
    '<p><a href="/">Home</a> · <a href="/docs">Docs</a></p>';
  return prerender(
    template.replace('<!-- seo:head -->', () => head).replace('<!-- seo:noscript -->', ''),
    cssLinks,
    `${staticHeader()}<main><article class="docs">${body}</article></main>`,
    assetBase,
  );
}
