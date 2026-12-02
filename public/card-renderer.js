'use strict';
/* ============================================================
   共享项目卡片渲染器（首页 / 团队页 / 管理后台实时预览共用）
   ============================================================ */
(function (global) {
  const STATUS_LABEL = { online: '运行中', beta: '公测', dev: '开发中', offline: '已下线' };
  const TYPE_LABEL = { page: '新页面', feature: '新功能', improve: '优化', fix: '修复', notice: '公告' };
  const HEALTH_LABEL = { up: '可访问', down: '不可达', unknown: '未检测' };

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

  const ICON_CHOICES = [
    { value: 'sparkles', label: '星芒' },
    { value: 'code', label: '代码' },
    { value: 'cpu', label: '芯片' },
    { value: 'zap', label: '闪电' },
    { value: 'prism', label: '棱镜' },
    { value: 'book', label: '知识' },
    { value: 'chart', label: '数据' },
    { value: 'flask', label: '实验' },
    { value: 'mic', label: '语音' },
    { value: 'scale', label: '风控' },
    { value: 'layers', label: '架构' },
    { value: 'globe', label: '门户' },
  ];

  const EMOJI_CHOICES = ['🧠', '🎯', '🔥', '💬', '🛡️', '🔍', '🧩', '🛰️'];

  const COLOR_PRESETS = [
    { hex: '#4f46e5', label: '皇家靛蓝' },
    { hex: '#0891b2', label: '晴空青碧' },
    { hex: '#059669', label: '翡翠森林' },
    { hex: '#d97706', label: '琥珀金橙' },
    { hex: '#e11d48', label: '玫瑰绯红' },
    { hex: '#7c3aed', label: '极光紫罗兰' },
    { hex: '#0f172a', label: '深曜石黑' },
  ];

  const DEFAULT_CARD_CONFIG = Object.freeze({
    layout: 'standard',
    span: '1',
    surface: 'glass',
    accentMode: 'brand',
    badgeText: '',
    ctaText: '',
    descLines: 2,
    boardRows: 2,
    showBoard: true,
    showTags: true,
    showHealth: true,
    showMeta: true,
    openInNewTab: true,
  });

  const CARD_PRESETS = [
    {
      id: 'classic',
      label: '默认经典',
      desc: '瓷白微光 · 均衡标准卡片',
      config: { ...DEFAULT_CARD_CONFIG },
    },
    {
      id: 'showcase',
      label: '宽幅横版',
      desc: '2 列双栏 · 右侧 3 行大看板',
      config: {
        ...DEFAULT_CARD_CONFIG,
        layout: 'horizontal',
        span: '2',
        surface: 'tinted',
        accentMode: 'custom',
        descLines: 3,
        boardRows: 3,
      },
    },
    {
      id: 'banner',
      label: '顶栏封面',
      desc: '视觉封面头条 · 产品展示感',
      config: {
        ...DEFAULT_CARD_CONFIG,
        layout: 'banner',
        span: '1',
        surface: 'glass',
        accentMode: 'custom',
      },
    },
    {
      id: 'cyber',
      label: '黑科技深色',
      desc: '暗夜封面 · 霓虹主题边框',
      config: {
        ...DEFAULT_CARD_CONFIG,
        layout: 'banner',
        span: '1',
        surface: 'dark',
        accentMode: 'custom',
      },
    },
    {
      id: 'compact',
      label: '极简工具',
      desc: '紧凑单行 · 高密度工具快捷入口',
      config: {
        ...DEFAULT_CARD_CONFIG,
        layout: 'compact',
        span: '1',
        surface: 'accent-left',
        accentMode: 'custom',
        descLines: 1,
        showBoard: false,
        showHealth: true,
        showTags: true,
      },
    },
  ];

  const LAYOUT_LABELS = { standard: '标准', horizontal: '横版', compact: '紧凑', banner: '封面' };
  const SURFACE_LABELS = { glass: '瓷白', tinted: '轻染', 'accent-top': '顶边', 'accent-left': '左边', dark: '深色' };

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const safeUrl = (u) => (/^(https?:\/\/|\/(?!\/))/i.test(u || '') ? u : '#');

  function timeAgo(iso) {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} 天前`;
    return new Date(iso).toLocaleDateString('zh-CN');
  }

  function fullTime(iso) {
    return new Date(iso).toLocaleString('zh-CN', { hour12: false });
  }

  function renderIcon(raw, size = 18) {
    const key = EMOJI_ICON_MAP[raw] || (SVG_ICONS[raw] ? raw : null);
    if (!key) return `<span>${esc(raw || '✨')}</span>`;
    return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${SVG_ICONS[key]}</svg>`;
  }

  function normalizeCardConfig(raw) {
    const c = raw && typeof raw === 'object' ? raw : {};
    const layout = ['standard', 'horizontal', 'compact', 'banner'].includes(c.layout) ? c.layout : 'standard';
    const span = String(c.span) === '2' ? '2' : '1';
    const surface = ['glass', 'tinted', 'accent-top', 'accent-left', 'dark'].includes(c.surface) ? c.surface : 'glass';
    const accentMode = c.accentMode === 'custom' ? 'custom' : 'brand';
    const descLines = [1, 2, 3, 4].includes(Number(c.descLines)) ? Number(c.descLines) : 2;
    const boardRows = [1, 2, 3].includes(Number(c.boardRows)) ? Number(c.boardRows) : 2;
    return {
      layout,
      span,
      surface,
      accentMode,
      badgeText: typeof c.badgeText === 'string' ? c.badgeText.trim().slice(0, 12) : '',
      ctaText: typeof c.ctaText === 'string' ? c.ctaText.trim().slice(0, 16) : '',
      descLines,
      boardRows,
      showBoard: c.showBoard === undefined ? true : Boolean(c.showBoard),
      showTags: c.showTags === undefined ? true : Boolean(c.showTags),
      showHealth: c.showHealth === undefined ? true : Boolean(c.showHealth),
      showMeta: c.showMeta === undefined ? true : Boolean(c.showMeta),
      openInNewTab: c.openInNewTab === undefined ? true : Boolean(c.openInNewTab),
    };
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return '79, 70, 229';
    let h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const num = parseInt(h, 16);
    return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
  }

  function boardHtml(p, cfg, { isPreview = false } = {}) {
    const ups = Array.isArray(p.updates) ? p.updates : [];
    const rows = cfg.boardRows || 2;
    if (!ups.length) return `<div class="board-empty" style="--rows:${rows}">暂无更新</div>`;
    const row = (u) => {
      const linkAttr = isPreview ? 'href="#preview" tabindex="-1"' : `href="${esc(safeUrl(u.link))}" target="_blank" rel="noopener"`;
      const title = u.link
        ? `<a ${linkAttr} title="${esc(u.title)}">${esc(u.title)}</a>`
        : `<span class="t" title="${esc(u.content || u.title)}">${esc(u.title)}</span>`;
      return `<li class="board-item"><span class="type">${TYPE_LABEL[u.type] || esc(u.type)}</span>${title}<time title="${fullTime(u.createdAt)}">${timeAgo(u.createdAt)}</time></li>`;
    };
    const items = ups.map(row).join('');
    const canStep = ups.length > rows;
    const tail = canStep ? ups.slice(0, rows).map(row).join('') : '';
    return `<div class="board-viewport" style="--rows:${rows}"><ul class="board-track"${canStep ? ` data-step-count="${ups.length}" data-visible-rows="${rows}"` : ''} style="list-style:none; margin:0; padding:0">${items}${tail}</ul></div>`;
  }

  function renderCard(p, i = 0, { featured = false, isAdmin = false, isPreview = false } = {}) {
    const cfg = normalizeCardConfig(p.cardConfig);
    const updates = Array.isArray(p.updates) ? p.updates : [];
    const tags = Array.isArray(p.tags) ? p.tags : [];
    const linksList = Array.isArray(p.links) ? p.links : [];

    const customAccentStyle =
      cfg.accentMode === 'custom' && /^#[0-9a-fA-F]{6}$/.test(p.color || '')
        ? `--card-accent:${p.color};--card-accent-rgb:${hexToRgb(p.color)};`
        : '';

    const admin =
      isAdmin && !isPreview
        ? `<div class="card-admin">
            <button type="button" class="icon-btn" data-action="edit" title="编辑卡片">✎</button>
            <button type="button" class="icon-btn" data-action="manage-updates" title="管理更新">☰</button>
            <button type="button" class="icon-btn" data-action="api-key" title="推送密钥">⚿</button>
            <button type="button" class="icon-btn danger" data-action="delete" title="删除">🗑</button>
          </div>`
        : '';

    const metaText = [p.team, p.owner].filter(Boolean).map(esc).join(' · ') || '&nbsp;';
    const targetAttr = !isPreview && cfg.openInNewTab ? ' target="_blank" rel="noopener"' : '';
    const linkHref = (u) => (isPreview ? '#preview' : safeUrl(u));
    const linksHtml = linksList
      .map((l) => `<a class="btn btn-ghost btn-sm card-link" href="${esc(linkHref(l.url))}"${targetAttr}>${esc(l.label)}</a>`)
      .join('');

    const hs = p.health?.status || 'unknown';
    const hTitle = p.health?.checkedAt ? `最近检测：${fullTime(p.health.checkedAt)}` : '尚未检测';
    const statusBadge = `<span class="badge ${esc(p.status)}">${STATUS_LABEL[p.status] || esc(p.status)}</span>`;
    const customBadgeHtml = cfg.badgeText ? `<span class="custom-badge">${esc(cfg.badgeText)}</span>` : '';
    const pinHtml = p.pinned && !featured ? '<span class="pin">置顶</span>' : '';
    const featuredKicker = featured
      ? `<div class="featured-kicker"><span>FEATURED</span><i>·</i><span>${esc(p.team || '精选项目')}</span>${customBadgeHtml}</div>`
      : '';

    const iconSize = cfg.layout === 'compact' ? 16 : featured ? 22 : 19;
    const headHtml = `
      <div class="card-head">
        <div class="card-icon">${renderIcon(p.icon, iconSize)}</div>
        <div class="card-title">
          <h3><span class="name-text">${esc(p.name || '未命名项目')}</span>${pinHtml}${!featured && cfg.layout !== 'banner' ? customBadgeHtml : ''}</h3>
          ${cfg.showMeta ? `<div class="card-meta">${metaText}</div>` : ''}
        </div>
        ${cfg.layout === 'banner' ? '' : statusBadge}
      </div>`;

    const descHtml = `<p class="card-desc" style="--desc-lines:${cfg.descLines}" title="${esc(p.description)}">${esc(p.description) || '<span class="muted">暂无简介</span>'}</p>`;
    const tagsHtml = cfg.showTags && tags.length ? `<div class="tags">${tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : '';
    const boardSection = cfg.showBoard
      ? `<div class="board">
          <div class="board-head">
            <span class="left">${updates.length ? '<span class="live-dot"></span>' : ''}最近更新 · ${updates.length}</span>
            <button type="button" ${isPreview ? 'tabindex="-1"' : 'data-action="timeline"'}>全部 →</button>
          </div>
          ${boardHtml(p, cfg, { isPreview })}
        </div>`
      : '';

    const ctaLabel = cfg.ctaText || '进入项目 ↗';
    const footHtml = `
      <div class="card-foot">
        <div class="card-actions">
          <a class="btn btn-primary btn-sm" href="${esc(linkHref(p.url))}"${targetAttr}>${esc(ctaLabel)}</a>
          ${linksHtml}
        </div>
        ${cfg.showHealth ? `<span class="health ${esc(hs)}" title="${esc(hTitle)}"><i></i>${HEALTH_LABEL[hs] || hs}</span>` : ''}
      </div>`;

    const bannerHtml =
      cfg.layout === 'banner'
        ? `<div class="card-banner">
            <div class="card-banner-pattern" aria-hidden="true"></div>
            <div class="card-banner-top">
              ${customBadgeHtml || (featured ? '<span class="custom-badge">FEATURED</span>' : `<span class="banner-team">${esc(p.team || 'AI PROJECT')}</span>`)}
              ${statusBadge}
            </div>
          </div>`
        : '';

    const bodyHtml =
      cfg.layout === 'horizontal'
        ? `<div class="card-horiz">
            <div class="card-main">
              ${featuredKicker}
              ${headHtml}
              ${descHtml}
              ${tagsHtml}
              ${footHtml}
            </div>
            ${cfg.showBoard ? `<div class="card-side">${boardSection}</div>` : ''}
          </div>`
        : `${bannerHtml}
           ${cfg.layout === 'banner' ? (featured ? `<div class="featured-kicker"><span>FEATURED</span><i>·</i><span>${esc(p.team || '精选项目')}</span></div>` : '') : featuredKicker}
           ${headHtml}
           ${descHtml}
           ${tagsHtml}
           ${boardSection}
           ${footHtml}`;

    const classes = [
      'card',
      esc(p.status || 'online'),
      `card-layout-${cfg.layout}`,
      `card-surface-${cfg.surface}`,
      `card-span-${cfg.span}`,
      !cfg.showBoard ? 'card-no-board' : '',
      featured ? 'card-featured' : '',
      isPreview ? 'card-preview' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return `
    <article class="${classes}" data-id="${esc(p.id || '')}" style="${customAccentStyle}animation-delay:${Math.min(i * 40, 320)}ms">
      <div class="card-glow" aria-hidden="true"></div>
      ${admin}
      ${bodyHtml}
    </article>`;
  }

  function describeConfigBadges(p) {
    const cfg = normalizeCardConfig(p?.cardConfig);
    const labels = [];
    if (cfg.layout !== 'standard') labels.push(LAYOUT_LABELS[cfg.layout] || cfg.layout);
    if (cfg.span === '2') labels.push('宽幅2列');
    if (cfg.surface !== 'glass') labels.push(SURFACE_LABELS[cfg.surface] || cfg.surface);
    if (!cfg.showBoard) labels.push('无看板');
    if (cfg.badgeText) labels.push(cfg.badgeText);
    return labels;
  }

  global.CardRenderer = {
    STATUS_LABEL,
    TYPE_LABEL,
    HEALTH_LABEL,
    SVG_ICONS,
    EMOJI_ICON_MAP,
    ICON_CHOICES,
    EMOJI_CHOICES,
    COLOR_PRESETS,
    CARD_PRESETS,
    DEFAULT_CARD_CONFIG,
    LAYOUT_LABELS,
    SURFACE_LABELS,
    esc,
    safeUrl,
    timeAgo,
    fullTime,
    renderIcon,
    normalizeCardConfig,
    hexToRgb,
    boardHtml,
    renderCard,
    describeConfigBadges,
  };
})(window);
