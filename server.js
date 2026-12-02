'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('./src/http-app');
const db = require('./src/db');
const auth = require('./src/auth');
const health = require('./src/health');
const { seedIfEmpty } = require('./src/seed');
const { teamInput, projectInput, updateInput, DEFAULT_CARD_CONFIG } = require('./src/validate');

const PORT = Number(process.env.PORT) || 3000;
const UPDATES_PER_PROJECT = Number(process.env.UPDATES_PER_PROJECT) || 20; // 每个看板最多展示条数
const UPDATE_RETENTION_DAYS = Number(process.env.UPDATE_RETENTION_DAYS) || 90; // 超过天数的更新不在看板展示
const HEALTH_INTERVAL_MS = (Number(process.env.HEALTH_CHECK_MINUTES ?? 5) || 0) * 60 * 1000;

auth.ensureInitialAdmin();
seedIfEmpty();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === '1');
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// 包装 async/同步路由，统一把异常交给错误处理中间件
const h = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next);
    if (r && typeof r.catch === 'function') r.catch(next);
  } catch (e) {
    next(e);
  }
};
const notFound = (msg = '资源不存在') => Object.assign(new Error(msg), { status: 404 });
const idParam = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound();
  return id;
};

// ───────────────────────── 数据序列化 ─────────────────────────
const retentionCutoff = () => new Date(Date.now() - UPDATE_RETENTION_DAYS * 86400 * 1000).toISOString();

function serializeUpdate(u) {
  return {
    id: u.id,
    projectId: u.project_id,
    title: u.title,
    content: u.content,
    type: u.type,
    link: u.link,
    source: u.source,
    externalId: u.external_id,
    createdAt: u.created_at,
  };
}

function parseCardConfig(rawStr) {
  try {
    const parsed = JSON.parse(rawStr || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...DEFAULT_CARD_CONFIG, ...parsed };
    }
  } catch {}
  return { ...DEFAULT_CARD_CONFIG };
}

function serializeProject(row, { admin = false, updates = [] } = {}) {
  const p = {
    id: row.id,
    teamId: row.team_id || null,
    teamSlug: row.team_slug || null,
    name: row.name,
    description: row.description,
    url: row.url,
    links: JSON.parse(row.links || '[]'),
    team: row.team,
    owner: row.owner,
    contact: row.contact,
    tags: JSON.parse(row.tags || '[]'),
    status: row.status,
    icon: row.icon,
    color: row.color,
    sortOrder: row.sort_order,
    pinned: Boolean(row.pinned),
    cardConfig: parseCardConfig(row.card_config),
    health: { status: row.health_status, checkedAt: row.health_checked_at },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updates: updates.map(serializeUpdate),
  };
  if (admin) p.apiKeyPrefix = row.api_key_prefix || null;
  return p;
}

const PROJECT_SELECT = `
  SELECT p.*, t.slug AS team_slug, COALESCE(t.name, p.team) AS team
  FROM projects p LEFT JOIN teams t ON t.id = p.team_id`;

function getProjectRow(id) {
  const row = db.prepare(`${PROJECT_SELECT} WHERE p.id = ?`).get(id);
  if (!row) throw notFound('项目不存在');
  return row;
}

function getTeamRowById(id) {
  const row = db.prepare('SELECT * FROM teams WHERE id = ?').get(id);
  if (!row) throw notFound('团队不存在');
  return row;
}

function getTeamRowBySlug(slug) {
  const row = db.prepare('SELECT * FROM teams WHERE slug = ?').get(String(slug || '').trim());
  if (!row) throw notFound('团队主页不存在');
  return row;
}

function resolveTeamFilter(param) {
  if (!param) return null;
  const s = String(param).trim();
  if (/^\d+$/.test(s)) return getTeamRowById(Number(s));
  return getTeamRowBySlug(s);
}

function resolveTeamRef(teamId, fallbackName) {
  if (teamId == null) return { teamId: null, teamName: fallbackName };
  const t = db.prepare('SELECT id, name FROM teams WHERE id = ?').get(teamId);
  if (!t) throw Object.assign(new Error('所选团队不存在'), { status: 400 });
  return { teamId: t.id, teamName: t.name };
}

function listTeamsWithStats() {
  const weekCutoff = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
  const rows = db
    .prepare(
      `SELECT t.*,
              COUNT(DISTINCT p.id) AS project_count,
              COUNT(DISTINCT CASE WHEN p.status = 'online' THEN p.id END) AS online_count,
              COUNT(DISTINCT CASE WHEN u.created_at >= ? THEN u.id END) AS recent_update_count
       FROM teams t
       LEFT JOIN projects p ON p.team_id = t.id
       LEFT JOIN updates u ON u.project_id = p.id
       GROUP BY t.id
       ORDER BY t.sort_order DESC, t.id ASC`
    )
    .all(weekCutoff);
  return rows.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    description: t.description,
    icon: t.icon,
    leader: t.leader,
    contact: t.contact,
    sortOrder: t.sort_order,
    url: `/team/${t.slug}`,
    projectCount: t.project_count,
    onlineCount: t.online_count,
    recentUpdateCount: t.recent_update_count,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  }));
}

const recentUpdatesStmt = () =>
  db.prepare('SELECT * FROM updates WHERE project_id = ? AND created_at >= ? ORDER BY created_at DESC, id DESC LIMIT ?');

// ───────────────────────── 公开接口（无需登录） ─────────────────────────
app.get('/api/teams', h((req, res) => {
  const ungroupedCount = db.prepare('SELECT COUNT(*) AS n FROM projects WHERE team_id IS NULL').get().n;
  res.json({ teams: listTeamsWithStats(), ungroupedCount });
}));

app.get('/api/teams/:slug', h((req, res) => {
  const isAdmin = Boolean(auth.getAdmin(req));
  const row = getTeamRowBySlug(req.params.slug);
  const team = listTeamsWithStats().find((t) => t.id === row.id);
  const rows = db.prepare(`${PROJECT_SELECT} WHERE p.team_id = ? ORDER BY p.pinned DESC, p.sort_order DESC, p.id ASC`).all(row.id);
  const stmt = recentUpdatesStmt();
  const cutoff = retentionCutoff();
  const ups = db
    .prepare(
      `SELECT u.*, p.name AS project_name, p.icon AS project_icon, p.color AS project_color
       FROM updates u JOIN projects p ON p.id = u.project_id
       WHERE p.team_id = ? AND u.created_at >= ? ORDER BY u.created_at DESC, u.id DESC LIMIT 30`
    )
    .all(row.id, cutoff);
  res.json({
    team,
    projects: rows.map((r) => serializeProject(r, { admin: isAdmin, updates: stmt.all(r.id, cutoff, UPDATES_PER_PROJECT) })),
    updates: ups.map((u) => ({
      ...serializeUpdate(u),
      project: { name: u.project_name, icon: u.project_icon, color: u.project_color },
    })),
  });
}));

app.get('/api/projects', h((req, res) => {
  const isAdmin = Boolean(auth.getAdmin(req));
  const teamFilter = req.query.team ? resolveTeamFilter(req.query.team) : null;
  const rows = teamFilter
    ? db.prepare(`${PROJECT_SELECT} WHERE p.team_id = ? ORDER BY p.pinned DESC, p.sort_order DESC, p.id ASC`).all(teamFilter.id)
    : db.prepare(`${PROJECT_SELECT} ORDER BY p.pinned DESC, p.sort_order DESC, p.id ASC`).all();
  const stmt = recentUpdatesStmt();
  const cutoff = retentionCutoff();
  res.json({
    teams: listTeamsWithStats(),
    projects: rows.map((r) =>
      serializeProject(r, { admin: isAdmin, updates: stmt.all(r.id, cutoff, UPDATES_PER_PROJECT) })
    ),
  });
}));

// 全站最新动态（首页顶部横向滚动条，支持按团队过滤）
app.get('/api/updates', h((req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const teamFilter = req.query.team ? resolveTeamFilter(req.query.team) : null;
  const rows = teamFilter
    ? db
        .prepare(
          `SELECT u.*, p.name AS project_name, p.icon AS project_icon, p.color AS project_color
           FROM updates u JOIN projects p ON p.id = u.project_id
           WHERE p.team_id = ? AND u.created_at >= ? ORDER BY u.created_at DESC, u.id DESC LIMIT ?`
        )
        .all(teamFilter.id, retentionCutoff(), limit)
    : db
        .prepare(
          `SELECT u.*, p.name AS project_name, p.icon AS project_icon, p.color AS project_color
           FROM updates u JOIN projects p ON p.id = u.project_id
           WHERE u.created_at >= ? ORDER BY u.created_at DESC, u.id DESC LIMIT ?`
        )
        .all(retentionCutoff(), limit);
  res.json({
    updates: rows.map((u) => ({
      ...serializeUpdate(u),
      project: { name: u.project_name, icon: u.project_icon, color: u.project_color },
    })),
  });
}));

// ───────────────────────── 管理员认证 ─────────────────────────
app.post('/api/auth/login', h((req, res) => {
  const { username, password } = req.body || {};
  const r = auth.login(req, res, username, password);
  if (r.error) return res.status(r.status).json({ error: r.error });
  res.json({ admin: r.admin });
}));

app.post('/api/auth/logout', h((req, res) => {
  auth.destroySession(req, res);
  res.json({ ok: true });
}));

app.get('/api/auth/me', h((req, res) => res.json({ admin: auth.getAdmin(req) })));

// ───────────────────────── 团队管理（管理员） ─────────────────────────
app.post('/api/teams', auth.requireAdmin, h((req, res) => {
  const t = teamInput(req.body);
  const exists = db.prepare('SELECT id FROM teams WHERE slug = ?').get(t.slug);
  if (exists) return res.status(409).json({ error: `团队标识「${t.slug}」已存在` });
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO teams (slug, name, description, icon, leader, contact, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(t.slug, t.name, t.description, t.icon, t.leader, t.contact, t.sortOrder, now, now);
  const team = listTeamsWithStats().find((x) => x.id === Number(info.lastInsertRowid));
  res.status(201).json({ team });
}));

app.put('/api/teams/:id', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getTeamRowById(id);
  const t = teamInput(req.body);
  const dup = db.prepare('SELECT id FROM teams WHERE slug = ? AND id != ?').get(t.slug, id);
  if (dup) return res.status(409).json({ error: `团队标识「${t.slug}」已被其他团队使用` });
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare(
      `UPDATE teams SET slug=?, name=?, description=?, icon=?, leader=?, contact=?, sort_order=?, updated_at=? WHERE id=?`
    ).run(t.slug, t.name, t.description, t.icon, t.leader, t.contact, t.sortOrder, now, id);
    db.prepare('UPDATE projects SET team = ? WHERE team_id = ?').run(t.name, id);
  });
  const team = listTeamsWithStats().find((x) => x.id === id);
  res.json({ team });
}));

app.delete('/api/teams/:id', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getTeamRowById(id);
  db.prepare('DELETE FROM teams WHERE id = ?').run(id);
  res.json({ ok: true });
}));

// ───────────────────────── 项目管理（管理员） ─────────────────────────
app.post('/api/projects', auth.requireAdmin, h((req, res) => {
  const p = projectInput(req.body);
  const ref = resolveTeamRef(p.teamId, p.team);
  const now = new Date().toISOString();
  const cardConfigJson = JSON.stringify(p.cardConfig || DEFAULT_CARD_CONFIG);
  const info = db
    .prepare(
      `INSERT INTO projects (team_id, name, description, url, links, team, owner, contact, tags, status, icon, color,
                             sort_order, pinned, card_config, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(ref.teamId, p.name, p.description, p.url, JSON.stringify(p.links), ref.teamName, p.owner, p.contact,
      JSON.stringify(p.tags), p.status, p.icon, p.color, p.sortOrder, p.pinned ? 1 : 0, cardConfigJson, now, now);
  res.status(201).json({ project: serializeProject(getProjectRow(Number(info.lastInsertRowid)), { admin: true }) });
}));

app.put('/api/projects/:id', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  const existing = getProjectRow(id);
  const p = projectInput(req.body);
  const ref = resolveTeamRef(p.teamId, p.team);
  const nextCardConfig = p.cardConfig !== undefined ? JSON.stringify(p.cardConfig) : (existing.card_config || '{}');
  db.prepare(
    `UPDATE projects SET team_id=?, name=?, description=?, url=?, links=?, team=?, owner=?, contact=?, tags=?, status=?,
            icon=?, color=?, sort_order=?, pinned=?, card_config=?, updated_at=?,
            health_status = CASE WHEN url = ? THEN health_status ELSE 'unknown' END
     WHERE id = ?`
  ).run(ref.teamId, p.name, p.description, p.url, JSON.stringify(p.links), ref.teamName, p.owner, p.contact,
    JSON.stringify(p.tags), p.status, p.icon, p.color, p.sortOrder, p.pinned ? 1 : 0, nextCardConfig,
    new Date().toISOString(), p.url, id);
  res.json({ project: serializeProject(getProjectRow(id), { admin: true }) });
}));

app.delete('/api/projects/:id', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getProjectRow(id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  res.json({ ok: true });
}));

// 生成 / 重置项目推送密钥：明文只在此时返回一次，库里只存哈希
app.post('/api/projects/:id/api-key', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getProjectRow(id);
  const key = `nav_${crypto.randomBytes(24).toString('base64url')}`;
  db.prepare('UPDATE projects SET api_key_hash = ?, api_key_prefix = ? WHERE id = ?').run(
    auth.sha256(key), key.slice(0, 10), id
  );
  res.json({ apiKey: key, prefix: key.slice(0, 10) });
}));

app.delete('/api/projects/:id/api-key', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getProjectRow(id);
  db.prepare('UPDATE projects SET api_key_hash = NULL, api_key_prefix = NULL WHERE id = ?').run(id);
  res.json({ ok: true });
}));

// 管理员查看项目全部更新（含超过保留期的）
app.get('/api/projects/:id/updates', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getProjectRow(id);
  const rows = db.prepare('SELECT * FROM updates WHERE project_id = ? ORDER BY created_at DESC, id DESC LIMIT 500').all(id);
  res.json({ updates: rows.map(serializeUpdate) });
}));

app.post('/api/projects/:id/updates', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  getProjectRow(id);
  const u = updateInput(req.body);
  const info = db
    .prepare(`INSERT INTO updates (project_id, title, content, type, link, source, created_at) VALUES (?, ?, ?, ?, ?, 'admin', ?)`)
    .run(id, u.title, u.content, u.type, u.link, u.createdAt);
  const row = db.prepare('SELECT * FROM updates WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ update: serializeUpdate(row) });
}));

app.delete('/api/updates/:id', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  const info = db.prepare('DELETE FROM updates WHERE id = ?').run(id);
  if (!info.changes) throw notFound('更新不存在');
  res.json({ ok: true });
}));

app.post('/api/health/check', auth.requireAdmin, h(async (req, res) => {
  await health.checkAll(`http://127.0.0.1:${PORT}`);
  res.json({ ok: true });
}));

// ───────────────────────── 管理员账号管理 ─────────────────────────
app.get('/api/admins', auth.requireAdmin, h((req, res) => {
  res.json({ admins: db.prepare('SELECT id, username, created_at AS createdAt FROM admins ORDER BY id').all() });
}));

app.post('/api/admins', auth.requireAdmin, h((req, res) => {
  const { username, password } = req.body || {};
  const id = auth.createAdmin(username, password);
  res.status(201).json({ admin: { id, username } });
}));

app.delete('/api/admins/:id', auth.requireAdmin, h((req, res) => {
  const id = idParam(req);
  if (id === auth.getAdmin(req).id) return res.status(400).json({ error: '不能删除当前登录的账号' });
  const info = db.prepare('DELETE FROM admins WHERE id = ?').run(id);
  if (!info.changes) throw notFound('管理员不存在');
  res.json({ ok: true });
}));

app.put('/api/admins/me/password', auth.requireAdmin, h((req, res) => {
  const me = auth.getAdmin(req);
  const { oldPassword, newPassword } = req.body || {};
  const row = db.prepare('SELECT password_hash FROM admins WHERE id = ?').get(me.id);
  if (typeof oldPassword !== 'string' || !auth.verifyPassword(oldPassword, row.password_hash)) {
    return res.status(400).json({ error: '原密码不正确' });
  }
  auth.setPassword(me.id, newPassword);
  auth.login(req, res, me.username, newPassword); // 改密后重新签发当前会话
  res.json({ ok: true });
}));

// ───────────────────────── 推送接口（项目密钥鉴权） ─────────────────────────
// 每个密钥每分钟最多 60 次请求
const pushHits = new Map();
function pushRateLimited(keyHash) {
  const now = Date.now();
  const rec = pushHits.get(keyHash);
  if (!rec || rec.resetAt < now) {
    pushHits.set(keyHash, { count: 1, resetAt: now + 60 * 1000 });
    return false;
  }
  rec.count += 1;
  return rec.count > 60;
}

app.post('/api/push/updates', h((req, res) => {
  const header = req.get('authorization') || '';
  const key = (header.match(/^Bearer\s+(.+)$/i) || [])[1] || req.get('x-api-key');
  if (!key) return res.status(401).json({ error: '缺少推送密钥：请使用 Authorization: Bearer <key> 或 X-API-Key 头' });
  const keyHash = auth.sha256(key.trim());
  const project = db.prepare('SELECT id, name FROM projects WHERE api_key_hash = ?').get(keyHash);
  if (!project) return res.status(401).json({ error: '推送密钥无效或已被重置' });
  if (pushRateLimited(keyHash)) return res.status(429).json({ error: '推送过于频繁，请稍后再试' });

  const body = req.body || {};
  const items = Array.isArray(body.updates) ? body.updates : [body];
  if (items.length === 0 || items.length > 50) return res.status(400).json({ error: '单次推送 1-50 条' });
  const parsed = items.map((it, i) => {
    try {
      return updateInput(it);
    } catch (e) {
      throw Object.assign(new Error(`第 ${i + 1} 条：${e.message}`), { status: 400 });
    }
  });

  // 带 external_id 的同一条更新重复推送时，覆盖内容而不是重复插入（幂等）
  const upsert = db.prepare(`
    INSERT INTO updates (project_id, external_id, title, content, type, link, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'api', ?)
    ON CONFLICT (project_id, external_id) DO UPDATE SET
      title = excluded.title, content = excluded.content, type = excluded.type, link = excluded.link
    RETURNING id`);
  const ids = db.transaction(() =>
    parsed.map((u) => upsert.get(project.id, u.externalId, u.title, u.content, u.type, u.link, u.createdAt).id)
  );
  res.status(201).json({ ok: true, project: project.name, ids });
}));

// ───────────────────────── 页面路由（团队主页 & 管理后台） ─────────────────────────
app.get('/team/:slug', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req, res) => res.redirect('/admin/'));

// ───────────────────────── 错误处理 ─────────────────────────
app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: '请求体不是合法的 JSON' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? '服务器内部错误' : err.message });
});

app.listen(PORT, () => {
  console.log(`AI 提效导航已启动: http://localhost:${PORT}`);
  console.log(`特效样板页:        http://localhost:${PORT}/showcase/`);
  health.start(`http://127.0.0.1:${PORT}`, HEALTH_INTERVAL_MS);
});
