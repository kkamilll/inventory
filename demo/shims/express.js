'use strict';
// Mały odpowiednik Express: tylko to, czego używa server/routes. Treść zapytania jest już wczytana.
const skip = () => (req, res, next) => next();

function matcher(pattern, prefix) {
  const keys = [];
  const src = pattern.replace(/[.]/g, '\\.').replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }).replace(/\/$/, '');
  const re = new RegExp(`^${src}${prefix ? '(?=/|$)' : '/?$'}`);
  return (path) => {
    const m = re.exec(path);
    return m && { length: m[0].length, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  };
}

function Router() {
  const layers = [];
  const router = async (req, res, done) => {
    const { path } = req;
    let error;
    for (const { method, match, handlers } of layers) {
      if (method && method !== req.method) continue;
      const m = match(path);
      if (!m) continue;
      for (const handler of handlers) {
        if ((handler.length === 4) !== !!error) continue;
        const failed = error;
        let passed = false;
        error = undefined;
        req.params = m.params;
        req.path = method ? path : path.slice(m.length) || '/';
        const next = async (e) => { passed = true; error = e; };
        try { await (failed ? handler(failed, req, res, next) : handler(req, res, next)); } catch (e) { passed = true; error = e; }
        req.path = path;
        if (!passed) return;
        if (error && !failed) break;
      }
    }
    await done(error);
  };
  const add = (method) => (pattern, ...handlers) => {
    if (typeof pattern !== 'string') { handlers.unshift(pattern); pattern = '/'; }
    layers.push({ method, match: matcher(pattern, !method), handlers });
    return router;
  };
  router.use = add(null);
  for (const m of ['get', 'post', 'put', 'delete']) router[m] = add(m.toUpperCase());
  return router;
}

module.exports = { Router, json: skip, raw: skip };
