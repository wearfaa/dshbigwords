// Page metadata and SEO blocks for the generated pages — the build-time half
// of what src/pages.js carries into the client. Ported verbatim from
// vite-plugin-docs.ts; the DISPLAY_GUARD string must stay byte-identical,
// because its sha256 hash is baked into the Caddyfile's CSP (test/csp.test).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EFFECTS, effectById } from '../../src/simple/effects.js';
import { FAQ_ITEMS } from '../../src/landing/landing-markup.js';
import { EFFECT_PAGES, KEYWORDS, PAGES, SITE_NAME, apkUrl } from '../../src/pages.js';

// The repo-root VERSION file is the single version source for every artifact
// of a release; scripts/build.mjs mirrors it into src/version.js.
export const APP_VERSION = readFileSync(resolve(import.meta.dirname, '../../VERSION'), 'utf8').trim();

export const escapeAttr = (s) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The public origin (SITE_URL), used for canonical URLs, social cards, the
 * sitemap and example URLs in the prerendered docs. Empty when unset: the
 * build then leaves out everything that needs an absolute URL.
 */
export function siteUrl() {
  const url = process.env.SITE_URL;
  return url ? new URL(url).origin : '';
}

/** NOINDEX=1 keeps a build out of search engines, e.g. for staging or a private instance. */
export function isNoindex() {
  return /^(1|true|yes)$/i.test(process.env.NOINDEX ?? '');
}

/** Structured data for the landing page. A data block, so the CSP doesn't apply. */
function jsonLd(site) {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${site}/#organization`,
        name: SITE_NAME,
        url: `${site}/`,
        logo: { '@type': 'ImageObject', url: `${site}/apple-touch-icon.png` },
      },
      {
        '@type': 'WebSite',
        '@id': `${site}/#website`,
        name: SITE_NAME,
        alternateName: 'BIGWORDS',
        url: `${site}/`,
        description: PAGES.landing.description,
        inLanguage: 'zh-CN',
        publisher: { '@id': `${site}/#organization` },
      },
      {
        '@type': 'WebApplication',
        name: SITE_NAME,
        alternateName: '全屏大字工具',
        url: `${site}/app`,
        description: PAGES.landing.description,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        inLanguage: 'zh-CN',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        license: 'https://opensource.org/licenses/MIT',
        featureList: [
          '全屏大字显示',
          '滚动字幕与动画效果',
          '多页轮播',
          '倒计时',
          '本地生成二维码',
          '多屏遥控同步',
        ],
      },
      {
        '@type': 'FAQPage',
        inLanguage: 'zh-CN',
        mainEntity: FAQ_ITEMS.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') },
        })),
      },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/**
 * Structured data for the showcase pages: an ItemList of all 15 effects on
 * the overview, a BreadcrumbList on each detail page. Data blocks, so the CSP
 * doesn't apply. Empty for every other page.
 */
function effectsJsonLd(page, site) {
  const block = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  if (page.path === '/effects') {
    return block({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: PAGES.effects.title,
      numberOfItems: EFFECTS.length,
      itemListElement: EFFECTS.map((effect, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: effect.name,
        url: `${site}/effects/${effect.id}`,
      })),
    });
  }
  if (!page.path.startsWith('/effects/')) return '';
  const effect = effectById(page.path.split('/').pop() ?? '');
  if (!effect) return '';
  return block({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首页', item: `${site}/` },
      { '@type': 'ListItem', position: 2, name: '效果展厅', item: `${site}/effects` },
      { '@type': 'ListItem', position: 3, name: effect.name, item: `${site}${page.path}` },
    ],
  });
}

/**
 * Title, description, canonical, Open Graph and Twitter tags for one page.
 * Canonical and og:url/og:image need an absolute URL, so they're only written
 * when SITE_URL is set.
 */
export function headTags(page, site, noindex) {
  const url = site + page.path;
  const meta = (attr, key, value) => `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`;
  const tags = [
    `<title>${escapeAttr(page.title)}</title>`,
    meta('name', 'description', page.description),
    meta('name', 'keywords', KEYWORDS),
    meta('name', 'application-name', SITE_NAME),
    noindex
      ? meta('name', 'robots', 'noindex')
      : meta('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1'),
    meta('name', 'theme-color', '#0d0e11'),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:locale', 'zh_CN'),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
  ];
  if (site) {
    tags.push(
      `<link rel="canonical" href="${escapeAttr(url)}" />`,
      meta('property', 'og:url', url),
      meta('property', 'og:image', `${site}/og.png`),
      meta('property', 'og:image:width', '1200'),
      meta('property', 'og:image:height', '630'),
      meta('property', 'og:image:alt', '大字屏 (BIGWORDS): big words for any screen'),
      meta('name', 'twitter:card', 'summary_large_image'),
      meta('name', 'twitter:image', `${site}/og.png`),
    );
    if (page === PAGES.landing) tags.push(jsonLd(site));
    const structured = effectsJsonLd(page, site);
    if (structured) tags.push(structured);
  } else {
    tags.push(meta('name', 'twitter:card', 'summary'));
  }
  return tags.filter(Boolean).join('\n    ');
}

/** Static copy of what siteHeader() in src/chrome.js renders. */
export function staticHeader(current) {
  const link = (href, label, key) => `<a href="${href}"${current === key ? ' aria-current="page"' : ''}>${label}</a>`;
  // On the home page the right side is the installer download instead of the nav
  // (siteHeader renders the same swap). It is a real link, so the prerendered
  // page downloads the APK without JavaScript; the client intercepts the click.
  const nav =
    current === 'home'
      ? `<a class="btn btn-primary btn-sm" data-apk href="${apkUrl(APP_VERSION)}">下载安装版</a>`
      : `<nav class="site-nav">${link('/', '首页', 'home')}${link('/docs', 'Docs', 'docs')}</nav>`;
  return (
    '<header class="site-header"><a class="wordmark" href="/" aria-label="大字屏 home">大字屏</a>' +
    `${nav}</header>`
  );
}

/**
 * index.html holds the prerendered home page, but it also serves every
 * display (/#message). This inline script runs before the first paint and
 * marks the page when there's a fragment, so a display never flashes the
 * home page while its script loads. The CSP allows it by hash: keep
 * DISPLAY_GUARD_HASH in the Caddyfile's script-src (a unit test checks).
 */
export const DISPLAY_GUARD = "if(location.hash.length>1)document.documentElement.classList.add('has-display')";
export const DISPLAY_GUARD_HASH = `'sha256-${createHash('sha256').update(DISPLAY_GUARD).digest('base64')}'`;
export const DISPLAY_GUARD_TAGS = `<style>html.has-display #app[data-prerendered]{display:none}</style>\n    <script>${DISPLAY_GUARD}</script>`;
