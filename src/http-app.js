'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function parseByteLimit(limit) {
  if (typeof limit === 'number' && Number.isFinite(limit)) return limit;
  const m = String(limit || '200kb').trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/);
  if (!m) return 200 * 1024;
  const val = Number(m[1]);
  const unit = m[2] || 'b';
  const mult = unit === 'gb' ? 1024 ** 3 : unit === 'mb' ? 1024 ** 2 : unit === 'kb' ? 1024 : 1;
  return Math.floor(val * mult);
}

function compileRoute(pattern) {
  if (pattern === '/') {
    return () => ({});
  }
  const clean = pattern.endsWith('/') && pattern.length > 1 ? pattern.slice(0, -1) : pattern;
  const parts = clean.split('/').slice(1);
  return (pathname) => {
    const pClean = pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
    if (pClean === '/' && parts.length > 0) return null;
    const reqParts = pClean === '/' ? [] : pClean.split('/').slice(1);
    if (reqParts.length !== parts.length) return null;
    const params = {};
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      if (seg.startsWith(':')) {
        const key = seg.slice(1);
        try {
          params[key] = decodeURIComponent(reqParts[i]);
        } catch {
          return null;
        }
      } else if (seg !== reqParts[i]) {
        return null;
      }
    }
    return params;
  };
}

function matchesPrefix(prefix, pathname) {
  if (!prefix || prefix === '/') return true;
  const clean = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
  return pathname === clean || pathname.startsWith(clean + '/');
}

function createQueryObject(searchParams) {
  const query = Object.create(null);
  for (const [k, v] of searchParams.entries()) {
    if (Object.prototype.hasOwnProperty.call(query, k)) {
      if (Array.isArray(query[k])) query[k].push(v);
      else query[k] = [query[k], v];
    } else {
      query[k] = v;
    }
  }
  return query;
}

function enhanceReqRes(req, res, settings) {
  let urlObj;
  try {
    urlObj = new URL(req.url || '/', 'http://localhost');
  } catch {
    return false;
  }

  req.path = urlObj.pathname || '/';
  req._search = urlObj.search || '';
  req.query = createQueryObject(urlObj.searchParams);
  req.params = {};

  Object.defineProperty(req, 'ip', {
    configurable: true,
    enumerable: true,
    get() {
      if (settings.get('trust proxy')) {
        const xff = req.headers['x-forwarded-for'];
        if (typeof xff === 'string' && xff.trim()) {
          return xff.split(',')[0].trim();
        }
      }
      return req.socket?.remoteAddress || '';
    },
  });

  req.get = function getHeader(name) {
    if (!name) return undefined;
    const key = String(name).toLowerCase();
    const val = req.headers[key];
    return Array.isArray(val) ? val.join(', ') : val;
  };

  req.is = function isContentType(expected) {
    const raw = req.headers['content-type'];
    if (!raw || typeof raw !== 'string') return false;
    const mime = raw.split(';')[0].trim().toLowerCase();
    if (!mime) return false;
    const want = String(expected || '').trim().toLowerCase();
    if (!want) return false;
    if (mime === want) return mime;
    if (!want.includes('/')) {
      const sub = mime.split('/')[1] || '';
      if (sub === want || sub.endsWith('+' + want)) return mime;
      return false;
    }
    const [wType, wSub] = want.split('/');
    const [mType, mSub] = mime.split('/');
    if ((wType === '*' || wType === mType) && (wSub === '*' || wSub === mSub || (mSub && mSub.endsWith('+' + wSub)))) {
      return mime;
    }
    return false;
  };

  res.status = function status(code) {
    res.statusCode = code;
    return res;
  };

  res.json = function json(obj) {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    const payload = JSON.stringify(obj === undefined ? null : obj);
    res.end(payload);
    return res;
  };

  res.redirect = function redirect(arg1, arg2) {
    let code = 302;
    let target = arg1;
    if (typeof arg1 === 'number') {
      code = arg1;
      target = arg2;
    } else if (typeof arg2 === 'number') {
      code = arg2;
    }
    res.statusCode = code;
    res.setHeader('Location', String(target || '/'));
    res.end();
    return res;
  };

  res.sendFile = function sendFile(absPath, cb) {
    const target = path.resolve(absPath);
    fs.stat(target, (err, stat) => {
      if (err || !stat.isFile()) {
        const notFound = err || Object.assign(new Error('文件不存在'), { status: 404 });
        if (!notFound.status) notFound.status = 404;
        if (cb) return cb(notFound);
        if (!res.headersSent) {
          res.status(notFound.status).json({ error: '页面不存在' });
        }
        return;
      }
      if (!res.headersSent) {
        res.statusCode = res.statusCode || 200;
        res.setHeader('Content-Type', getMimeType(target));
        res.setHeader('Content-Length', stat.size);
      }
      if (req.method === 'HEAD') {
        res.end();
        if (cb) cb();
        return;
      }
      const stream = fs.createReadStream(target);
      stream.on('error', (sErr) => {
        if (cb) cb(sErr);
        else if (!res.headersSent) res.status(500).json({ error: '读取文件失败' });
        else res.destroy(sErr);
      });
      stream.on('end', () => {
        if (cb) cb();
      });
      stream.pipe(res);
    });
  };

  return true;
}

function createApp() {
  const settings = new Map([
    ['x-powered-by', true],
    ['trust proxy', false],
  ]);
  const stack = [];

  function pushUse(prefix, fns) {
    for (const fn of fns) {
      if (Array.isArray(fn)) {
        pushUse(prefix, fn);
        continue;
      }
      if (typeof fn !== 'function') continue;
      stack.push({
        type: 'use',
        prefix,
        isError: fn.length === 4,
        fn,
      });
    }
  }

  function pushRoute(method, pattern, fns) {
    const match = compileRoute(pattern);
    for (const fn of fns) {
      if (Array.isArray(fn)) {
        pushRoute(method, pattern, fn);
        continue;
      }
      if (typeof fn !== 'function') continue;
      stack.push({
        type: 'route',
        method,
        match,
        isError: false,
        fn,
      });
    }
  }

  const app = function requestListener(req, res) {
    if (settings.get('x-powered-by')) {
      res.setHeader('X-Powered-By', 'ai-nav-portal');
    }
    if (!enhanceReqRes(req, res, settings)) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: '非法请求地址' }));
      return;
    }

    let idx = 0;

    function dispatch(err) {
      if (res.writableEnded) return;
      while (idx < stack.length) {
        const layer = stack[idx++];
        if (err) {
          if (!layer.isError) continue;
          if (layer.type === 'use' && !matchesPrefix(layer.prefix, req.path)) continue;
          invokeLayer(layer, err);
          return;
        }
        if (layer.isError) continue;
        if (layer.type === 'use') {
          if (!matchesPrefix(layer.prefix, req.path)) continue;
          req.params = {};
          invokeLayer(layer, null);
          return;
        }
        if (layer.method !== req.method && !(req.method === 'HEAD' && layer.method === 'GET')) {
          continue;
        }
        const params = layer.match(req.path);
        if (!params) continue;
        req.params = params;
        invokeLayer(layer, null);
        return;
      }

      if (!res.headersSent) {
        if (err) {
          const status = err.status || 500;
          if (status >= 500) console.error(err);
          res.status(status).json({ error: status >= 500 ? '服务器内部错误' : err.message });
        } else {
          res.status(404).end('Not Found');
        }
      }
    }

    function invokeLayer(layer, err) {
      let advanced = false;
      const next = (nextErr) => {
        if (advanced) return;
        advanced = true;
        dispatch(nextErr || null);
      };

      try {
        const result = err ? layer.fn(err, req, res, next) : layer.fn(req, res, next);
        if (result && typeof result.then === 'function') {
          result.then(undefined, (asyncErr) => next(asyncErr || new Error('异步处理异常')));
        }
      } catch (syncErr) {
        next(syncErr);
      }
    }

    dispatch(null);
  };

  app.disable = (key) => {
    settings.set(key, false);
    return app;
  };
  app.set = (key, val) => {
    settings.set(key, val);
    return app;
  };
  app.use = (first, ...rest) => {
    if (typeof first === 'string') {
      pushUse(first, rest);
    } else {
      pushUse('/', [first, ...rest]);
    }
    return app;
  };
  app.get = (pattern, ...fns) => {
    pushRoute('GET', pattern, fns);
    return app;
  };
  app.post = (pattern, ...fns) => {
    pushRoute('POST', pattern, fns);
    return app;
  };
  app.put = (pattern, ...fns) => {
    pushRoute('PUT', pattern, fns);
    return app;
  };
  app.delete = (pattern, ...fns) => {
    pushRoute('DELETE', pattern, fns);
    return app;
  };
  app.listen = (port, cb) => {
    const server = http.createServer(app);
    return server.listen(port, cb);
  };

  return app;
}

createApp.json = function jsonMiddleware({ limit = '200kb' } = {}) {
  const maxBytes = parseByteLimit(limit);

  return function parseJsonBody(req, res, next) {
    if (req.method === 'GET' || req.method === 'HEAD') {
      req.body = {};
      return next();
    }

    const cl = req.headers['content-length'];
    if (cl !== undefined && Number(cl) > maxBytes) {
      return next(Object.assign(new Error('请求体过大'), { status: 413 }));
    }

    const chunks = [];
    let total = 0;
    let done = false;

    function finish(err) {
      if (done) return;
      done = true;
      next(err);
    }

    req.on('data', (chunk) => {
      if (done) return;
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        return finish(Object.assign(new Error('请求体过大'), { status: 413 }));
      }
      chunks.push(chunk);
    });

    req.on('error', (err) => finish(err));

    req.on('end', () => {
      if (done) return;
      if (total === 0) {
        req.body = {};
        return finish();
      }
      if (!req.is('application/json')) {
        req.body = {};
        return finish();
      }
      try {
        const raw = Buffer.concat(chunks, total).toString('utf8');
        req.body = raw.trim() ? JSON.parse(raw) : {};
        finish();
      } catch (parseErr) {
        finish(Object.assign(parseErr, { type: 'entity.parse.failed', status: 400 }));
      }
    });
  };
};

createApp.static = function staticMiddleware(rootDir, { extensions = ['html'] } = {}) {
  const rootAbs = path.resolve(rootDir);

  async function tryStat(filePath) {
    try {
      return await fs.promises.stat(filePath);
    } catch {
      return null;
    }
  }

  return async function serveStatic(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }

    let decoded;
    try {
      decoded = decodeURIComponent(req.path);
    } catch {
      return next();
    }
    if (decoded.includes('\0')) return next();

    const relPath = decoded.replace(/^\/+/, '');
    const candidate = path.resolve(rootAbs, relPath);
    const relFromRoot = path.relative(rootAbs, candidate);
    if (relFromRoot.startsWith('..') || path.isAbsolute(relFromRoot)) {
      return next();
    }

    let resolved = candidate;
    let stat = await tryStat(resolved);

    if (stat && stat.isDirectory()) {
      if (!req.path.endsWith('/')) {
        return res.redirect(301, req.path + '/' + (req._search || ''));
      }
      const indexFile = path.join(resolved, 'index.html');
      const indexStat = await tryStat(indexFile);
      if (indexStat && indexStat.isFile()) {
        resolved = indexFile;
        stat = indexStat;
      } else {
        stat = null;
      }
    } else if (!stat && Array.isArray(extensions) && !path.extname(resolved)) {
      for (const ext of extensions) {
        const cleanExt = String(ext).replace(/^\./, '');
        const withExt = `${resolved}.${cleanExt}`;
        const extStat = await tryStat(withExt);
        if (extStat && extStat.isFile()) {
          resolved = withExt;
          stat = extStat;
          break;
        }
      }
    }

    if (!stat || !stat.isFile()) {
      return next();
    }

    if (req.path.startsWith('/vendor/')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', getMimeType(resolved));
    res.setHeader('Content-Length', stat.size);

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolved);
    stream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.destroy(err);
    });
    stream.pipe(res);
  };
};

module.exports = createApp;
