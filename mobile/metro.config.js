const http = require('node:http');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

/** Besides this folder, Metro may read only the pure rules in src/shared. They are imported through src/shared.ts. */
const config = getDefaultConfig(__dirname);
config.watchFolders = [...new Set([...(config.watchFolders ?? []), path.resolve(__dirname, '../src/shared')])];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

/** Browser preview only: hand /api to a local server, so the page and the API share one address and need no CORS rule. */
const target = process.env.NAKSHATRA_API;
if (target) {
  const { hostname, port } = new URL(target);
  config.server = {
    ...config.server,
    enhanceMiddleware: (next) => (req, res, done) => {
      if (!req.url.startsWith('/api/')) return next(req, res, done);
      // A browser will not let a page set its own cookie header, as the phone does; put it back.
      const pair = req.headers['x-csrf-token'];
      const up = http.request({ hostname, port, path: req.url, method: req.method, headers: { ...req.headers, host: `${hostname}:${port}`, ...(pair ? { cookie: `nk_csrf=${pair}` } : {}) } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
      up.on('error', () => { res.writeHead(502); res.end(); });
      return req.pipe(up);
    },
  };
}
module.exports = config;
