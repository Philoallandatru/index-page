'use strict';
/* ============================================================
   共享可视化卡片定制工作室（首页 & 管理后台共用）
   依赖：window.CardRenderer (/card-renderer.js)
   ============================================================ */
(function (global) {
  const MOCK_UPDATES = [
    {
      title: '新增多模型对比与 Prompt 调试台页面',
      type: 'page',
      createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    },
    {
      title: '接入自动化流式响应，首字延迟降低 42%',
      type: 'improve',
      createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    },
    {
      title: '支持团队共享模板库与一键导出报告',
      type: 'feature',
      createdAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    },
  ];

  let dialogEl = null;
  let editorState = null;

  function ensureDialog() {
    if (dialogEl) return dialogEl;
    const CR = global.CardRenderer;
    const esc = CR.esc;

    const presetsHtml = CR.CARD_PRESETS.map(
      (p) => `
      <button type="button" class="preset-btn" data-preset="${esc(p.id)}">
        <strong>${esc(p.label)}</strong>
        <span>${esc(p.desc)}</span>
      </button>`
    ).join('');

    const svgChoicesHtml = CR.ICON_CHOICES.map(
      (c) => `
      <button type="button" class="icon-choice" data-icon-pick="${esc(c.value)}" title="${esc(c.label)}">
        ${CR.renderIcon(c.value, 17)}
      </button>`
    ).join('');

    const emojiChoicesHtml = CR.EMOJI_CHOICES.map(
      (em) => `<button type="button" class="icon-choice" data-icon-pick="${esc(em)}" title="Emoji ${esc(em)}">${esc(em)}</button>`
    ).join('');

    const colorDotsHtml = CR.COLOR_PRESETS.map(
      (c) => `<button type="button" class="color-dot" data-color-pick="${esc(c.hex)}" style="background:${esc(c.hex)}" title="${esc(c.label)} (${esc(c.hex)})"></button>`
    ).join('');

    const layoutCardsHtml = [
      { value: 'standard', title: '标准经典', sub: '头部 · 简介 · 看板纵向流', wire: '<div class="mini-wire"><i></i><i style="width:70%"></i><i></i></div>' },
      { value: 'horizontal', title: '横版双栏', sub: '左信息右看板（配宽卡佳）', wire: '<div class="mini-wire mini-wire-horiz"><div><i></i><i style="width:70%"></i></div><div><i></i><i></i></div></div>' },
      { value: 'compact', title: '紧凑精简', sub: '低高度高密度工具入口', wire: '<div class="mini-wire mini-wire-compact"><i></i><i style="width:60%"></i></div>' },
      { value: 'banner', title: '顶栏封面', sub: '顶部质感 Banner 强化展示', wire: '<div class="mini-wire mini-wire-banner"><i></i><i style="width:65%"></i></div>' },
    ]
      .map(
        (item) => `
      <button type="button" class="choice-card" data-cfg-choice="layout" data-val="${item.value}">
        ${item.wire}
        <b>${item.title}</b>
        <small>${item.sub}</small>
      </button>`
      )
      .join('');

    const surfaceCardsHtml = [
      { value: 'glass', title: '瓷白微光', cls: '' },
      { value: 'tinted', title: '主题轻染', cls: 's-tinted' },
      { value: 'accent-top', title: '顶边色带', cls: 's-top' },
      { value: 'accent-left', title: '左侧色标', cls: 's-left' },
      { value: 'dark', title: '深色黑科技', cls: 's-dark' },
    ]
      .map(
        (s) => `
      <button type="button" class="choice-card" data-cfg-choice="surface" data-val="${s.value}">
        <div class="mini-surf ${s.cls}"></div>
        <b>${s.title}</b>
      </button>`
      )
      .join('');

    dialogEl = document.createElement('dialog');
    dialogEl.id = 'cardEditorDialog';
    dialogEl.className = 'editor-dialog';
    dialogEl.innerHTML = `
      <form id="cardEditorForm" class="editor-shell" novalidate>
        <div class="editor-head">
          <div class="editor-head-title">
            <h2 data-editor-title>编辑项目卡片</h2>
            <div class="editor-tabs" role="tablist">
              <button type="button" class="editor-tab active" data-ed-tab="basic">1. 基础信息</button>
              <button type="button" class="editor-tab" data-ed-tab="visual">2. 排版与视觉</button>
              <button type="button" class="editor-tab" data-ed-tab="content">3. 内容与链接</button>
            </div>
          </div>
          <button type="button" class="icon-btn" data-close aria-label="关闭">✕</button>
        </div>

        <div class="editor-body">
          <div class="editor-form-pane">
            <!-- Tab 1: 基础信息 -->
            <section class="editor-section" data-ed-panel="basic">
              <div class="editor-grid">
                <label class="editor-field editor-span-2"><span>项目名称 *</span><input name="name" required maxlength="40" placeholder="例如：AI 代码审查助手" /></label>
                <label class="editor-field editor-span-2"><span>访问地址 *</span><input name="url" required placeholder="http://10.0.0.1:8080 或 /projects/..." /></label>
                <label class="editor-field editor-span-2"><span>所属团队 / 分类</span><select name="teamId"><option value="">未分类（独立显示）</option></select></label>
                <label class="editor-field editor-span-2"><span>自定义团队名（未选团队时）</span><input name="team" maxlength="40" placeholder="例如：平台研发组" /></label>
                <label class="editor-field editor-span-2"><span>项目状态</span>
                  <select name="status">
                    <option value="online">运行中</option><option value="beta">公测</option>
                    <option value="dev">开发中</option><option value="offline">已下线</option>
                  </select>
                </label>
                <label class="editor-field editor-span-2"><span>排序值（越大越靠前）</span><input name="sortOrder" type="number" step="1" value="0" /></label>
                <label class="editor-field editor-span-2"><span>负责人</span><input name="owner" maxlength="40" /></label>
                <label class="editor-field editor-span-2"><span>联系方式</span><input name="contact" maxlength="80" placeholder="邮箱 / IM 群" /></label>
                <label class="editor-field editor-span-4"><span>标签（逗号或空格分隔）</span><input name="tags" placeholder="研发, 代码审查, LLM" /></label>
                <label class="editor-field editor-span-4"><span>项目简介</span><textarea name="description" rows="3" maxlength="300" placeholder="简述该项目的核心能力、适用场景与服务对象"></textarea></label>
              </div>
              <div class="toggle-pills">
                <label class="toggle-pill"><input name="pinned" type="checkbox" /><span>在主页「精选推荐」置顶展示</span></label>
              </div>
            </section>

            <!-- Tab 2: 排版与视觉 -->
            <section class="editor-section" data-ed-panel="visual" hidden>
              <div>
                <span class="editor-label">一键排版预设模板</span>
                <div class="preset-strip">${presetsHtml}</div>
              </div>

              <div>
                <span class="editor-label">卡片图标（点选高定线性图标 / Emoji，或直接输入）</span>
                <div class="icon-picker">
                  <div class="icon-grid">${svgChoicesHtml}${emojiChoicesHtml}</div>
                  <label class="editor-field"><span>自定义图标 Key 或 Emoji（最多 8 字符）</span><input name="icon" maxlength="8" placeholder="sparkles 或 🚀" /></label>
                </div>
              </div>

              <div>
                <span class="editor-label">主题配色方案</span>
                <div class="seg-row" style="margin-bottom:8px">
                  <button type="button" class="seg-btn" data-cfg-choice="accentMode" data-val="brand">跟随全站皇家靛蓝</button>
                  <button type="button" class="seg-btn" data-cfg-choice="accentMode" data-val="custom">独立自定义主题色</button>
                </div>
                <div class="color-bar">
                  ${colorDotsHtml}
                  <input class="color-native" name="color" type="color" value="#4f46e5" title="自定义取色" />
                </div>
              </div>

              <div>
                <span class="editor-label">卡片内部排版</span>
                <div class="choice-grid">${layoutCardsHtml}</div>
              </div>

              <div>
                <span class="editor-label">卡片视觉风格</span>
                <div class="choice-grid choice-grid-5">${surfaceCardsHtml}</div>
              </div>

              <div class="editor-grid">
                <div class="editor-span-2">
                  <span class="editor-label">网格占用宽度</span>
                  <div class="seg-row">
                    <button type="button" class="seg-btn" data-cfg-choice="span" data-val="1">1 列标准</button>
                    <button type="button" class="seg-btn" data-cfg-choice="span" data-val="2">2 列宽幅</button>
                  </div>
                </div>
                <label class="editor-field editor-span-2"><span>自定义角标文字（可选）</span><input name="badgeText" maxlength="12" placeholder="如：推荐 / NEW / 核心" /></label>
              </div>
            </section>

            <!-- Tab 3: 内容与链接 -->
            <section class="editor-section" data-ed-panel="content" hidden>
              <div class="editor-grid">
                <div class="editor-span-2">
                  <span class="editor-label">简介显示行数</span>
                  <div class="seg-row">
                    <button type="button" class="seg-btn" data-cfg-choice="descLines" data-val="1">1 行</button>
                    <button type="button" class="seg-btn" data-cfg-choice="descLines" data-val="2">2 行</button>
                    <button type="button" class="seg-btn" data-cfg-choice="descLines" data-val="3">3 行</button>
                    <button type="button" class="seg-btn" data-cfg-choice="descLines" data-val="4">4 行</button>
                  </div>
                </div>
                <div class="editor-span-2">
                  <span class="editor-label">滚动看板可见行数</span>
                  <div class="seg-row">
                    <button type="button" class="seg-btn" data-cfg-choice="boardRows" data-val="1">1 行</button>
                    <button type="button" class="seg-btn" data-cfg-choice="boardRows" data-val="2">2 行</button>
                    <button type="button" class="seg-btn" data-cfg-choice="boardRows" data-val="3">3 行</button>
                  </div>
                </div>
              </div>

              <div>
                <span class="editor-label">卡片信息模块显隐</span>
                <div class="toggle-pills">
                  <label class="toggle-pill"><input type="checkbox" data-cfg-bool="showBoard" /><span>显示滚动更新看板</span></label>
                  <label class="toggle-pill"><input type="checkbox" data-cfg-bool="showTags" /><span>显示标签</span></label>
                  <label class="toggle-pill"><input type="checkbox" data-cfg-bool="showMeta" /><span>显示团队与负责人</span></label>
                  <label class="toggle-pill"><input type="checkbox" data-cfg-bool="showHealth" /><span>显示可用性状态</span></label>
                </div>
              </div>

              <div class="editor-grid">
                <label class="editor-field editor-span-2"><span>主按钮文案（留空默认「进入项目 ↗」）</span><input name="ctaText" maxlength="16" placeholder="进入项目 ↗" /></label>
                <div class="editor-span-2" style="display:flex;align-items:flex-end">
                  <label class="toggle-pill"><input type="checkbox" data-cfg-bool="openInNewTab" /><span>在新标签页打开链接</span></label>
                </div>
              </div>

              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                  <span class="editor-label" style="margin:0">附加快捷链接（最多 6 个）</span>
                  <button type="button" class="btn btn-ghost btn-sm" id="addEditorLinkBtn">＋ 添加链接</button>
                </div>
                <div class="links-editor" id="editorLinksBox"></div>
              </div>
            </section>
          </div>

          <!-- 右侧实时所见即所得预览 -->
          <aside class="editor-preview-pane">
            <div class="preview-head">
              <div class="preview-head-title">
                <span>实时效果预览</span>
                <span class="preview-pill" id="previewMetaPill">标准 · 1列 · 瓷白</span>
              </div>
              <label class="toggle-pill" style="padding:3px 9px;font-size:11.5px">
                <input type="checkbox" id="previewMockToggle" checked />
                <span>空动态时模拟展示</span>
              </label>
            </div>
            <div class="preview-stage" id="editorPreviewStage"></div>
            <p class="preview-hint" id="editorPreviewHint">所见即所得：修改排版、配色、行高与开关将即时反映在此卡片上。</p>
          </aside>
        </div>

        <div class="editor-foot">
          <p class="editor-error" data-error></p>
          <div class="editor-foot-actions">
            <button type="button" class="btn btn-ghost" data-close>取消</button>
            <button type="submit" class="btn btn-primary" id="editorSaveBtn">保存卡片</button>
          </div>
        </div>
      </form>`;

    document.body.appendChild(dialogEl);
    bindDialogEvents(dialogEl);
    return dialogEl;
  }

  function bindDialogEvents(dlg) {
    const f = dlg.querySelector('#cardEditorForm');
    const CR = global.CardRenderer;

    dlg.addEventListener('click', (e) => {
      if (e.target === dlg || e.target.closest('[data-close]')) {
        dlg.close();
        return;
      }

      const tabBtn = e.target.closest('[data-ed-tab]');
      if (tabBtn) {
        switchTab(tabBtn.dataset.edTab);
        return;
      }

      const presetBtn = e.target.closest('[data-preset]');
      if (presetBtn && editorState) {
        const preset = CR.CARD_PRESETS.find((x) => x.id === presetBtn.dataset.preset);
        if (preset) {
          editorState.cardConfig = CR.normalizeCardConfig({ ...editorState.cardConfig, ...preset.config });
          syncControlsFromState();
          renderPreview();
        }
        return;
      }

      const iconBtn = e.target.closest('[data-icon-pick]');
      if (iconBtn) {
        f.icon.value = iconBtn.dataset.iconPick;
        highlightSelections();
        renderPreview();
        return;
      }

      const colorDot = e.target.closest('[data-color-pick]');
      if (colorDot && editorState) {
        f.color.value = colorDot.dataset.colorPick;
        editorState.cardConfig.accentMode = 'custom';
        syncControlsFromState();
        renderPreview();
        return;
      }

      const cfgChoice = e.target.closest('[data-cfg-choice]');
      if (cfgChoice && editorState) {
        const key = cfgChoice.dataset.cfgChoice;
        let val = cfgChoice.dataset.val;
        if (key === 'descLines' || key === 'boardRows') val = Number(val);
        editorState.cardConfig[key] = val;
        syncControlsFromState();
        renderPreview();
        return;
      }

      const rmLinkBtn = e.target.closest('[data-rm-link]');
      if (rmLinkBtn && editorState) {
        const idx = Number(rmLinkBtn.dataset.rmLink);
        editorState.links.splice(idx, 1);
        renderLinksEditor();
        renderPreview();
      }
    });

    dlg.querySelector('#addEditorLinkBtn').addEventListener('click', () => {
      if (!editorState) return;
      if (editorState.links.length >= 6) {
        dlg.querySelector('[data-error]').textContent = '附加链接最多 6 个';
        return;
      }
      editorState.links.push({ label: '', url: '' });
      renderLinksEditor();
    });

    dlg.querySelector('#editorLinksBox').addEventListener('input', (e) => {
      const row = e.target.closest('[data-link-idx]');
      if (!row || !editorState) return;
      const idx = Number(row.dataset.linkIdx);
      const field = e.target.dataset.linkField;
      if (editorState.links[idx] && field) {
        editorState.links[idx][field] = e.target.value;
        renderPreview();
      }
    });

    f.addEventListener('input', (e) => {
      if (!editorState) return;
      if (e.target === f.color) {
        editorState.cardConfig.accentMode = 'custom';
        syncControlsFromState();
      } else if (e.target === f.badgeText) {
        editorState.cardConfig.badgeText = e.target.value;
      } else if (e.target === f.ctaText) {
        editorState.cardConfig.ctaText = e.target.value;
      } else if (e.target.id === 'previewMockToggle') {
        renderPreview();
        return;
      }
      highlightSelections();
      renderPreview();
    });

    f.addEventListener('change', (e) => {
      if (!editorState) return;
      const boolKey = e.target.dataset?.cfgBool;
      if (boolKey) {
        editorState.cardConfig[boolKey] = e.target.checked;
        syncControlsFromState();
      }
      renderPreview();
    });

    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!editorState || !editorState.onSave) return;
      const errEl = dlg.querySelector('[data-error]');
      const saveBtn = dlg.querySelector('#editorSaveBtn');
      errEl.textContent = '';

      const payload = buildPayload();
      if (!payload.name.trim()) {
        switchTab('basic');
        errEl.textContent = '项目名称不能为空';
        f.name.focus();
        return;
      }
      if (!payload.url.trim()) {
        switchTab('basic');
        errEl.textContent = '访问地址不能为空';
        f.url.focus();
        return;
      }
      saveBtn.disabled = true;
      saveBtn.textContent = '保存中…';
      try {
        await editorState.onSave(payload);
        dlg.close();
      } catch (err) {
        errEl.textContent = err?.message || '保存失败';
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = '保存卡片';
      }
    });
  }

  function switchTab(tabName) {
    if (!dialogEl) return;
    dialogEl.querySelectorAll('[data-ed-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.edTab === tabName);
    });
    dialogEl.querySelectorAll('[data-ed-panel]').forEach((p) => {
      p.hidden = p.dataset.edPanel !== tabName;
    });
  }

  function highlightSelections() {
    if (!dialogEl || !editorState) return;
    const f = dialogEl.querySelector('#cardEditorForm');
    const curIcon = f.icon.value.trim();
    const curColor = (f.color.value || '').toLowerCase();
    const cfg = editorState.cardConfig;

    dialogEl.querySelectorAll('[data-icon-pick]').forEach((b) => {
      b.classList.toggle('active', b.dataset.iconPick === curIcon);
    });
    dialogEl.querySelectorAll('[data-color-pick]').forEach((b) => {
      b.classList.toggle('active', cfg.accentMode === 'custom' && b.dataset.colorPick.toLowerCase() === curColor);
    });
  }

  function syncControlsFromState() {
    if (!dialogEl || !editorState) return;
    const f = dialogEl.querySelector('#cardEditorForm');
    const cfg = editorState.cardConfig;

    dialogEl.querySelectorAll('[data-cfg-choice]').forEach((btn) => {
      const k = btn.dataset.cfgChoice;
      const match = String(cfg[k]) === String(btn.dataset.val);
      btn.classList.toggle('active', match);
    });

    dialogEl.querySelectorAll('[data-cfg-bool]').forEach((chk) => {
      chk.checked = Boolean(cfg[chk.dataset.cfgBool]);
    });

    f.badgeText.value = cfg.badgeText || '';
    f.ctaText.value = cfg.ctaText || '';
    highlightSelections();
  }

  function renderLinksEditor() {
    const box = dialogEl.querySelector('#editorLinksBox');
    const esc = global.CardRenderer.esc;
    if (!editorState.links.length) {
      box.innerHTML = '<div style="font-size:12px;color:#64748b;padding:8px 0">暂无附加链接，点击右上角「＋ 添加链接」可快速增加文档、仓库等次级入口。</div>';
      return;
    }
    box.innerHTML = editorState.links
      .map(
        (l, idx) => `
      <div class="link-row" data-link-idx="${idx}">
        <input data-link-field="label" maxlength="20" placeholder="名称，如：文档" value="${esc(l.label)}" />
        <input data-link-field="url" placeholder="https://... 或 /path" value="${esc(l.url)}" />
        <button type="button" class="icon-btn" data-rm-link="${idx}" title="移除">✕</button>
      </div>`
      )
      .join('');
  }

  function buildDraftProject() {
    const f = dialogEl.querySelector('#cardEditorForm');
    const CR = global.CardRenderer;
    const selOpt = f.teamId.value ? editorState.teams.find((t) => String(t.id) === String(f.teamId.value)) : null;
    const teamDisplay = selOpt ? selOpt.name : f.team.value.trim();
    const rawTags = f.tags.value
      .split(/[,，\s]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    const cleanLinks = editorState.links
      .map((l) => ({ label: (l.label || '').trim(), url: (l.url || '').trim() }))
      .filter((l) => l.label && l.url);

    const mockOn = dialogEl.querySelector('#previewMockToggle').checked;
    const origUpdates = editorState.origUpdates || [];
    const previewUpdates = origUpdates.length ? origUpdates : mockOn ? MOCK_UPDATES : [];

    return {
      id: editorState.id || 'preview',
      name: f.name.value.trim() || '示例 AI 项目名称',
      icon: f.icon.value.trim() || 'sparkles',
      color: f.color.value || '#4f46e5',
      url: f.url.value.trim() || 'https://example.com',
      description: f.description.value.trim() || '这里将展示项目的简介文案，可在「内容与链接」中调整最多显示 1~4 行。',
      team: teamDisplay || '效能创新团队',
      owner: f.owner.value.trim() || '负责人',
      status: f.status.value || 'online',
      pinned: f.pinned.checked,
      tags: rawTags.length ? rawTags : ['AI提效', '工作流'],
      links: cleanLinks,
      health: editorState.health || { status: 'up', checkedAt: new Date().toISOString() },
      updates: previewUpdates,
      cardConfig: CR.normalizeCardConfig(editorState.cardConfig),
    };
  }

  function buildPayload() {
    const f = dialogEl.querySelector('#cardEditorForm');
    const CR = global.CardRenderer;
    return {
      teamId: f.teamId.value ? Number(f.teamId.value) : null,
      name: f.name.value,
      icon: f.icon.value || 'sparkles',
      url: f.url.value,
      description: f.description.value,
      team: f.team.value,
      owner: f.owner.value,
      status: f.status.value,
      contact: f.contact.value,
      color: f.color.value,
      sortOrder: Number(f.sortOrder.value || 0),
      pinned: f.pinned.checked,
      tags: f.tags.value,
      links: editorState.links
        .map((l) => ({ label: (l.label || '').trim(), url: (l.url || '').trim() }))
        .filter((l) => l.label && l.url),
      cardConfig: CR.normalizeCardConfig(editorState.cardConfig),
    };
  }

  function renderPreview() {
    if (!dialogEl || !editorState) return;
    const CR = global.CardRenderer;
    const draft = buildDraftProject();
    const cfg = draft.cardConfig;

    dialogEl.querySelector('#previewMetaPill').textContent =
      `${CR.LAYOUT_LABELS[cfg.layout] || cfg.layout} · ${cfg.span === '2' ? '2列宽幅' : '1列标准'} · ${CR.SURFACE_LABELS[cfg.surface] || cfg.surface}`;
    dialogEl.querySelector('#editorPreviewHint').textContent =
      cfg.span === '2'
        ? '提示：已启用「2 列宽幅」，在主页桌面端（>= 860px）将横跨两列展示。'
        : '所见即所得：修改排版、配色、行高与开关将即时反映在此卡片上。';

    dialogEl.querySelector('#editorPreviewStage').innerHTML = CR.renderCard(draft, 0, {
      featured: draft.pinned,
      isPreview: true,
    });
  }

  function open({ project = null, teams = [], defaultTeam = null, title = '', onSave }) {
    const dlg = ensureDialog();
    const CR = global.CardRenderer;
    const f = dlg.querySelector('#cardEditorForm');
    const esc = CR.esc;

    editorState = {
      id: project?.id || null,
      teams: Array.isArray(teams) ? teams : [],
      origUpdates: Array.isArray(project?.updates) ? project.updates : [],
      health: project?.health || { status: 'unknown', checkedAt: null },
      links: Array.isArray(project?.links) ? project.links.map((l) => ({ label: l.label || '', url: l.url || '' })) : [],
      cardConfig: CR.normalizeCardConfig(project?.cardConfig),
      onSave,
    };

    dlg.querySelector('[data-editor-title]').textContent = title || (project ? `定制卡片「${project.name}」` : '新建并定制项目卡片');
    dlg.querySelector('[data-error]').textContent = '';

    f.reset();
    f.teamId.innerHTML =
      '<option value="">未分类（独立显示）</option>' +
      editorState.teams.map((t) => `<option value="${t.id}">${esc(t.icon)} ${esc(t.name)}</option>`).join('');

    if (project) {
      f.name.value = project.name || '';
      f.url.value = project.url || '';
      f.teamId.value = project.teamId ? String(project.teamId) : '';
      f.team.value = project.team || '';
      f.status.value = project.status || 'online';
      f.sortOrder.value = project.sortOrder ?? 0;
      f.owner.value = project.owner || '';
      f.contact.value = project.contact || '';
      f.tags.value = Array.isArray(project.tags) ? project.tags.join(', ') : '';
      f.description.value = project.description || '';
      f.icon.value = project.icon || 'sparkles';
      f.color.value = /^#[0-9a-fA-F]{6}$/.test(project.color || '') ? project.color : '#4f46e5';
      f.pinned.checked = Boolean(project.pinned);
    } else {
      f.icon.value = 'sparkles';
      f.color.value = '#4f46e5';
      f.status.value = 'online';
      f.sortOrder.value = 0;
      if (defaultTeam) {
        f.teamId.value = String(defaultTeam.id);
        f.team.value = defaultTeam.name || '';
      }
    }

    dlg.querySelector('#previewMockToggle').checked = true;
    switchTab('basic');
    syncControlsFromState();
    renderLinksEditor();
    renderPreview();
    dlg.showModal();
    f.name.focus();
  }

  global.CardEditor = { open };
})(window);
