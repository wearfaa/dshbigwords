// The site build, in plain Node with zero dependencies. Replaces the Vite
// pipeline: dist is the source tree itself (src/, public/) plus the generated
// pages (index/app/docs/404/guide/effects…), so the deployed site runs the
// same ES modules the repo carries, loaded natively (dynamic imports included).
//
//   node scripts/build.mjs               # dist/ (set SITE_URL for canonical/OG/sitemap)
//   node scripts/build.mjs --portable    # 网站/ (single inline script; see lib/inline-graph.mjs)
//
// Env: SITE_URL (absolute origin), NOINDEX=1, MQTT_URL (self-hosted broker),
// OPERATOR_DOCS (extra markdown appended to the docs).
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderDocs } from './lib/docs.mjs';
import { galleryPlaceholder } from '../src/docs-gallery.js';
import { effectsGalleryMarkup, showcaseMarkup } from '../src/effects/showcase-markup.js';
import { APP_VERSION, DISPLAY_GUARD_HASH, escapeAttr, isNoindex, siteUrl, staticHeader } from './lib/pages.mjs';
import { appPage, fillPage, guideRedirect, landingPage, notFoundPage, prerender } from './lib/prerender.mjs';
import { buildInlineBundle } from './lib/inline-graph.mjs';
import { rewritePortableHrefs } from '../src/paths.js';
import { EFFECTS } from '../src/simple/effects.js';
import { EFFECT_PAGES, ICP_NUMBER, ICP_URL, PAGES } from '../src/pages.js';

const ROOT = resolve(import.meta.dirname, '..');
const portable = process.argv.includes('--portable');
const out = join(ROOT, portable ? '网站' : 'dist');
const site = siteUrl();
const noindex = isNoindex();

/** The stylesheet set every generated page links up front. Order matters:
    base first, landing last — the cascade the Vite build had. The class
    prefixes are page-scoped (.lp-, .ep-, …), so one shared set rules out
    missing-css bugs when go() swaps routes inside one document. */
const STYLES = ['base', 'display', 'site', 'simple', 'effects', 'landing'];

// The VERSION file is the single source; keep the client's literal in step.
const version = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
const versionPath = join(ROOT, 'src', 'version.js');
const versionSource = readFileSync(versionPath, 'utf8');
if (!versionSource.includes(`APP_VERSION = '${version}'`)) {
  writeFileSync(versionPath, versionSource.replace(/APP_VERSION = '[^']*'/, `APP_VERSION = '${version}'`));
}

// ---- the output tree -------------------------------------------------------
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const template = readFileSync(join(ROOT, 'index.html'), 'utf8');
if (!template.includes('<!-- seo:head -->')) throw new Error('build: <!-- seo:head --> missing from index.html');

let portableInfo = '';
if (portable) {
  buildPortable();
} else {
  buildDeployed();
}

// ---- robots and sitemap ----------------------------------------------------
// Like big-text.app: welcome search engines and AI crawlers explicitly, so the
// site is quotable by assistants, too. The portable build keeps the plain
// allow (no SITE_URL semantics for a folder of files).
const allow = 'User-agent: *\nAllow: /\n';
if (noindex) {
  writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
} else if (!site || portable) {
  writeFileSync(join(out, 'robots.txt'), allow);
} else {
  const aiBots = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'Claude-User',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'Applebot',
    'Applebot-Extended',
    'Bingbot',
    'DuckAssistBot',
  ];
  writeFileSync(
    join(out, 'robots.txt'),
    allow + '\n' + aiBots.map((b) => `User-agent: ${b}`).join('\n') + '\nAllow: /\n\n' + `Sitemap: ${site}/sitemap.xml\n`,
  );
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = Object.values(PAGES)
    .map((p) => `  <url><loc>${escapeAttr(site + p.path)}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join('\n');
  writeFileSync(
    join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
}


/**
 * Recursive copy. Deliberately not fs.cpSync: on Windows with a non-ASCII
 * destination (网站), Node 22's cpSync silently copies nothing — a folder of
 * zero files with no error. Ten plain lines win over that.
 */
function copyTree(from, to, filter) {
  if (statSync(from).isFile()) {
    if (filter && !filter(from)) return;
    copyFileSync(from, to);
    return;
  }
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    copyTree(join(from, name), join(to, name), filter);
  }
}

// ---- the deployed build (dist/) --------------------------------------------
function buildDeployed() {
  // The client code ships as-is: ES modules under /src, static files from
  // public/ at the root. Credential templates never ship.
  copyTree(join(ROOT, 'src'), join(out, 'src'), (path) => !/\.example\.js$/.test(path));
  copyTree(join(ROOT, 'public'), out);

  // A self-hosted broker is baked into the output tree only; the source keeps
  // the public default.
  const mqttUrl = process.env.MQTT_URL;
  if (mqttUrl) {
    const brokerPath = join(out, 'src', 'remote', 'broker.js');
    const before = readFileSync(brokerPath, 'utf8');
    const after = before.replace(
      "export const BROKER_OVERRIDE = '';",
      `export const BROKER_OVERRIDE = ${JSON.stringify(mqttUrl)};`,
    );
    if (after === before) throw new Error('build: could not bake MQTT_URL into src/remote/broker.js');
    writeFileSync(brokerPath, after);
  }

  const assetBase = '/';
  const cssLinks = STYLES.map((name) => `<link rel="stylesheet" href="${assetBase}src/styles/${name}.css">`).join('\n    ');

  // The docs article keeps its {origin} placeholders when SITE_URL is unset; the
  // client swaps in the real origin (src/docs.js). The animation-gallery marker
  // becomes its container here, so the page is complete without JavaScript, and
  // data-prerendered makes main.js keep the page and only bring it to life.
  const article = galleryPlaceholder(renderDocs().replace(/\{origin\}|%7Borigin%7D/gi, escapeAttr(site)));
  writeFileSync(
    join(out, 'docs.html'),
    prerender(
      fillPage(template, PAGES.docs, site, noindex),
      cssLinks,
      `${staticHeader('docs')}<main><article class="docs">${article}<footer class="docs-foot"><a href="${escapeAttr(ICP_URL)}" target="_blank" rel="noopener">${escapeAttr(ICP_NUMBER)}</a></footer></article></main>`,
      assetBase,
      ' data-prerendered',
    ),
  );
  writeFileSync(join(out, 'index.html'), landingPage(template, cssLinks, site, noindex, assetBase));
  writeFileSync(join(out, 'app.html'), appPage(template, cssLinks, site, noindex, assetBase, false));
  writeFileSync(join(out, 'guide.html'), guideRedirect());
  writeFileSync(join(out, '404.html'), notFoundPage(template, cssLinks, assetBase));

  // The effects showcase (/effects and /effects/<id>): every effect is its own
  // indexable page with the full content prerendered. The mount functions render
  // the same markup over it, so these pages carry no data-prerendered.
  writeFileSync(
    join(out, 'effects.html'),
    prerender(fillPage(template, PAGES.effects, site, noindex), cssLinks, effectsGalleryMarkup(APP_VERSION), assetBase),
  );
  mkdirSync(join(out, 'effects'), { recursive: true });
  for (const effect of EFFECTS) {
    const meta = EFFECT_PAGES[effect.id];
    if (!meta) throw new Error(`build: no page meta for effect ${effect.id}`);
    writeFileSync(
      join(out, 'effects', `${effect.id}.html`),
      prerender(fillPage(template, meta, site, noindex), cssLinks, showcaseMarkup(effect, APP_VERSION, site), assetBase),
    );
  }
}

// ---- the portable build (网站/) ---------------------------------------------
// The double-click build opens as a file (and ships inside the APK). Browsers
// refuse external module scripts from file://, so every page carries the same
// inline module with the whole import graph baked in; the build-mode constants
// and an optional broker URL are swapped in through the module cache.
function buildPortable() {
  const assetBase = './';
  const cssLinks = STYLES.map((name) => `<link rel="stylesheet" href="${assetBase}src/styles/${name}.css">`).join('\n    ');

  const overrides = { 'build-mode.js': { PORTABLE: true, ASSET_BASE: './' } };
  if (process.env.MQTT_URL) overrides['remote/broker.js'] = { BROKER_OVERRIDE: process.env.MQTT_URL };
  const bundle = buildInlineBundle(join(ROOT, 'src'), 'main.js', overrides);

  // Static files only: fonts, images, the stylesheet set. The ES modules
  // themselves never ship as files here — pages carry the inline bundle, and
  // android/pack-www.mjs extracts that one script into the APK's shared app.js.
  copyTree(join(ROOT, 'public'), out);
  mkdirSync(join(out, 'src', 'styles'), { recursive: true });
  for (const name of STYLES) copyFileSync(join(ROOT, 'src', 'styles', `${name}.css`), join(out, 'src', 'styles', `${name}.css`));

  const inline = (html) => {
    const script = `<script type="module">${bundle.code}</script>`;
    const withScript = html.replace('<script type="module" src="/src/main.js"></script>', () => script);
    if (withScript === html) throw new Error('build: portable page did not get its inline module');
    return rewritePortableHrefs(withScript).replace(/url\((["']?)\/fonts\//g, 'url($1./fonts/');
  };

  const article = galleryPlaceholder(renderDocs());
  const pages = {
    'index.html': appPage(template, cssLinks, '', false, assetBase, true),
    'docs.html': prerender(
      fillPage(template, PAGES.docs, '', false),
      cssLinks,
      `${staticHeader('docs')}<main><article class="docs">${article}<footer class="docs-foot"><a href="${escapeAttr(ICP_URL)}" target="_blank" rel="noopener">${escapeAttr(ICP_NUMBER)}</a></footer></article></main>`,
      assetBase,
      ' data-prerendered',
    ),
    '404.html': notFoundPage(template, cssLinks, assetBase),
  };
  for (const [name, html] of Object.entries(pages)) writeFileSync(join(out, name), inline(html));
  writeFileSync(join(out, '打开.bat'), '@echo off\r\nstart "" "%~dp0index.html"\r\n');
  portableInfo = `${bundle.modules.length} modules inlined, ${(bundle.code.length / 1024).toFixed(0)} KB`;
}

console.log(
  `built ${portable ? '网站/' : 'dist/'} (${APP_VERSION}, ${site || 'no SITE_URL'}${noindex ? ', noindex' : ''})` +
    `${portable ? `; ${portableInfo}` : `; display guard ${DISPLAY_GUARD_HASH}`}`,
);
