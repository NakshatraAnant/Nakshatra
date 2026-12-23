// Serves a built browser copy of the app (npx expo export -p web) and hands /api to a local server. For screenshots only; far lighter than Metro.
//   API_URL=http://127.0.0.1:4600 PORT=8081 node mobile/e2e/serve.mjs
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';

const root = join(import.meta.dirname, '..', 'dist');
const api = new URL(process.env.API_URL ?? 'http://127.0.0.1:4600');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' };
http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) {
    // A browser will not let a page set its own cookie header, as the phone does; put it back.
    const pair = req.headers['x-csrf-token'];
    const up = http.request({ hostname: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host, ...(pair ? { cookie: `nk_csrf=${pair}` } : {}) } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on('error', () => { res.writeHead(502); res.end(); });
    return req.pipe(up);
  }
  const file = normalize(join(root, decodeURIComponent(req.url.split('?')[0])));
  const found = file.startsWith(root + sep) && existsSync(file) && statSync(file).isFile() ? file : join(root, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(found)] ?? 'application/octet-stream' });
  return createReadStream(found).pipe(res);
}).listen(Number(process.env.PORT ?? 8081), '127.0.0.1');
