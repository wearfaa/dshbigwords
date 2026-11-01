// The /docs route. docs.html is fully prerendered at build time (the marked
// pipeline lives in scripts/lib/docs.mjs now, not a virtual module); this
// mounts bring it to life: swap the {origin} placeholder into real links,
// mount the animation gallery, scroll to the hash. Coming back from another
// route rebuilds the article from the copy captured on the first mount.
import { h, siteHeader } from './chrome.js';
import { mountGallery } from './docs-gallery.js';
import { rewritePortableHrefs } from './paths.js';
import { safeDecode } from './state/fragment.js';

/** The prerendered article's HTML, captured before enhancement. Null until
    the prerendered page is first seen (it always is, in practice). */
let docsHtml = null;

export function mountDocs(app) {
  document.body.className = 'page-site';
  const origin = (location.protocol === 'file:' ? '' : location.origin).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  if (docsHtml === null) {
    const prerendered = app.querySelector('article.docs');
    docsHtml = prerendered ? prerendered.innerHTML : '';
  }
  let article = app.querySelector('article.docs');
  if (!article) {
    // The route came back after another mount replaced #app: rebuild the page.
    article = h('article', { class: 'docs' });
    article.innerHTML = docsHtml;
    app.replaceChildren(siteHeader('docs'), h('main', {}, article));
  }
  article.innerHTML = article.innerHTML.replace(/\{origin\}|%7Borigin%7D/gi, origin);
  if (location.protocol === 'file:') article.innerHTML = rewritePortableHrefs(article.innerHTML);
  const stopGallery = mountGallery(article);
  if (location.hash) {
    document.getElementById(safeDecode(location.hash.slice(1)))?.scrollIntoView();
  }
  return { destroy: stopGallery };
}
