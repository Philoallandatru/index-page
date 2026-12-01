'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const state = { admin: null, projects: [], teams: [], admins: [], tab: 'projects' };
const STATUS_LABEL = { online: '运行中', beta: '公测', dev: '开发中', offline: '已下线' };
const HEALTH_LABEL = { up: '可访问', down: '不可达', unknown: '未检测' };
const TYPE_LABEL = { page: '新页面', feature: '新功能', improve: '优化', fix: '修复', notice: '公告' };

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = (u) => (/^(https?:\/\/|\/(?!\/))/i.test(u || '') ? u : '#');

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
      renderView();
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
  if (e.target.tagName === 'DIALOG') e.target.close();
});

function renderView() {
  const authed = Boolean(state.admin);
  $('#loginView').hidden = authed;
  $('#consoleView').hidden = !authed;
  if (authed) $('#adminName').textContent = state.admin.username;
}

async function loadConsole() {
  const [projRes, admRes] = await Promise.all([api('/api/projects'), api('/api/admins')]);
  state.projects = projRes.projects;
  state.teams = projRes.teams || [];
  state.admins = admRes.admins;
  renderConsole();
}

function renderConsole() {
  renderKpis();
  renderTeamFilter();
  renderProjectsTable();
  renderTeamsTable();
  renderAdminsList();
}

function renderKpis() {
  const weekAgo = Date.now() - 7 * 86400 * 1000;
  const weekUps = state.projects.reduce(
    (n, p) => n + p.updates.filter((u) => new Date(u.createdAt).getTime() > weekAgo).length, 0);
  const online = state.projects.filter((p) => p.status === 'online').length;
  const items = [
    [state.projects.length, '项目卡片总数'],
    [state.teams.length, '团队 / 分类层级'],
    [online, '运行中项目'],
    [weekUps, '近 7 天更新'],
  ];
  $('#kpis').innerHTML = items.map(([n, l]) => `<div class="kpi"><b>${n}</b><span>${l}</span></div>`).join('');
}

function renderTeamFilter() {
  const sel = $('#projTeamFilter');
  const cur = sel.value;
  sel.innerHTML =
    '<option value="all">全部团队</option>' +
    state.teams.map((t) => `<option value="${t.id}">${esc(t.icon)} ${esc(t.name)} (${t.projectCount})</option>`).join('') +
    '<option value="none">未分类</option>';
  if ([...sel.options].some((o) => o.value === cur)) sel.value = cur;
}

function renderProjectsTable() {
  const q = $('#projSearch').value.trim().toLowerCase();
  const tf = $('#projTeamFilter').value;
  const sf = $('#projStatusFilter').value;
  const list = state.projects.filter((p) => {
    if (tf === 'none' && p.teamId) return false;
    if (tf !== 'all' && tf !== 'none' && String(p.teamId || '') !== tf) return false;
    if (sf !== 'all' && p.status !== sf) return false;
    if (q) {
      const hay = [p.name, p.description, p.team, p.owner, ...p.tags].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  $('#projectEmpty').hidden = list.length > 0;
  $('#projectRows').innerHTML = list
    .map((p) => {
      const teamCell = p.teamSlug
        ? `<a class="team-link" href="/team/${esc(p.teamSlug)}" target="_blank">${esc(p.team)} ↗</a>`
        : `<span class="muted">${esc(p.team || '未分类')}</span>`;
      const hs = p.health?.status || 'unknown';
      return `
      <tr data-pid="${p.id}">
        <td>
          <div class="cell-main">
            <span class="cell-icon">${esc(p.icon)}</span>
            <div>
              <div class="cell-title">${esc(p.name)}${p.pinned ? '<span class="pin-tag">置顶</span>' : ''}</div>
              <div class="cell-sub" title="${esc(p.url)}">${esc(p.url)}</div>
            </div>
          </div>
        </td>
        <td>${teamCell}</td>
        <td>
          <span class="dot-badge ${esc(p.status)}"><i></i>${STATUS_LABEL[p.status] || esc(p.status)}</span>
          <span class="muted"> · </span>
          <span class="dot-badge ${esc(hs)}"><i></i>${HEALTH_LABEL[hs] || hs}</span>
        </td>
        <td>${p.updates.length} 条</td>
        <td>${p.apiKeyPrefix ? `<code>${esc(p.apiKeyPrefix)}…</code>` : '<span class="muted">未生成</span>'}</td>
        <td class="right">
          <div class="row-actions">
            <button type="button" class="btn btn-ghost btn-xs" data-p-action="edit">编辑</button>
            <button type="button" class="btn btn-ghost btn-xs" data-p-action="updates">更新</button>
            <button type="button" class="btn btn-ghost btn-xs" data-p-action="key">密钥</button>
            <button type="button" class="btn btn-danger btn-xs" data-p-action="delete">删除</button>
          </div>
        </td>
      </tr>`;
    })
    .join('');
}

function renderTeamsTable() {
  $('#teamEmpty').hidden = state.teams.length > 0;
  $('#teamRows').innerHTML = state.teams
    .map(
      (t) => `
      <tr data-tid="${t.id}">
        <td>
          <div class="cell-main">
            <span class="cell-icon">${esc(t.icon)}</span>
            <div>
              <div class="cell-title">${esc(t.name)}</div>
              <div class="cell-sub">${esc(t.description || '暂无简介')}</div>
            </div>
          </div>
        </td>
        <td><a class="team-link" href="/team/${esc(t.slug)}" target="_blank">/team/${esc(t.slug)} ↗</a></td>
        <td>${esc([t.leader, t.contact].filter(Boolean).join(' · ') || '—')}</td>
        <td>${t.projectCount} 个（${t.onlineCount} 运行中）</td>
        <td>${t.sortOrder}</td>
        <td class="right">
          <div class="row-actions">
            <button type="button" class="btn btn-ghost btn-xs" data-t-action="edit">编辑</button>
            <button type="button" class="btn btn-danger btn-xs" data-t-action="delete">删除</button>
          </div>
        </td>
      </tr>`
    )
    .join('');
}

function renderAdminsList() {
  $('#adminList').innerHTML = state.admins
    .map(
      (a) => `<li>
        <span>${esc(a.username)}${a.id === state.admin.id ? '<small>（当前）</small>' : ''}<small>${new Date(a.createdAt).toLocaleDateString('zh-CN')}</small></span>
        ${a.id === state.admin.id ? '' : `<button type="button" class="btn btn-danger btn-xs" data-del-admin="${a.id}" data-name="${esc(a.username)}">删除</button>`}
      </li>`
    )
    .join('');
}

// ---------- Tabs ----------
$$('.tabs button').forEach((b) =>
  b.addEventListener('click', () => {
    state.tab = b.dataset.tab;
    $$('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
    ['projects', 'teams', 'admins'].forEach((id) => {
      $(`#tab-${id}`).hidden = state.tab !== id;
    });
  })
);

// ---------- 登录 / 退出 ----------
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
    renderView();
    await loadConsole();
    toast(`欢迎回来，${admin.username}`);
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});

$('#logoutBtn').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' });
  state.admin = null;
  renderView();
  toast('已退出');
});

$('#healthBtn').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  b.disabled = true;
  b.textContent = '检测中…';
  try {
    await api('/api/health/check', { method: 'POST', body: {} });
    await loadConsole();
    toast('全部项目可用性检测完成');
  } catch (err) {
    toast(err.message, true);
  } finally {
    b.disabled = false;
    b.textContent = '检测可用性';
  }
});

// ---------- 项目 CRUD ----------
$('#projSearch').addEventListener('input', renderProjectsTable);
$('#projTeamFilter').addEventListener('change', renderProjectsTable);
$('#projStatusFilter').addEventListener('change', renderProjectsTable);
$('#newProjectBtn').addEventListener('click', () => openProjectForm(null));

let editingProjectId = null;
function openProjectForm(p) {
  editingProjectId = p ? p.id : null;
  const d = openDialog('projectDialog');
  const f = $('#projectForm');
  f.reset();
  f.teamId.innerHTML =
    '<option value="">未分类（独立显示）</option>' +
    state.teams.map((t) => `<option value="${t.id}">${esc(t.icon)} ${esc(t.name)}</option>`).join('');
  $('[data-title]', d).textContent = p ? `编辑「${p.name}」` : '新增项目卡片';
  if (p) {
    for (const k of ['name', 'icon', 'url', 'description', 'team', 'owner', 'status', 'contact', 'sortOrder']) f[k].value = p[k] ?? '';
    f.teamId.value = p.teamId ? String(p.teamId) : '';
    f.color.value = p.color;
    f.tags.value = p.tags.join(', ');
    f.links.value = p.links.map((l) => `${l.label}|${l.url}`).join('\n');
    f.pinned.checked = p.pinned;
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
    if (editingProjectId) await api(`/api/projects/${editingProjectId}`, { method: 'PUT', body });
    else await api('/api/projects', { method: 'POST', body });
    f.closest('dialog').close();
    toast(editingProjectId ? '项目已更新' : '项目卡片已新增');
    await loadConsole();
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});

$('#projectRows').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-p-action]');
  if (!b) return;
  const id = Number(b.closest('tr').dataset.pid);
  const p = state.projects.find((x) => x.id === id);
  if (!p) return;
  const act = b.dataset.pAction;
  if (act === 'edit') openProjectForm(p);
  else if (act === 'updates') openUpdates(p);
  else if (act === 'key') openKeyDialog(p);
  else if (act === 'delete') {
    if (!confirm(`确定删除项目「${p.name}」？其更新记录也会同步删除。`)) return;
    await api(`/api/projects/${p.id}`, { method: 'DELETE' });
    toast('项目已删除');
    await loadConsole();
  }
});

// ---------- 团队 CRUD ----------
$('#newTeamBtn').addEventListener('click', () => openTeamForm(null));
let editingTeamId = null;
function openTeamForm(t) {
  editingTeamId = t ? t.id : null;
  const d = openDialog('teamDialog');
  const f = $('#teamForm');
  f.reset();
  $('[data-title]', d).textContent = t ? `编辑团队「${t.name}」` : '新建团队 / 分类';
  if (t) {
    for (const k of ['name', 'icon', 'slug', 'description', 'leader', 'contact', 'sortOrder']) f[k].value = t[k] ?? '';
  }
  $('#slugPreview').textContent = `/team/${f.slug.value || '...'}`;
  f.name.focus();
}
$('#teamForm [name="slug"]').addEventListener('input', (e) => {
  $('#slugPreview').textContent = `/team/${e.target.value.trim().toLowerCase() || '...'}`;
});
$('#teamForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const body = {
    name: f.name.value, icon: f.icon.value, slug: f.slug.value,
    description: f.description.value, leader: f.leader.value, contact: f.contact.value,
    sortOrder: Number(f.sortOrder.value || 0),
  };
  try {
    if (editingTeamId) await api(`/api/teams/${editingTeamId}`, { method: 'PUT', body });
    else await api('/api/teams', { method: 'POST', body });
    f.closest('dialog').close();
    toast(editingTeamId ? '团队信息已更新' : '团队分类已创建');
    await loadConsole();
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});
$('#teamRows').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-t-action]');
  if (!b) return;
  const id = Number(b.closest('tr').dataset.tid);
  const t = state.teams.find((x) => x.id === id);
  if (!t) return;
  if (b.dataset.tAction === 'edit') openTeamForm(t);
  else if (b.dataset.tAction === 'delete') {
    if (!confirm(`确定删除团队「${t.name}」？所属项目不会被删除，仅改为「未分类」。`)) return;
    await api(`/api/teams/${t.id}`, { method: 'DELETE' });
    toast('团队已删除');
    await loadConsole();
  }
});

// ---------- 更新管理 ----------
let updatesProject = null;
async function openUpdates(p) {
  updatesProject = p;
  const d = openDialog('updatesDialog');
  $('[data-title]', d).textContent = `${p.icon} ${p.name} · 滚动看板更新`;
  $('#updateForm').reset();
  const { updates } = await api(`/api/projects/${p.id}/updates`);
  renderUpdates(updates);
}
function renderUpdates(updates) {
  const list = $('#updatesDialog [data-list]');
  if (!updates.length) return (list.innerHTML = '<li class="muted" style="padding:14px 0;border:0">暂无更新记录</li>');
  list.innerHTML = updates
    .map(
      (u) => `<li>
        <div class="tl-top"><span class="type">${TYPE_LABEL[u.type] || esc(u.type)}</span>${u.link ? `<a href="${esc(safeUrl(u.link))}" target="_blank">${esc(u.title)} ↗</a>` : esc(u.title)}</div>
        ${u.content ? `<div class="tl-content">${esc(u.content)}</div>` : ''}
        <time>${new Date(u.createdAt).toLocaleString('zh-CN', { hour12: false })}</time>
        <button type="button" class="icon-btn" data-del-u="${u.id}" title="删除">✕</button>
      </li>`
    )
    .join('');
}
$('#updateForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    await api(`/api/projects/${updatesProject.id}/updates`, {
      method: 'POST',
      body: { title: f.title.value, type: f.type.value, content: f.content.value, link: f.link.value },
    });
    f.reset();
    renderUpdates((await api(`/api/projects/${updatesProject.id}/updates`)).updates);
    toast('更新已发布');
    await loadConsole();
  } catch (err) {
    $('[data-error]', f).textContent = err.message;
  }
});
$('#updatesDialog').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-u]');
  if (!b || !confirm('删除这条更新？')) return;
  await api(`/api/updates/${b.dataset.delU}`, { method: 'DELETE' });
  renderUpdates((await api(`/api/projects/${updatesProject.id}/updates`)).updates);
  await loadConsole();
});

// ---------- 推送密钥 ----------
function openKeyDialog(p, newKey = null) {
  const d = document.getElementById('keyDialog');
  if (!d.open) openDialog('keyDialog');
  $('[data-title]', d).textContent = `${p.icon} ${p.name} · 推送密钥`;
  const has = Boolean(p.apiKeyPrefix);
  let html = `<p class="muted">用于向此项目滚动看板推送更新，权限仅限本项目。</p>`;
  if (newKey) {
    const cmd = `curl -X POST ${location.origin}/api/push/updates \\\n  -H "Authorization: Bearer ${newKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"title":"上线了新页面","type":"page","external_id":"v1"}'`;
    html += `<div class="note">请立即复制保存，关闭窗口后无法再查看完整密钥。</div>
      <div class="key-box"><code>${esc(newKey)}</code><button type="button" class="btn btn-ghost btn-sm" data-copy="${esc(newKey)}">复制</button></div>
      <pre class="code">${esc(cmd)}</pre>`;
  } else if (has) {
    html += `<div class="key-box"><code>${esc(p.apiKeyPrefix)}••••••••••••••••</code></div>`;
  } else {
    html += `<div class="note">尚未生成推送密钥。</div>`;
  }
  html += `<div class="dialog-actions">
    ${has || newKey ? '<button type="button" class="btn btn-danger btn-sm" data-key="revoke">作废密钥</button>' : ''}
    <button type="button" class="btn btn-primary btn-sm" data-key="generate">${has || newKey ? '重新生成' : '生成密钥'}</button>
  </div>`;
  $('[data-content]', d).innerHTML = html;
  d.dataset.pid = p.id;
}
$('#keyDialog').addEventListener('click', async (e) => {
  const d = e.currentTarget;
  const p = state.projects.find((x) => x.id === Number(d.dataset.pid));
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    await navigator.clipboard.writeText(copy.dataset.copy).then(() => toast('已复制'), () => toast('复制失败', true));
    return;
  }
  const b = e.target.closest('[data-key]');
  if (!b || !p) return;
  if (b.dataset.key === 'generate') {
    if (p.apiKeyPrefix && !confirm('重新生成后旧密钥立即失效，确定？')) return;
    const { apiKey, prefix } = await api(`/api/projects/${p.id}/api-key`, { method: 'POST', body: {} });
    p.apiKeyPrefix = prefix;
    openKeyDialog(p, apiKey);
    await loadConsole();
  } else {
    if (!confirm('确定作废密钥？')) return;
    await api(`/api/projects/${p.id}/api-key`, { method: 'DELETE' });
    p.apiKeyPrefix = null;
    openKeyDialog(p);
    await loadConsole();
    toast('密钥已作废');
  }
});

// ---------- 管理员账号管理 ----------
$('#adminList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-admin]');
  if (!b || !confirm(`删除管理员 ${b.dataset.name}？`)) return;
  try {
    await api(`/api/admins/${b.dataset.delAdmin}`, { method: 'DELETE' });
    await loadConsole();
    toast('已删除');
  } catch (err) {
    $('#adminErr').textContent = err.message;
  }
});
$('#addAdminForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    await api('/api/admins', { method: 'POST', body: { username: f.username.value.trim(), password: f.password.value } });
    f.reset();
    $('#adminErr').textContent = '';
    await loadConsole();
    toast('管理员已添加');
  } catch (err) {
    $('#adminErr').textContent = err.message;
  }
});
$('#passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    await api('/api/admins/me/password', { method: 'PUT', body: { oldPassword: f.oldPassword.value, newPassword: f.newPassword.value } });
    f.reset();
    $('#adminErr').textContent = '';
    toast('密码已修改');
  } catch (err) {
    $('#adminErr').textContent = err.message;
  }
});

// ---------- 启动 ----------
(async function init() {
  try {
    state.admin = (await api('/api/auth/me')).admin;
    renderView();
    if (state.admin) await loadConsole();
  } catch (err) {
    toast(`初始化失败：${err.message}`, true);
  }
})();
