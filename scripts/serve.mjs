// Zero-dependency static server for built output: dist/ by default, 网站/
// with --portable, or any directory given as a positional argument (used by
// check-portable.mjs to serve the APK's extracted asset folder). Stands in for
// `vite preview` (and Caddy in production) during dev, smoke and the
// APK-asset checks: resolves paths the way the site block does
// (`try_files {path} {path}.html`) and answers unknown paths with 404.html at
// a real 404 status. Usage: node scripts/serve.mjs [--portable] [dir] [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const portable = args.includes('--portable');
const port = Number(args.find((a) => /^\d+$/.test(a)) ?? 4173);
const dirArg = args.find((a) => a !== '--portable' && !/^\d+$/.test(a));
const root = resolve(dirArg ?? (portable ? '网站' : 'dist'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
};

/** The file a request path maps to: the path itself, then path+'.html' (the
    Caddy try_files pair), then a directory's index.html. Null = 404. */
function fileFor(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const target = resolve(root, '.' + (decoded.startsWith('/') ? decoded : '/' + decoded));
  if (target !== root && !target.startsWith(root + sep)) return null; // no escaping the root
  for (const candidate of [target, target + '.html', join(target, 'index.html')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('method not allowed');
  }
  const path = (req.url ?? '/').split('?')[0].split('#')[0];
  const file = fileFor(path);
  const send = (status, name) => {
    const ext = extname(name).toLowerCase();
    const type = TYPES[ext] ?? 'application/octet-stream';
    const { size, mtime } = statSync(name);
    const etag = `W/"${size}-${mtime.getTime()}"`;
    // Match `vite preview`: validators + must-revalidate on everything. The
    // real site puts fonts behind a versioned path with Caddy-level immutable
    // caching; this server is a dev/smoke stand-in, where freshness beats a
    // saved round-trip.
    const cache = 'no-cache';
    res.writeHead(status, {
      'content-type': type,
      'cache-control': cache,
      'content-length': size,
      'last-modified': mtime.toUTCString(),
      etag,
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(name).on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }).pipe(res);
  };
  if (file) return send(200, file);
  const notFound = join(root, '404.html');
  if (existsSync(notFound)) return send(404, notFound);
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('not found');
});

server.listen(port, () => {
  console.log(`serving ${root} at http://localhost:${port}${portable ? ' (portable build)' : ''}`);
});
