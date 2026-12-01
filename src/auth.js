'use strict';
// 管理员认证：scrypt 哈希密码 + HttpOnly Cookie 会话。
// 访客浏览不需要登录；只有管理操作需要管理员会话。
const crypto = require('crypto');
const db = require('./db');

const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;
const COOKIE_NAME = 'nav_sid';

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [alg, saltHex, hashHex] = String(stored).split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

function validateCredentials(username, password) {
  if (typeof username !== 'string' || !/^[\w.\-@]{3,32}$/.test(username)) {
    return '用户名需为 3-32 位字母、数字或 _ . - @';
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return '密码长度需为 8-128 位';
  }
  return null;
}

function createAdmin(username, password) {
  const err = validateCredentials(username, password);
  if (err) throw Object.assign(new Error(err), { status: 400 });
  const exists = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
  if (exists) throw Object.assign(new Error('该用户名已存在'), { status: 409 });
  const info = db
    .prepare('INSERT INTO admins (username, password_hash, created_at) VALUES (?, ?, ?)')
    .run(username, hashPassword(password), new Date().toISOString());
  return Number(info.lastInsertRowid);
}

function setPassword(adminId, password) {
  const err = validateCredentials('placeholder', password);
  if (err) throw Object.assign(new Error(err), { status: 400 });
  db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hashPassword(password), adminId);
  // 改密后让该管理员的其他会话全部失效
  db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(adminId);
}

/** 首次启动且没有任何管理员时，创建初始管理员 */
function ensureInitialAdmin() {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM admins').get();
  if (n > 0) return;
  const username = process.env.ADMIN_USERNAME || 'admin';
  const fromEnv = Boolean(process.env.ADMIN_PASSWORD);
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  createAdmin(username, password);
  const line = '═'.repeat(56);
  console.log(`\n╔${line}╗`);
  console.log('  已创建初始管理员账号');
  console.log(`  用户名: ${username}`);
  console.log(fromEnv ? '  密码:   (来自环境变量 ADMIN_PASSWORD)' : `  密码:   ${password}`);
  console.log('  请登录后尽快在「管理员」面板中修改密码。');
  console.log(`╚${line}╝\n`);
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function createSession(res, adminId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(
    sha256(token),
    adminId,
    expires.toISOString()
  );
  const secure = process.env.COOKIE_SECURE === '1' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
  );
}

function destroySession(req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

/** 返回当前请求的管理员 {id, username}，未登录返回 null */
function getAdmin(req) {
  if (req._admin !== undefined) return req._admin;
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  let admin = null;
  if (token) {
    admin =
      db
        .prepare(
          `SELECT a.id, a.username FROM sessions s JOIN admins a ON a.id = s.admin_id
           WHERE s.token_hash = ? AND s.expires_at > ?`
        )
        .get(sha256(token), new Date().toISOString()) || null;
  }
  req._admin = admin;
  return admin;
}

function requireAdmin(req, res, next) {
  if (!getAdmin(req)) return res.status(401).json({ error: '需要管理员登录' });
  // 写操作要求 JSON 请求体，配合 SameSite Cookie 防御 CSRF
  if (req.method !== 'GET' && req.method !== 'DELETE' && !req.is('application/json')) {
    return res.status(415).json({ error: '请求体必须为 application/json' });
  }
  next();
}

// 登录失败限流：每个 IP 15 分钟内最多 10 次失败
const loginFailures = new Map();
function loginAllowed(ip) {
  const rec = loginFailures.get(ip);
  if (!rec || rec.resetAt < Date.now()) return true;
  return rec.count < 10;
}
function recordLoginFailure(ip) {
  const rec = loginFailures.get(ip);
  if (!rec || rec.resetAt < Date.now()) {
    loginFailures.set(ip, { count: 1, resetAt: Date.now() + 15 * 60 * 1000 });
  } else rec.count += 1;
}

function login(req, res, username, password) {
  const ip = req.ip;
  if (!loginAllowed(ip)) return { status: 429, error: '尝试次数过多，请 15 分钟后再试' };
  const row =
    typeof username === 'string'
      ? db.prepare('SELECT id, username, password_hash FROM admins WHERE username = ?').get(username)
      : null;
  if (!row || typeof password !== 'string' || !verifyPassword(password, row.password_hash)) {
    recordLoginFailure(ip);
    return { status: 401, error: '用户名或密码错误' };
  }
  loginFailures.delete(ip);
  createSession(res, row.id);
  return { status: 200, admin: { id: row.id, username: row.username } };
}

module.exports = {
  sha256,
  hashPassword,
  verifyPassword,
  createAdmin,
  setPassword,
  ensureInitialAdmin,
  getAdmin,
  requireAdmin,
  login,
  destroySession,
};
