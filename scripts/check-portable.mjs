// Verifies the portable build (网站/) where it is actually used: opened as a
// file from disk (file://, the double-click 打开.bat flow) with the whole app
// in one inline module, and — after android/pack-www.mjs extracts it — over
// plain http from the APK's asset folder (how AssetServer serves it inside the
// app). Usage: CHROMIUM_PATH=<system chrome> node scripts/check-portable.mjs
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const executablePath =
  process.env.CHROMIUM_PATH && existsSync(process.env.CHROMIUM_PATH) ? process.env.CHROMIUM_PATH : undefined;
const SITE_DIR = resolve(import.meta.dirname, '..', '网站');
const APK_DIR = resolve(import.meta.dirname, '..', 'android', 'app', 'src', 'main', 'assets', 'www');

const browser = await chromium.launch({ executablePath });
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
  if (!ok) failed++;
};

async function walk(page, label, base) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // The composer is the index: 15 effects, a live preview, the running version.
  await page.goto(base + '/index.html');
  await page.waitForTimeout(500);
  check(`${label}: composer renders`, (await page.locator('.quick-effect').count()) === 15);
  check(`${label}: live preview`, (await page.locator('.quick-stage .bw-block').count()) > 0);
  const version = await page.locator('.quick-version').textContent().catch(() => '');
  check(`${label}: version footer`, /^v\d+\.\d+\.\d+$/.test(version), version);

  // Typing + picking an effect updates the play button; playing enters the viewer.
  await page.locator('.quick-text').fill('便携版检查');
  await page.locator('.quick-effect').nth(5).click();
  await page.waitForTimeout(200);
  check(`${label}: play button ready`, await page.locator('.quick-play').isEnabled());
  await page.locator('.quick-play').click();
  await page.waitForTimeout(500);
  check(`${label}: viewer shows the words`, (await page.locator('.bw-block').first().textContent()) === '便携版检查');
  const backHref = await page.evaluate(() => location.href);
  check(`${label}: viewer stays in the folder`, /index\.html#/.test(backHref) || /index\.html\?/.test(backHref) || backHref.endsWith('#'), backHref);

  // A display link opened straight from the file never flashes the composer.
  await page.goto(base + '/index.html#' + encodeURIComponent('直接打开'));
  await page.waitForTimeout(300);
  const shown = await page.evaluate(() => {
    const block = document.querySelector('.bw-block');
    return { text: block?.textContent, hidden: !!document.querySelector('#app[data-prerendered]') };
  });
  check(`${label}: direct display link`, shown.text === '直接打开' && !shown.hidden, JSON.stringify(shown));

  // The docs prerender survives as a file: article, {origin} swapped, no errors.
  await page.goto(base + '/docs.html');
  await page.waitForTimeout(400);
  check(`${label}: docs article`, (await page.locator('article.docs h1').count()) >= 1);
  check(`${label}: docs has no {origin} leftover`, !(await page.locator('article.docs').innerHTML()).includes('{origin}'));
  check(`${label}: 404 page loads`, (await page.goto(base + '/404.html'), await page.locator('h1').textContent()) === 'Page not found');
  check(`${label}: no console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
}

// file:// — the double-click flow the inline module exists for.
const fileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await walk(await fileCtx.newPage(), 'file', 'file://' + SITE_DIR.replace(/\\/g, '/'));
await fileCtx.close();

// http from the APK asset folder — the extracted shared app.js form.
if (existsSync(resolve(APK_DIR, 'app.js'))) {
  const { spawn } = await import('node:child_process');
  const serve = spawn(process.execPath, [resolve(import.meta.dirname, 'serve.mjs'), APK_DIR, '4175'], {
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 800));
  const apkCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await walk(await apkCtx.newPage(), 'apk', 'http://localhost:4175');
  await apkCtx.close();
  serve.kill();
} else {
  check('apk asset form', false, 'run node android/pack-www.mjs first');
}
await browser.close();
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
