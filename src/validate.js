'use strict';

const STATUSES = ['online', 'beta', 'dev', 'offline'];
const UPDATE_TYPES = ['feature', 'page', 'fix', 'improve', 'notice'];

function bad(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function str(val, field, { required = false, max = 200 } = {}) {
  if (val === undefined || val === null) val = '';
  if (typeof val !== 'string') throw bad(`${field} 必须是字符串`);
  const s = val.trim();
  if (required && !s) throw bad(`${field} 不能为空`);
  if (s.length > max) throw bad(`${field} 不能超过 ${max} 个字符`);
  return s;
}

/** 只允许 http(s) 绝对地址或站内相对路径，杜绝 javascript: 等协议 */
function url(val, field, { required = false } = {}) {
  const s = str(val, field, { required, max: 2000 });
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  let u;
  try {
    u = new URL(s);
  } catch {
    throw bad(`${field} 不是合法的 URL`);
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw bad(`${field} 只支持 http/https`);
  return s;
}

function strList(val, field, { maxItems = 8, maxLen = 20 } = {}) {
  if (val === undefined || val === null || val === '') return [];
  if (typeof val === 'string') val = val.split(/[,，\s]+/);
  if (!Array.isArray(val)) throw bad(`${field} 必须是数组`);
  const list = [...new Set(val.map((v) => str(v, field, { max: maxLen })).filter(Boolean))];
  if (list.length > maxItems) throw bad(`${field} 最多 ${maxItems} 个`);
  return list;
}

function links(val) {
  if (val === undefined || val === null) return [];
  if (!Array.isArray(val)) throw bad('附加链接必须是数组');
  if (val.length > 6) throw bad('附加链接最多 6 个');
  return val
    .map((l) => ({ label: str(l && l.label, '链接名称', { max: 20 }), url: url(l && l.url, '链接地址') }))
    .filter((l) => l.label && l.url);
}

const RESERVED_TEAM_SLUGS = new Set(['admin', 'api', 'showcase', 'showcase-light', 'team']);

function teamInput(body = {}) {
  const name = str(body.name, '团队名称', { required: true, max: 40 });
  const slug = str(body.slug, '团队标识 (slug)', { required: true, max: 32 }).toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,31}$/.test(slug)) {
    throw bad('团队标识需为 2-32 位小写字母、数字或连字符，且以字母或数字开头');
  }
  if (RESERVED_TEAM_SLUGS.has(slug)) throw bad(`团队标识「${slug}」为系统保留路径`);
  const sortOrder = Number(body.sortOrder ?? 0);
  if (!Number.isInteger(sortOrder)) throw bad('排序值必须是整数');
  return {
    name,
    slug,
    description: str(body.description, '团队简介', { max: 200 }),
    icon: str(body.icon, '团队图标', { max: 8 }) || '🏢',
    leader: str(body.leader, '团队负责人', { max: 40 }),
    contact: str(body.contact, '联系方式', { max: 80 }),
    sortOrder,
  };
}

function projectInput(body = {}) {
  const status = body.status || 'online';
  if (!STATUSES.includes(status)) throw bad(`状态必须是 ${STATUSES.join('/')}`);
  const color = body.color || '#6366f1';
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw bad('主题色必须是 #RRGGBB 格式');
  const sortOrder = Number(body.sortOrder ?? 0);
  if (!Number.isInteger(sortOrder)) throw bad('排序值必须是整数');
  let teamId = null;
  if (body.teamId !== undefined && body.teamId !== null && body.teamId !== '') {
    teamId = Number(body.teamId);
    if (!Number.isInteger(teamId) || teamId <= 0) throw bad('所属团队 ID 不合法');
  }
  return {
    teamId,
    name: str(body.name, '项目名称', { required: true, max: 40 }),
    description: str(body.description, '项目简介', { max: 300 }),
    url: url(body.url, '访问地址', { required: true }),
    links: links(body.links),
    team: str(body.team, '负责团队', { max: 40 }),
    owner: str(body.owner, '负责人', { max: 40 }),
    contact: str(body.contact, '联系方式', { max: 80 }),
    tags: strList(body.tags, '标签'),
    status,
    icon: str(body.icon, '图标', { max: 8 }) || '✨',
    color,
    sortOrder,
    pinned: Boolean(body.pinned),
  };
}

function updateInput(body = {}) {
  const type = body.type || 'feature';
  if (!UPDATE_TYPES.includes(type)) throw bad(`更新类型必须是 ${UPDATE_TYPES.join('/')}`);
  let createdAt = new Date();
  if (body.created_at || body.createdAt) {
    createdAt = new Date(body.created_at || body.createdAt);
    if (Number.isNaN(createdAt.getTime())) throw bad('created_at 不是合法时间');
  }
  return {
    title: str(body.title, '更新标题', { required: true, max: 120 }),
    content: str(body.content, '更新内容', { max: 1000 }),
    type,
    link: url(body.link, '更新链接'),
    externalId: str(body.external_id ?? body.externalId, 'external_id', { max: 100 }) || null,
    createdAt: createdAt.toISOString(),
  };
}

module.exports = { STATUSES, UPDATE_TYPES, teamInput, projectInput, updateInput, str };
