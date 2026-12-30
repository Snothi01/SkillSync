// A tiny Express look-alike (about 80 lines) so the route files read exactly like a real Express API.
// It matches a method and a path, runs middleware in order, and supports sub-routers and :params.

const compile = (pattern) => {
  const names = [];
  const src = pattern.replace(/\/+$/, '').replace(/:(\w+)/g, (_m, n) => { names.push(n); return '([^/]+)'; });
  return { re: new RegExp(`^${src}/?$`), names };
};

// Run functions one after another. A function calls next() to continue or next(err) to fail.
function chain(fns, req, res, done) {
  let i = 0;
  const next = (err) => {
    if (err) return done(err);
    const fn = fns[i++];
    if (!fn) return done();
    try {
      const out = fn(req, res, next);
      if (out && typeof out.then === 'function') out.catch(next);
    } catch (e) { next(e); }
  };
  next();
}

export function Router() {
  const layers = [];
  const router = (req, res, done) => {
    const outerPath = req.path;
    const finish = (err) => { req.path = outerPath; done(err); };
    let i = 0;
    const next = (err) => {
      if (err) return finish(err);
      const layer = layers[i++];
      if (!layer) return finish();
      if (layer.prefix !== undefined) {
        const p = layer.prefix;
        if (p === '' || req.path === p || req.path.startsWith(p + '/')) {
          req.path = req.path.slice(p.length) || '/';
          return chain(layer.fns, req, res, (e) => { req.path = outerPath; next(e); });
        }
        return next();
      }
      if (layer.method !== req.method) return next();
      const m = layer.re.exec(req.path);
      if (!m) return next();
      req.params = Object.fromEntries(layer.names.map((n, k) => [n, decodeURIComponent(m[k + 1])]));
      chain(layer.fns, req, res, next);
    };
    next();
  };
  router.use = (first, ...rest) => {
    if (typeof first === 'string') layers.push({ prefix: first.replace(/\/+$/, ''), fns: rest });
    else layers.push({ prefix: '', fns: [first, ...rest] });
  };
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    router[method] = (path, ...fns) => layers.push({ method: method.toUpperCase(), ...compile(path === '/' ? '' : path), fns });
  }
  return router;
}

// Send a request through an app and get back { status, body, headers }.
export function dispatch(app, req, onError) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {},
      status(code) { this.statusCode = code; return this; },
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      json(body) { resolve({ status: this.statusCode, body, res: this }); return this; },
    };
    app(req, res, (err) => onError(err, req, res));
  });
}
