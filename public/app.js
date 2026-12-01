'use strict';
/* ============================================================
   AI 提效导航 — 前端逻辑（原生 JS，无构建）
   ============================================================ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const teamMatch = location.pathname.match(/^\/team\/([^/]+)\/?$/);
const state = {
  projects: [],
  updates: [],
  teams: [],
  activeTeam: null,
  activeTeamSlug: teamMatch ? decodeURIComponent(teamMatch[1]) : null,
  viewMode: 'grouped',
  selectedTeam: 'all',
  admin: null,
  query: '',
  filter: 'all',
};

const STATUS_LABEL = { online: '运行中', beta: '公测', dev: '开发中', offline: '已下线' };
const TYPE_LABEL = { page: '新页面', feature: '新功能', improve: '优化', fix: '修复', notice: '公告' };
const HEALTH_LABEL = { up: '可访问', down: '不可达', unknown: '未检测' };

// 线性单色 SVG 图标库（替代系统彩色 Emoji，统一高定质感；自定义字符保留原样降级）
const SVG_ICONS = {
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4M21 5h-4M5 17v4M7 19H3"/>',
  prism: '<polygon points="12 3 21 18 3 18"/><path d="M12 3v15M7.5 10.5L16.5 10.5"/>',
  code: '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/><line x1="14" y1="5" x2="10" y2="19"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 19.5V5.5M8 7h8M8 11h5"/>',
  flask: '<path d="M9 3h6M10 3v5l-5.2 9.2A2 2 0 0 0 6.5 20h11a2 2 0 0 0 1.7-2.8L14 8V3"/><path d="M7.5 14.5h9"/>',
  chart: '<line x1="4" y1="20" x2="20" y2="20"/><rect x="6" y="12" width="3" height="5" rx="1"/><rect x="11" y="8" width="3" height="9" rx="1"/><rect x="16" y="4" width="3" height="13" rx="1"/>',
  scale: '<line x1="12" y1="3" x2="12" y2="20"/><line x1="7" y1="20" x2="17" y2="20"/><line x1="5" y1="7" x2="19" y2="7"/><path d="M5 7l-2.5 6h5zM19 7l-2.5 6h5z"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  zap: '<polygon points="13 2 4 14 12 14 11 22 20 10 12 10 13 2"/>',
  layers: '<polygon points="12 3 21 8 12 13 3 8 12 3"/><polyline points="3 12.5 12 17.5 21 12.5"/><polyline points="3 17 12 22 21 17"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><line x1="3" y1="12" x2="21" y2="12"/>',
};
const EMOJI_ICON_MAP = {
  '🛸': 'sparkles', '💎': 'prism', '🤖': 'code', '📝': 'mic', '📚': 'book',
  '🧪': 'flask', '📊': 'chart', '⚖️': 'scale', '✨': 'sparkles', '⚙️': 'cpu',
  '💡': 'zap', '📦': 'layers', '🏢': 'layers', '🚀': 'zap', '🌐': 'globe',
};

function renderIcon(raw, size = 18) {
  const key = EMOJI_ICON_MAP[raw] || (SVG_ICONS[raw] ? raw : null);
  if (!key) return `<span>${esc(raw || '✨')}</span>`;
  return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${SVG_ICONS[key]}</svg>`;
}

// ---------- 工具 ----------
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 只允许 http(s) 与站内路径，防止 javascript: 链接
const safeUrl = (u) => (/^(https?:\/\/|\/(?!\/))/i.test(u || '') ? u : '#');

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} 天前`;
  return new Date(iso).toLocaleDateString('zh-CN');
}
const fullTime = (iso) => new Date(iso).toLocaleString('zh-CN', { hour12: false });

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && state.admin && path !== '/api/auth/login') {
      state.admin = null;
      renderAdmin();
    }
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

let toastTimer;
function toast(msg, isError = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show${isError ? ' error' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), 2600);
}

function openDialog(id) {
  const d = document.getElementById(id);
  const err = $('[data-error]', d);
  if (err) err.textContent = '';
  d.showModal();
  return d;
}
document.addEventListener('click', (e) => {
  const close = e.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
  // 点击遮罩关闭
  if (e.target.tagName === 'DIALOG') e.target.close();
  const copyTarget = e.target.closest('[data-copy-target]');
  if (copyTarget) {
    const el = document.getElementById(copyTarget.dataset.copyTarget);
    if (el) navigator.clipboard.writeText(el.textContent).then(() => toast('已复制'), () => toast('复制失败', true));
  }
});

// ---------- 数据加载 ----------
async function loadAll() {
  if (state.activeTeamSlug) {
    const [teamData, teamsRes] = await Promise.all([
      api(`/api/teams/${encodeURIComponent(state.activeTeamSlug)}`),
      api('/api/teams'),
    ]);
    state.activeTeam = teamData.team;
    state.projects = teamData.projects;
    state.updates = teamData.updates;
    state.teams = teamsRes.teams;
    document.title = `${teamData.team.name} · AI 提效项目导航`;
  } else {
    const [p, u] = await Promise.all([api('/api/projects'), api('/api/updates?limit=30')]);
    state.activeTeam = null;
    state.projects = p.projects;
    state.teams = p.teams || [];
    state.updates = u.updates;
    document.title = 'AI 提效项目导航';
  }
  render();
}

// ---------- 渲染 ----------
function render() {
  renderTeamContext();
  renderStats();
  renderFilters();
  renderTeamsStrip();
  renderGlobalTicker();
  renderGrid();
}

function renderTeamContext() {
  const crumb = $('#teamBreadcrumb');
  const t = state.activeTeam;
  if (!t) {
    if (crumb) crumb.hidden = true;
    return;
  }
  if (crumb) {
    crumb.hidden = false;
    const peers = state.teams
      .map((x) => `<a href="/team/${esc(x.slug)}" class="${x.slug === t.slug ? 'active' : ''}">${renderIcon(x.icon, 14)}<span>${esc(x.name)}</span></a>`)
      .join('');
    crumb.innerHTML = `<a class="crumb-back" href="/">← 返回总导航主页</a><div class="crumb-peers">${peers}</div>`;
  }
  const metaParts = [t.leader && `负责人：${t.leader}`, t.contact && `联系：${t.contact}`].filter(Boolean).join(' · ');
  $('#heroEyebrow').innerHTML = `<span class="pulse"></span>团队独立主页 · /team/${esc(t.slug)}`;
  $('#heroTitle').innerHTML = `<span class="hero-team-ico">${renderIcon(t.icon, 30)}</span><span class="gradient-text">${esc(t.name)}</span>`;
  $('#heroLead').textContent = [t.description || '团队 AI 提效项目专属入口。', metaParts].filter(Boolean).join(' ');
}

function renderTeamsStrip() {
  const box = $('#teams');
  if (!box) return;
  if (state.activeTeam || !state.teams.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const total = state.projects.length;
  const tabs = state.teams
    .map((t) => {
      const isSelected = state.selectedTeam === t.slug;
      return `
      <div class="team-tab${isSelected ? ' active' : ''}">
        <button type="button" class="tt-btn" data-team-filter="${esc(t.slug)}" title="筛选「${esc(t.name)}」卡片">
          <span class="tp-icon">${renderIcon(t.icon, 14)}</span>
          <span class="tt-name">${esc(t.name)}</span>
          <span class="tt-cnt">${t.projectCount}</span>
        </button>
        <a class="tt-home" href="/team/${esc(t.slug)}" title="打开「${esc(t.name)}」独立主页">↗</a>
      </div>`;
    })
    .join('');
  box.innerHTML = `
    <div class="teams-toolbar">
      <div class="team-tabs" role="tablist" aria-label="团队分类">
        <div class="team-tab${state.selectedTeam === 'all' ? ' active' : ''}">
          <button type="button" class="tt-btn" data-team-filter="all">
            <span class="tt-name">全部团队</span>
            <span class="tt-cnt">${total}</span>
          </button>
        </div>
        ${tabs}
      </div>
      <div class="view-toggle" role="group" aria-label="视图切换">
        <button type="button" class="${state.viewMode === 'grouped' ? 'active' : ''}" data-view="grouped">分层</button>
        <button type="button" class="${state.viewMode === 'flat' ? 'active' : ''}" data-view="flat">平铺</button>
      </div>
    </div>`;
}

function renderStats() {
  const weekAgo = Date.now() - 7 * 86400 * 1000;
  const weekUpdates = state.projects.reduce(
    (n, p) => n + p.updates.filter((u) => new Date(u.createdAt).getTime() > weekAgo).length, 0);
  const teamCount = state.activeTeam ? 1 : (state.teams.length || new Set(state.projects.map((p) => p.team).filter(Boolean)).size);
  const onlineCount = state.projects.filter((p) => p.status === 'online').length;
  const items = [
    [state.projects.length, 'PROJECTS'],
    [teamCount, state.activeTeam ? 'TEAM' : 'TEAMS'],
    [weekUpdates, 'WEEKLY UPDATES'],
    [onlineCount, 'ONLINE'],
  ];
  $('#stats').innerHTML = items
    .map(([n, l], idx) => `${idx ? '<i class="stat-sep">/</i>' : ''}<span class="stat-inline"><b data-count="${n}">00</b><span>${l}</span></span>`)
    .join('');
  $$('#stats [data-count]').forEach(countUp);
  const statusEl = $('#topStatus span');
  if (statusEl) statusEl.textContent = `${state.projects.length} 个项目 · ${onlineCount} 运行中`;
}

// 数字滚动动画（两位补零等宽输出）
function countUp(el) {
  const target = Number(el.dataset.count);
  const start = performance.now();
  const dur = 750;
  const step = (now) => {
    const t = Math.min((now - start) / dur, 1);
    const val = Math.round(target * (1 - Math.pow(1 - t, 3)));
    el.textContent = String(val).padStart(2, '0');
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderFilters() {
  const tagCount = new Map();
  state.projects.forEach((p) => p.tags.forEach((t) => tagCount.set(t, (tagCount.get(t) || 0) + 1)));
  const tags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t);
  const chips = [['all', '全部'], ['status:online', '运行中'], ['status:beta', '公测'], ['recent', '最近更新'], ...tags.map((t) => [`tag:${t}`, `# ${t}`])];
  if (state.filter.startsWith('tag:') && !tags.includes(state.filter.slice(4))) state.filter = 'all';
  $('#filters').innerHTML = chips
    .map(([v, l]) => `<button class="chip${state.filter === v ? ' active' : ''}" data-filter="${esc(v)}">${esc(l)}</button>`)
    .join('');
}

function renderGlobalTicker() {
  const box = $('#globalTicker');
  if (!state.updates.length) return (box.hidden = true);
  box.hidden = false;
  const item = (u) => `
    <span class="gt-item">
      <span class="gt-ico">${renderIcon(u.project.icon, 13)}</span><b>${esc(u.project.name)}</b>
      <span class="type ${esc(u.type)}">${TYPE_LABEL[u.type] || u.type}</span>
      ${esc(u.title)}<time>${timeAgo(u.createdAt)}</time>
    </span>`;
  const html = state.updates.map(item).join('');
  const track = $('#globalTrack');
  track.innerHTML = html + html; // 复制一份实现无缝循环
  track.style.setProperty('--dur', `${Math.max(state.updates.length * 5, 30)}s`);
}

function filteredProjects() {
  const q = state.query.trim().toLowerCase();
  let list = state.projects.filter((p) => {
    if (state.selectedTeam !== 'all' && p.teamSlug !== state.selectedTeam) return false;
    if (q) {
      const hay = [p.name, p.description, p.team, p.owner, ...p.tags].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (state.filter.startsWith('status:')) return p.status === state.filter.slice(7);
    if (state.filter.startsWith('tag:')) return p.tags.includes(state.filter.slice(4));
    return true;
  });
  if (state.filter === 'recent') {
    const last = (p) => (p.updates[0] ? new Date(p.updates[0].createdAt).getTime() : 0);
    list = [...list].sort((a, b) => last(b) - last(a));
  }
  return list;
}

function boardHtml(p) {
  const ups = p.updates;
  if (!ups.length) return `<div class="board-empty">暂无更新</div>`;
  const row = (u) => {
    const title = u.link
      ? `<a href="${esc(safeUrl(u.link))}" target="_blank" rel="noopener" title="${esc(u.title)}">${esc(u.title)}</a>`
      : `<span class="t" title="${esc(u.content || u.title)}">${esc(u.title)}</span>`;
    return `<li class="board-item"><span class="type">${TYPE_LABEL[u.type] || esc(u.type)}</span>${title}<time title="${fullTime(u.createdAt)}">${timeAgo(u.createdAt)}</time></li>`;
  };
  const items = ups.map(row).join('');
  const canStep = ups.length > 2;
  const tail = canStep ? ups.slice(0, 2).map(row).join('') : '';
  return `<div class="board-viewport"><ul class="board-track"${canStep ? ` data-step-count="${ups.length}"` : ''} style="list-style:none; margin:0; padding:0">${items}${tail}</ul></div>`;
}

function cardHtml(p, i, { featured = false } = {}) {
  const admin = state.admin
    ? `<div class="card-admin">
        <button class="icon-btn" data-action="edit" title="编辑">✎</button>
        <button class="icon-btn" data-action="manage-updates" title="管理更新">☰</button>
        <button class="icon-btn" data-action="api-key" title="推送密钥">⚿</button>
        <button class="icon-btn danger" data-action="delete" title="删除">🗑</button>
      </div>`
    : '';
  const meta = [p.team, p.owner].filter(Boolean).map(esc).join(' · ') || '&nbsp;';
  const links = p.links
    .map((l) => `<a class="btn btn-ghost btn-sm card-link" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)}</a>`)
    .join('');
  const hs = p.health?.status || 'unknown';
  const hTitle = p.health?.checkedAt ? `最近检测：${fullTime(p.health.checkedAt)}` : '尚未检测';
  return `
  <article class="card ${esc(p.status)}${featured ? ' card-featured' : ''}" data-id="${p.id}" style="animation-delay:${Math.min(i * 40, 320)}ms">
    <div class="card-glow" aria-hidden="true"></div>
    ${admin}
    ${featured ? `<div class="featured-kicker"><span>FEATURED</span><i>·</i><span>${esc(p.team || '精选项目')}</span></div>` : ''}
    <div class="card-head">
      <div class="card-icon">${renderIcon(p.icon, featured ? 22 : 19)}</div>
      <div class="card-title">
        <h3>${esc(p.name)}${p.pinned && !featured ? '<span class="pin">置顶</span>' : ''}</h3>
        <div class="card-meta">${meta}</div>
      </div>
      <span class="badge ${esc(p.status)}">${STATUS_LABEL[p.status] || esc(p.status)}</span>
    </div>
    <p class="card-desc" title="${esc(p.description)}">${esc(p.description) || '<span class="muted">暂无简介</span>'}</p>
    ${p.tags.length ? `<div class="tags">${p.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="board">
      <div class="board-head">
        <span class="left">${p.updates.length ? '<span class="live-dot"></span>' : ''}最近更新 · ${p.updates.length}</span>
        <button data-action="timeline">全部 →</button>
      </div>
      ${boardHtml(p)}
    </div>
    <div class="card-foot">
      <div class="card-actions">
        <a class="btn btn-primary btn-sm" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">进入项目 ↗</a>
        ${links}
      </div>
      <span class="health ${esc(hs)}" title="${esc(hTitle)}"><i></i>${HEALTH_LABEL[hs] || hs}</span>
    </div>
  </article>`;
}

let boardTimers = [];
function startSteppedBoards() {
  boardTimers.forEach((id) => clearTimeout(id));
  boardTimers = [];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  $$('.board-track[data-step-count]').forEach((track, idx) => {
    const count = Number(track.dataset.stepCount);
    if (!count || count <= 2) return;
    const viewport = track.closest('.board-viewport');
    let step = 0;
    const ROW_H = 36;

    const scheduleNext = (delay) => {
      const id = setTimeout(() => {
        if (!document.body.contains(track)) return;
        if (!document.hidden && !(viewport && viewport.matches(':hover'))) {
          step++;
          track.style.transition = 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
          track.style.transform = `translateY(-${step * ROW_H}px)`;
          if (step >= count) {
            const resetId = setTimeout(() => {
              track.style.transition = 'none';
              track.style.transform = 'translateY(0)';
              step = 0;
            }, 580);
            boardTimers.push(resetId);
          }
        }
        scheduleNext(3600 + (idx % 3) * 450);
      }, delay);
      boardTimers.push(id);
    };
    scheduleNext(1800 + (idx % 4) * 750);
  });
}

function renderGrid() {
  const list = filteredProjects();
  const wrap = $('#projectsWrap');
  const isDefaultHome = !state.activeTeam && state.viewMode === 'grouped' && !state.query.trim() && state.filter === 'all' && state.selectedTeam === 'all';
  if (isDefaultHome && state.teams.length) {
    const groups = [];
    const pinned = list.filter((p) => p.pinned);
    const rest = list.filter((p) => !p.pinned);

    if (pinned.length) {
      groups.push(`
        <section class="team-group featured-section">
          <div class="team-group-head">
            <div class="tg-left">
              <span class="tg-icon">${renderIcon('sparkles', 17)}</span>
              <div>
                <div class="tg-title"><h2>精选推荐</h2><span class="tg-count">FEATURED · ${pinned.length}</span></div>
                <div class="tg-desc">置顶样板与核心提效入口</div>
              </div>
            </div>
          </div>
          <div class="grid grid-featured">${pinned.map((p, i) => cardHtml(p, i, { featured: true })).join('')}</div>
        </section>`);
    }

    for (const t of state.teams) {
      const items = rest.filter((p) => p.teamId === t.id);
      if (!items.length) continue;
      groups.push(`
        <section class="team-group">
          <div class="team-group-head">
            <div class="tg-left">
              <span class="tg-icon">${renderIcon(t.icon, 17)}</span>
              <div>
                <div class="tg-title"><h2>${esc(t.name)}</h2><span class="tg-count">${items.length} 个项目</span></div>
                ${t.description ? `<div class="tg-desc">${esc(t.description)}</div>` : ''}
              </div>
            </div>
            <a class="tg-home" href="/team/${esc(t.slug)}">进入团队主页 →</a>
          </div>
          <div class="grid">${items.map((p, i) => cardHtml(p, i)).join('')}</div>
        </section>`);
    }
    const ungrouped = rest.filter((p) => !state.teams.some((t) => t.id === p.teamId));
    if (ungrouped.length) {
      groups.push(`
        <section class="team-group">
          <div class="team-group-head">
            <div class="tg-left"><span class="tg-icon">${renderIcon('layers', 17)}</span><div><div class="tg-title"><h2>其他项目</h2><span class="tg-count">${ungrouped.length} 个项目</span></div></div></div>
          </div>
          <div class="grid">${ungrouped.map((p, i) => cardHtml(p, i)).join('')}</div>
        </section>`);
    }
    wrap.innerHTML = groups.join('');
  } else {
    wrap.innerHTML = `<div class="grid" id="grid">${list.map((p, i) => cardHtml(p, i)).join('')}</div>`;
  }
  $('#empty').hidden = list.length > 0;
  startSteppedBoards();
}

function renderAdmin() {
  const a = state.admin;
  $('#adminBar').hidden = !a;
  if ($('#topUtils')) $('#topUtils').hidden = Boolean(a);
  $('#loginLink').hidden = Boolean(a);
  document.body.classList.toggle('is-admin', Boolean(a));
  if (a) $('#adminName').textContent = a.username;
}

const projectById = (id) => state.projects.find((p) => p.id === Number(id));

// ---------- 交互：搜索 / 筛选 ----------
$('#search').addEventListener('input', (e) => {
  state.query = e.target.value;
  renderGrid();
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    e.preventDefault();
    $('#search').focus();
  }
});
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filter]');
  if (!b) return;
  state.filter = b.dataset.filter;
  renderFilters();
  renderGrid();
});
$('#teams').addEventListener('click', (e) => {
  const viewBtn = e.target.closest('[data-view]');
  if (viewBtn) {
    state.viewMode = viewBtn.dataset.view;
    renderTeamsStrip();
    renderGrid();
    return;
  }
  const teamBtn = e.target.closest('[data-team-filter]');
  if (teamBtn) {
    const slug = teamBtn.dataset.teamFilter;
    state.selectedTeam = state.selectedTeam === slug ? 'all' : slug;
    renderTeamsStrip();
    renderGrid();
  }
});

// ---------- 交互：按钮动作 ----------
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const card = btn.closest('.card');
  const project = card ? projectById(card.dataset.id) : null;
  const action = btn.dataset.action;
  try {
    if (action === 'login') openDialog('loginDialog');
    else if (action === 'focus-search') {
      const s = $('#search');
      s.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => s.focus(), 180);
    } else if (action === 'api-docs') {
      const origin = location.origin;
      $('#docCurl').textContent = pushExample('nav_你的项目密钥');
      $('#docPy').textContent = `import requests\n\nrequests.post(\n    "${origin}/api/push/updates",\n    headers={"Authorization": "Bearer nav_你的项目密钥"},\n    json={\n        "title": "上线了新的统计页面",\n        "type": "page",\n        "content": "支持按团队查看数据",\n        "link": "http://your-host/stats",\n        "external_id": "release-v1.2"\n    },\n    timeout=5,\n)`;
      openDialog('apiDocsDialog');
    } else if (action === 'logout') {
      await api('/api/auth/logout', { method: 'POST' });
      state.admin = null;
      renderAdmin();
      await loadAll();
      toast('已退出管理员模式');
    } else if (action === 'new-project') openProjectForm(null);
    else if (action === 'edit') openProjectForm(project);
    else if (action === 'delete') {
      if (!confirm(`确定删除「${project.name}」？其所有更新记录也会被删除。`)) return;
      await api(`/api/projects/${project.id}`, { method: 'DELETE' });
      toast('已删除');
      await loadAll();
    } else if (action === 'timeline') openTimeline(project, false);
    else if (action === 'manage-updates') openTimeline(project, true);
    else if (action === 'api-key') openKeyDialog(project);
    else if (action === 'admins') openAdmins();
    else if (action === 'health-check') {
      btn.disabled = true;
      btn.textContent = '检测中…';
      await api('/api/health/check', { method: 'POST', body: {} });
      await loadAll();
      toast('可用性检测完成');
      btn.disabled = false;
      btn.textContent = '检测可用性';
    }
  } catch (err) {
    toast(err.message, true);
  }
});

// ---------- 登录 ----------
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    const { admin } = await api('/api/auth/login', {
      method: 'POST',
      body: { username: f.username.value.trim(), password: f.password.value },
    });
    state.admin = admin;
    f.reset();
    f.closest('dialog').close();
    renderAdmin();
    await loadAll();
    toast(`欢迎，${admin.username}`);
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});

// ---------- 新增 / 编辑项目 ----------
let editingId = null;
function openProjectForm(p) {
  editingId = p ? p.id : null;
  const d = openDialog('projectDialog');
  const f = $('#projectForm');
  f.reset();
  f.teamId.innerHTML = '<option value="">未分类（独立显示）</option>' +
    state.teams.map((t) => `<option value="${t.id}">${esc(t.icon)} ${esc(t.name)}</option>`).join('');
  $('[data-title]', d).textContent = p ? `编辑「${p.name}」` : '新增项目';
  if (p) {
    for (const k of ['name', 'icon', 'url', 'description', 'team', 'owner', 'status', 'contact', 'sortOrder']) f[k].value = p[k] ?? '';
    f.teamId.value = p.teamId ? String(p.teamId) : '';
    f.color.value = p.color;
    f.tags.value = p.tags.join(', ');
    f.links.value = p.links.map((l) => `${l.label}|${l.url}`).join('\n');
    f.pinned.checked = p.pinned;
  } else if (state.activeTeam) {
    f.teamId.value = String(state.activeTeam.id);
    f.team.value = state.activeTeam.name;
  }
  f.name.focus();
}
$('#projectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const body = {
    teamId: f.teamId.value ? Number(f.teamId.value) : null,
    name: f.name.value, icon: f.icon.value, url: f.url.value, description: f.description.value,
    team: f.team.value, owner: f.owner.value, status: f.status.value, contact: f.contact.value,
    color: f.color.value, sortOrder: Number(f.sortOrder.value || 0), pinned: f.pinned.checked,
    tags: f.tags.value,
    links: f.links.value.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
      const i = line.indexOf('|');
      return i < 0 ? { label: '链接', url: line } : { label: line.slice(0, i).trim(), url: line.slice(i + 1).trim() };
    }),
  };
  try {
    if (editingId) await api(`/api/projects/${editingId}`, { method: 'PUT', body });
    else await api('/api/projects', { method: 'POST', body });
    f.closest('dialog').close();
    toast(editingId ? '已保存' : '项目已添加');
    await loadAll();
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});

// ---------- 更新时间线（公开查看 / 管理员管理） ----------
let timelineProject = null;
let timelineManage = false;
async function openTimeline(p, manage) {
  timelineProject = p;
  timelineManage = manage && Boolean(state.admin);
  const d = openDialog('updatesDialog');
  $('[data-title]', d).textContent = `${p.icon} ${p.name} · ${timelineManage ? '管理更新' : '更新记录'}`;
  $('#updateForm').hidden = !timelineManage;
  $('#updateForm').reset();
  let updates = p.updates;
  if (timelineManage) updates = (await api(`/api/projects/${p.id}/updates`)).updates;
  renderTimeline(updates);
}
function renderTimeline(updates) {
  const list = $('#updatesDialog [data-list]');
  if (!updates.length) return (list.innerHTML = '<li class="empty-row">暂无更新记录</li>');
  const SRC = { api: '接口推送', admin: '管理员发布', seed: '样例' };
  list.innerHTML = updates
    .map((u) => `
      <li>
        <div class="tl-top">
          <span class="type ${esc(u.type)}">${TYPE_LABEL[u.type] || esc(u.type)}</span>
          <span class="tl-title">${u.link ? `<a href="${esc(safeUrl(u.link))}" target="_blank" rel="noopener">${esc(u.title)} ↗</a>` : esc(u.title)}</span>
        </div>
        ${u.content ? `<div class="tl-content">${esc(u.content)}</div>` : ''}
        <time title="${fullTime(u.createdAt)}">${fullTime(u.createdAt)} · ${timeAgo(u.createdAt)}</time>
        ${timelineManage ? ` <span class="src">· ${SRC[u.source] || esc(u.source)}</span><button class="icon-btn danger" data-del-update="${u.id}" title="删除">✕</button>` : ''}
      </li>`)
    .join('');
}
$('#updatesDialog').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-update]');
  if (!b || !confirm('删除这条更新？')) return;
  try {
    await api(`/api/updates/${b.dataset.delUpdate}`, { method: 'DELETE' });
    renderTimeline((await api(`/api/projects/${timelineProject.id}/updates`)).updates);
    loadAll();
  } catch (err) {
    toast(err.message, true);
  }
});
$('#updateForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    await api(`/api/projects/${timelineProject.id}/updates`, {
      method: 'POST',
      body: { title: f.title.value, type: f.type.value, content: f.content.value, link: f.link.value },
    });
    f.reset();
    renderTimeline((await api(`/api/projects/${timelineProject.id}/updates`)).updates);
    toast('更新已发布');
    loadAll();
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});

// ---------- 推送密钥 ----------
function pushExample(key) {
  const origin = location.origin;
  return `curl -X POST ${origin}/api/push/updates \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"上线了新的统计页面","type":"page","content":"可按团队查看数据","link":"http://your-host/stats","external_id":"release-2026-12-01"}'`;
}
function openKeyDialog(p, newKey = null) {
  const d = document.getElementById('keyDialog');
  if (!d.open) openDialog('keyDialog');
  $('[data-title]', d).textContent = `${p.icon} ${p.name} · 推送密钥`;
  const has = Boolean(p.apiKeyPrefix);
  let html = `<p class="muted">项目团队用这个密钥调用推送接口，把更新写入本项目的滚动看板。密钥只能推送到本项目。</p>`;
  if (newKey) {
    html += `<div class="note">请立即复制保存，关闭后无法再次查看完整密钥。</div>
      <div class="key-box"><code>${esc(newKey)}</code><button class="btn btn-ghost btn-sm" data-copy="${esc(newKey)}">复制</button></div>
      <h3>调用示例</h3><pre class="code">${esc(pushExample(newKey))}</pre>`;
  } else if (has) {
    html += `<div class="key-box"><code>${esc(p.apiKeyPrefix)}••••••••••••••••</code></div>`;
  } else {
    html += `<p class="note">该项目尚未生成推送密钥。</p>`;
  }
  html += `<div class="dialog-actions">
      ${has || newKey ? '<button class="btn btn-danger btn-sm" data-key="revoke">作废密钥</button>' : ''}
      <button class="btn btn-primary btn-sm" data-key="generate">${has || newKey ? '重新生成' : '生成密钥'}</button>
    </div>`;
  $('[data-content]', d).innerHTML = html;
  d.dataset.projectId = p.id;
}
$('#keyDialog').addEventListener('click', async (e) => {
  const d = e.currentTarget;
  const p = projectById(d.dataset.projectId);
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    await navigator.clipboard.writeText(copy.dataset.copy).then(() => toast('已复制'), () => toast('复制失败，请手动选择', true));
    return;
  }
  const b = e.target.closest('[data-key]');
  if (!b) return;
  try {
    if (b.dataset.key === 'generate') {
      if (p.apiKeyPrefix && !confirm('重新生成后旧密钥立即失效，确定？')) return;
      const { apiKey, prefix } = await api(`/api/projects/${p.id}/api-key`, { method: 'POST', body: {} });
      p.apiKeyPrefix = prefix;
      openKeyDialog(p, apiKey);
    } else {
      if (!confirm('作废后该项目将无法推送更新，确定？')) return;
      await api(`/api/projects/${p.id}/api-key`, { method: 'DELETE' });
      p.apiKeyPrefix = null;
      openKeyDialog(p);
      toast('密钥已作废');
    }
  } catch (err) {
    toast(err.message, true);
  }
});

// ---------- 管理员账号 ----------
async function openAdmins() {
  openDialog('adminsDialog');
  await renderAdmins();
}
async function renderAdmins() {
  const { admins } = await api('/api/admins');
  $('#adminsDialog [data-list]').innerHTML = admins
    .map((a) => `<li><span>${esc(a.username)}${a.id === state.admin.id ? '<small>（当前）</small>' : ''}<small>${new Date(a.createdAt).toLocaleDateString('zh-CN')} 创建</small></span>
      ${a.id === state.admin.id ? '' : `<button class="btn btn-danger btn-sm" data-del-admin="${a.id}" data-name="${esc(a.username)}">删除</button>`}</li>`)
    .join('');
}
$('#adminsDialog').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-admin]');
  if (!b || !confirm(`删除管理员 ${b.dataset.name}？`)) return;
  try {
    await api(`/api/admins/${b.dataset.delAdmin}`, { method: 'DELETE' });
    await renderAdmins();
    toast('已删除');
  } catch (err) {
    toast(err.message, true);
  }
});
$('#addAdminForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#adminsDialog [data-error]');
  try {
    await api('/api/admins', { method: 'POST', body: { username: f.username.value.trim(), password: f.password.value } });
    f.reset();
    err.textContent = '';
    await renderAdmins();
    toast('管理员已添加');
  } catch (ex) {
    err.textContent = ex.message;
  }
});
$('#passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#adminsDialog [data-error]');
  try {
    await api('/api/admins/me/password', { method: 'PUT', body: { oldPassword: f.oldPassword.value, newPassword: f.newPassword.value } });
    f.reset();
    err.textContent = '';
    toast('密码已修改');
  } catch (ex) {
    err.textContent = ex.message;
  }
});

/* ============================================================
   科技感动效（浅色版）
   ============================================================ */

// 1) 卡片跟随鼠标的聚光灯 + 发光描边
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('.card');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - r.left}px`);
  card.style.setProperty('--my', `${e.clientY - r.top}px`);
});

// 2) 首屏标题解码（乱码 → 正文）
function decodeText(el) {
  const final = el.textContent;
  const glyphs = '01<>/{}[]#$%&*+=AIΣΔλ∑∆';
  let frame = 0;
  const total = 26;
  const tick = () => {
    frame++;
    el.textContent = [...final]
      .map((ch, i) => (i < (frame / total) * final.length ? ch : glyphs[(Math.random() * glyphs.length) | 0]))
      .join('');
    if (frame < total) requestAnimationFrame(tick);
    else el.textContent = final;
  };
  tick();
}

// 3) 首屏粒子星座（浅色、低透明度，鼠标靠近时连线）
function constellation() {
  const canvas = document.getElementById('constellation');
  if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w, h, pts;
  const mouse = { x: -1e4, y: -1e4 };
  const colors = ['79,70,229', '8,145,178', '236,72,153'];
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(90, Math.floor((w * h) / 14000));
    pts = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      c: colors[(Math.random() * colors.length) | 0], r: Math.random() * 1.6 + 0.8,
    }));
  }
  resize();
  addEventListener('resize', resize);
  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.parentElement.addEventListener('pointerleave', () => (mouse.x = mouse.y = -1e4));
  let visible = true;
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(canvas);
  (function loop() {
    requestAnimationFrame(loop);
    if (!visible) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      const dm = Math.hypot(p.x - mouse.x, p.y - mouse.y);
      if (dm < 160) { p.x += (p.x - mouse.x) * 0.006; p.y += (p.y - mouse.y) * 0.006; }
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 120) {
          ctx.strokeStyle = `rgba(${a.c},${(1 - d / 120) * 0.12})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (dm < 180) {
        ctx.strokeStyle = `rgba(${a.c},${(1 - dm / 180) * 0.28})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${a.c},0.42)`;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
    }
  })();
}

// ---------- 启动 ----------
(async function init() {
  $('#year').textContent = new Date().getFullYear();
  $('#grid').innerHTML = '<div class="skeleton"></div>'.repeat(3);
  constellation();
  decodeText($('.hero .gradient-text'));
  try {
    state.admin = (await api('/api/auth/me')).admin;
    renderAdmin();
    await loadAll();
  } catch (err) {
    $('#projectsWrap').innerHTML = '';
    const empty = $('#empty');
    if (empty) {
      empty.hidden = false;
      empty.innerHTML = state.activeTeamSlug
        ? `该团队主页不存在（${esc(err.message)}） · <a href="/" style="color:var(--accent);font-weight:600">返回总导航主页 →</a>`
        : `加载失败：${esc(err.message)}`;
    }
    toast(`加载失败：${err.message}`, true);
  }
  // 顶栏滚动态
  const topbar = $('.topbar');
  const syncScroll = () => topbar?.classList.toggle('scrolled', scrollY > 12);
  addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();

  // 每分钟刷新一次，让看板与相对时间保持最新（对话框打开时跳过）
  setInterval(() => {
    if (!document.querySelector('dialog[open]') && !document.hidden) loadAll().catch(() => {});
  }, 60 * 1000);
})();
