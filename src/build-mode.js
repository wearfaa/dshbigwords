/**
 * Build-mode constants. These used to come from the bundler's environment
 * injection; in the plain-JS build they are ordinary literals, and
 * scripts/build.mjs swaps this module's exports in the inline bundle when it
 * assembles the portable build (网站/): PORTABLE=true, ASSET_BASE='./'. The
 * source tree always carries the deployed values, which also hold while the
 * prerender runs in Node.
 */
/** True in the portable build (网站/, embedded in the APK): offline-first, no marketing pages. */
export const PORTABLE = false;
/** Where the built site's static files live: root-absolute on the web, relative as a file. */
export const ASSET_BASE = '/';
