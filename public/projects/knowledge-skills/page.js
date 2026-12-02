'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), 2400);
}

// ── 1. Hero Knowledge Graph Constellation ───────────────────────
(function initKgHero() {
  const canvas = $('#kgCanvas');
  if (!canvas || reducedMotion) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w = 0, h = 0, pts = [], visible = true;
  const labels = ['Clone & Convert', 'LLM-Wiki-Compiler', 'SKILL.md', 'INDEX.md', '[[ADR-004]]', 'Hybrid RAG', 'skill-sync', 'Repo-Wiki'];
  const mouse = { x: -1e4, y: -1e4 };

  const resize = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(36, Math.max(18, Math.floor((w * h) / 18000)));
    pts = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      r: i < labels.length ? 3.2 : 1.8,
      label: i < labels.length ? labels[i] : '',
      color: i % 2 === 0 ? '79,70,229' : '8,145,178',
    }));
  };
  resize();
  addEventListener('resize', resize);
  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  });
  canvas.parentElement.addEventListener('pointerleave', () => (mouse.x = mouse.y = -1e4));
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(canvas);

  (function loop() {
    requestAnimationFrame(loop);
    if (!visible) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 10 || p.x > w - 10) p.vx *= -1;
      if (p.y < 10 || p.y > h - 10) p.vy *= -1;
    }
    ctx.font = '500 10.5px "JetBrains Mono", "Microsoft YaHei", monospace';
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 150) {
          ctx.strokeStyle = `rgba(${a.color},${(1 - d / 150) * 0.14})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (dm < 170) {
        ctx.strokeStyle = `rgba(79,70,229,${(1 - dm / 170) * 0.35})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${a.color}, 0.55)`;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      if (a.label) {
        ctx.fillStyle = dm < 140 ? 'rgba(79,70,229,0.9)' : 'rgba(100,116,139,0.55)';
        ctx.fillText(a.label, a.x + 7, a.y + 3);
      }
    }
  })();
})();

// ── 2. Clone And Convert + LLM-Wiki-Compiler Live Studio ────────
const SOURCES = {
  repo: {
    logs: [
      '[01/05] clone-and-convert: shallow clone git@internal:ai/index-page.git',
      '[02/05] parser: AST 扫描 25 个文件，过滤 node_modules & 二进制资产',
      '[03/05] llm-wiki-compiler: 提取 6 个核心模块与 14 个 API 契约',
      '[04/05] linker: 生成双向引用 [[server-api]] <-> [[sqlite-schema]]',
      '[05/05] index: 已更新 wiki/INDEX.md 与向量索引 (耗时 1.4s)',
    ],
    markdown: `---
title: AI 提效项目导航架构导读
source: https://github.com/Philoallandatru/index-page.git
compiled_by: clone-and-convert + llm-wiki-compiler
---

# AI 提效项目导航系统

核心由单进程 Node + \`node:sqlite\` 驱动，同时承载公开导航与 \`POST /api/push/updates\` 推送网关。

## 关键模块关联
- 认证会话层：参见 [[auth-scrypt-session]]（HttpOnly Cookie + 限流）
- 数据持久化：参见 [[sqlite-schema]]（\`teams\` 与 \`projects\` 层级外键）
- 特效样板库：参见 [[showcase-effects-catalog]]`,
    index: `# WIKI INDEX (Auto-Compiled)

## 架构与模块
- [[index-page-overview]] — AI 提效导航总览与部署说明
- [[auth-scrypt-session]] — 管理员认证与会话机制
- [[sqlite-schema]] — 团队层级与项目表结构
- [[push-updates-api]] — 滚动看板 Webhook 接入规范
- [[showcase-effects-catalog]] — 23 项黑科技特效索引`,
    graphNodes: [
      { label: 'index-page', x: 0.5, y: 0.5, main: true },
      { label: 'auth.js', x: 0.22, y: 0.28 },
      { label: 'db.js (SQLite)', x: 0.78, y: 0.28 },
      { label: 'push-api', x: 0.24, y: 0.74 },
      { label: 'teams-tree', x: 0.78, y: 0.74 },
    ],
  },
  docs: {
    logs: [
      '[01/05] clone-and-convert: 拉取飞书文档 & PDF《研发安全规范 v3.pdf》',
      '[02/05] converter: OCR + 跨页表格合并，图片本地化至 assets/',
      '[03/05] llm-wiki-compiler: 拆分 18 条强约束规则并生成 frontmatter',
      '[04/05] linker: 自动挂接关联词条 [[api-auth-standard]]',
      '[05/05] index: 编译输出 6 篇规范 Wiki，同步提交至知识库仓',
    ],
    markdown: `---
title: 内网服务安全接入规范（编译版）
source: 研发安全规范 v3.pdf (42 页)
compiled_by: clone-and-convert
---

# 内网 AI 服务接入标准

1. 所有管理写接口必须校验管理员 HttpOnly 会话，并验证 \`application/json\`。
2. 第三方看板推送统一使用独立项目 Key，参见 [[push-key-rotation]]。
3. 禁止内联拼接任意外部跳转 URL，必须校验协议白名单 [[url-sanitize]]。`,
    index: `# SECURITY WIKI INDEX

## 合规与安全红线
- [[internal-ai-access]] — 内网 AI 服务接入标准
- [[push-key-rotation]] — 团队推送密钥生成与作废流程
- [[url-sanitize]] — 前端安全链接白名单策略
- [[offline-asset-policy]] — 离线内网静态资源打包规范`,
    graphNodes: [
      { label: '安全接入规范', x: 0.5, y: 0.5, main: true },
      { label: 'HttpOnly 会话', x: 0.22, y: 0.3 },
      { label: 'Push Key', x: 0.78, y: 0.3 },
      { label: 'URL 白名单', x: 0.24, y: 0.74 },
      { label: '离线打包规范', x: 0.78, y: 0.74 },
    ],
  },
  chat: {
    logs: [
      '[01/05] vk-wiki: 抽取近期 12 轮技术决策对话与排查记录',
      '[02/05] cleaner: 去除寒暄与冗余上下文，提取可复用结论',
      '[03/05] llm-wiki-compiler: 归类为 ADR-009 与故障复盘词条',
      '[04/05] linker: 与现有 [[windows-font-fallback]] 建立双向链接',
      '[05/05] index: 已写入 wiki/decisions/ADR-009.md',
    ],
    markdown: `---
id: ADR-009
title: Windows 下中文等宽字体回退规范
status: Accepted
compiled_by: llm-wiki-compiler
---

# 决策背景
Windows 浏览器在仅声明 \`"JetBrains Mono", monospace\` 时，中文字符会退化为锯齿宋体（SimSun）。

## 统一规范
所有 \`--mono\` 与 \`--display\` 变量必须在通用族之前显式声明 \`"PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei"\`。
关联词条：[[prism-design-tokens]] · [[ui-typography]]`,
    index: `# DECISIONS & RETROSPECTIVES

## 架构决策记录 (ADR)
- [[ADR-007]] — 使用 Node 内置 node:sqlite 替代原生编译依赖
- [[ADR-008]] — 团队层级采用 ON DELETE SET NULL 安全策略
- [[ADR-009]] — Windows 下中文等宽字体回退规范`,
    graphNodes: [
      { label: 'ADR-009 字体规范', x: 0.5, y: 0.5, main: true },
      { label: 'PRISM Tokens', x: 0.22, y: 0.3 },
      { label: 'node:sqlite', x: 0.78, y: 0.3 },
      { label: '团队层级 ADR', x: 0.24, y: 0.74 },
      { label: 'UI 排版规范', x: 0.78, y: 0.74 },
    ],
  },
};

let currentSrc = 'repo';
let currentOutTab = 'markdown';
let compileTimer = null;

function drawMiniGraph() {
  const canvas = $('#miniGraphCanvas');
  if (!canvas || $('#outGraph').hidden) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const nodes = SOURCES[currentSrc].graphNodes;
  const center = nodes[0];
  ctx.lineWidth = 1.5;
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.28)';
    ctx.beginPath(); ctx.moveTo(center.x * w, center.y * h); ctx.lineTo(n.x * w, n.y * h); ctx.stroke();
  }
  ctx.font = '600 11.5px "JetBrains Mono", "Microsoft YaHei", monospace';
  ctx.textAlign = 'center';
  for (const n of nodes) {
    const x = n.x * w, y = n.y * h;
    ctx.fillStyle = n.main ? '#4f46e5' : '#ffffff';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, n.main ? 14 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillText(n.label, x, y + (n.main ? 28 : 22));
  }
}

function renderSourceOutputs() {
  const s = SOURCES[currentSrc];
  $('#outMarkdown').textContent = s.markdown;
  $('#outIndex').textContent = s.index;
  if (currentOutTab === 'graph') requestAnimationFrame(drawMiniGraph);
}

function runCompile() {
  clearInterval(compileTimer);
  const s = SOURCES[currentSrc];
  const steps = $$('#compilerStages .c-step');
  const logEl = $('#compileLog');
  steps.forEach((el) => el.classList.remove('active', 'done'));
  logEl.textContent = '';
  $('#compileStatus').textContent = 'COMPILING...';

  let idx = 0;
  const advance = () => {
    if (idx > 0 && steps[idx - 1]) {
      steps[idx - 1].classList.remove('active');
      steps[idx - 1].classList.add('done');
    }
    if (idx >= s.logs.length) {
      $('#compileStatus').textContent = 'COMPILED · OK';
      renderSourceOutputs();
      return clearInterval(compileTimer);
    }
    if (steps[idx]) steps[idx].classList.add('active');
    logEl.textContent += (idx ? '\n' : '') + s.logs[idx];
    idx++;
  };
  advance();
  compileTimer = setInterval(advance, reducedMotion ? 30 : 320);
}

$('#sourceTabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-src]');
  if (!b) return;
  currentSrc = b.dataset.src;
  $$('#sourceTabs button').forEach((x) => x.classList.toggle('active', x === b));
  runCompile();
});
$('#runCompileBtn').addEventListener('click', runCompile);
$('#outTabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-out]');
  if (!b) return;
  currentOutTab = b.dataset.out;
  $$('#outTabs button').forEach((x) => x.classList.toggle('active', x === b));
  $('#outMarkdown').hidden = currentOutTab !== 'markdown';
  $('#outGraph').hidden = currentOutTab !== 'graph';
  $('#outIndex').hidden = currentOutTab !== 'index';
  if (currentOutTab === 'graph') requestAnimationFrame(drawMiniGraph);
});
$('#copyOutBtn').addEventListener('click', () => {
  const text = currentOutTab === 'index' ? $('#outIndex').textContent : $('#outMarkdown').textContent;
  navigator.clipboard.writeText(text).then(() => toast('已复制编译产物'));
});
addEventListener('resize', drawMiniGraph);
runCompile();

// ── 3. Full Skill Matrix & Modal ────────────────────────────────
const SKILLS = [
  {
    id: 'clone-and-convert',
    zh: '代码仓与网页克隆转换',
    cat: 'ingest',
    catLabel: '采集转换',
    trigger: 'Git URL / 文档链接',
    flow: 'Git / Web / PDF → Clean Markdown',
    desc: '自动克隆外部仓库或抓取文档站点，清洗导航噪音与重复样板，把图片资源本地化并转为标准 Markdown。',
    icon: '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/><line x1="14" y1="5" x2="10" y2="19"/>',
    spec: `---\nname: clone-and-convert\ndescription: Clone repositories or doc sites and normalize assets into clean local Markdown.\n---\n\n## Workflow\n1. Shallow clone target repository or fetch URL tree.\n2. Strip boilerplate headers/footers & localize images to ./assets/.\n3. Emit normalized Markdown with source URL frontmatter.\n4. Hand off to llm-wiki-compiler for entity linking.`,
  },
  {
    id: 'llm-wiki-compiler',
    zh: 'LLM Wiki 知识编译器',
    cat: 'compile',
    catLabel: '知识编译',
    trigger: '原始 Markdown / 目录',
    flow: '散落文档 → 双向链接 Wiki + INDEX.md',
    desc: '把多份零散资料编译成概念一致的领域百科：自动提炼实体词条、生成 [[wikilink]] 双向跳转并维护 INDEX.md。',
    icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M8 7h8M8 11h5"/>',
    spec: `---\nname: llm-wiki-compiler\ndescription: Compile raw Markdown corpus into a cross-linked Wiki with INDEX.md and glossary.\n---\n\n## Output Structure\n- wiki/INDEX.md      (hierarchical map)\n- wiki/concepts/*.md (atomic concept notes with [[wikilinks]])\n- wiki/decisions/*.md (ADR decision summaries)`,
  },
  {
    id: 'rag-hybrid-search',
    zh: '混合向量与图谱检索引擎',
    cat: 'retrieve',
    catLabel: '检索问答',
    trigger: '自然语言提问',
    flow: 'BM25 + 向量 + [[图谱扩展]] → 引用回答',
    desc: '融合关键词精确匹配、语义向量与 Wiki 邻接图谱跳数扩展，回答强制附带原文切片与准确出处。',
    icon: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    spec: `---\nname: rag-hybrid-search\ndescription: Hybrid BM25 + dense vector + wikilink 1-hop graph expansion.\n---\n\n## Retrieval Pipeline\n1. Run BM25 & dense embedding recall (top-20).\n2. Expand 1-hop [[wikilink]] neighbors for architectural context.\n3. Rerank & enforce inline citation links in final answer.`,
  },
  {
    id: 'vk-wiki-archiver',
    zh: '会话与决策知识沉淀',
    cat: 'compile',
    catLabel: '知识编译',
    trigger: '对话结束 / 归档',
    flow: 'Agent 对话 → 可复用知识点 Wiki',
    desc: '在排查或开发任务结束后，自动将关键结论、踩坑根因与验证过的命令片段沉淀到知识库分类目录。',
    icon: '<polygon points="12 3 21 8 12 13 3 8 12 3"/><polyline points="3 12.5 12 17.5 21 12.5"/>',
    spec: `---\nname: vk-wiki\ndescription: Distill session decisions, verified commands, and root-cause findings into wiki/.\n---\n\n## Rules\n- Capture verified commands & file paths only.\n- Assign domain category frontmatter and link related notes.`,
  },
  {
    id: 'skill-sync',
    zh: '全终端 Skill 一键同步分发',
    cat: 'sync',
    catLabel: '同步分发',
    trigger: '新增 / 更新 Skill',
    flow: '~/.agents/skills → 16+ Agent 目录',
    desc: '校验 SKILL.md frontmatter 与目录一致性后，通过软链接或同步机制分发到本机所有 AI 编程助手。',
    icon: '<path d="M4 12a8 8 0 0 1 14.5-4.5M20 4v4h-4"/><path d="M20 12a8 8 0 0 1-14.5 4.5M4 20v-4h4"/>',
    spec: `---\nname: skill-sync\ndescription: Propagate canonical skills from ~/.agents/skills across Claude/Codex/Gemini/Cursor.\n---\n\n## Checks\n- Validate YAML frontmatter (name, description).\n- Link or mirror updates and verify content hash.`,
  },
  {
    id: 'doc-sync-repo',
    zh: '定稿文档自动归档推送',
    cat: 'sync',
    catLabel: '同步分发',
    trigger: '同步到仓库',
    flow: '本地定稿 → Git Commit & Push',
    desc: '将整理好的 Markdown、PDF 或知识库编译成果一键复制到指定 Git 文档仓并完成提交推送。',
    icon: '<path d="M12 16V4m0 0l-4 4m4-4l4 4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    spec: `---\nname: doc-sync-repo\ndescription: Publish finalized docs into team documentation Git repository.\n---\n\n## Steps\n1. Copy finalized markdown/assets into target repo root.\n2. git add -> commit with conventional message -> push.`,
  },
  {
    id: 'code-to-wiki',
    zh: '代码架构逆向 Wiki 生成',
    cat: 'collab',
    catLabel: '研发协作',
    trigger: '新接手仓库',
    flow: '源码 AST → 模块拓扑 + 数据流文档',
    desc: '面向研发新人快速上手，自动梳理入口路由、数据库 Schema 与核心调用链，生成带图表的 Onboarding Wiki。',
    icon: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M3 10h4M17 10h4"/>',
    spec: `---\nname: code-to-wiki\ndescription: Generate onboarding architecture docs and data-flow diagrams from source AST.\n---\n\n## Sections\n- System entrypoints & routes\n- Database tables & migrations\n- Key request lifecycles`,
  },
  {
    id: 'video-doc-digest',
    zh: '音视频逐字稿与观点归档',
    cat: 'ingest',
    catLabel: '采集转换',
    trigger: '视频链接 / 会议录音',
    flow: '音频转写 → 分段大意 + 知识库归档',
    desc: '提取分享会、B 站技术视频或会议录音的完整逐字稿，按主题分段提炼并入库为可检索文档。',
    icon: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/>',
    spec: `---\nname: video-doc-digest\ndescription: Transcribe technical talks into timestamped verbatim transcripts and topic notes.\n---\n\n## Output\n- Verbatim transcript grouped by topic\n- Faithful speaker viewpoint summary`,
  },
];

let skillCat = 'all';
let skillQuery = '';

function renderSkills() {
  const q = skillQuery.trim().toLowerCase();
  const list = SKILLS.filter((s) => {
    if (skillCat !== 'all' && s.cat !== skillCat) return false;
    if (q && !`${s.id} ${s.zh} ${s.desc} ${s.catLabel}`.toLowerCase().includes(q)) return false;
    return true;
  });
  $('#skillsGrid').innerHTML = list
    .map(
      (s) => `
      <article class="skill-card" data-sid="${s.id}">
        <div class="card-glow"></div>
        <div class="sk-top">
          <span class="sk-ico"><svg class="ui-icon" viewBox="0 0 24 24">${s.icon}</svg></span>
          <span class="sk-cat">${s.catLabel}</span>
        </div>
        <h3>${s.id}</h3>
        <div class="sk-title-zh">${s.zh}</div>
        <p>${s.desc}</p>
        <div class="sk-flow">${s.flow}</div>
        <div class="sk-foot">
          <span class="sk-trigger">触发：${s.trigger}</span>
          <button type="button" class="btn btn-ghost btn-xs" data-open-skill="${s.id}">查看 SKILL 规范</button>
        </div>
      </article>`
    )
    .join('');
}

$('#catChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  skillCat = b.dataset.cat;
  $$('#catChips button').forEach((x) => x.classList.toggle('active', x === b));
  renderSkills();
});
$('#skillSearch').addEventListener('input', (e) => {
  skillQuery = e.target.value;
  renderSkills();
});
renderSkills();

document.addEventListener('pointermove', (e) => {
  const c = e.target.closest?.('.skill-card');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`);
  c.style.setProperty('--my', `${e.clientY - r.top}px`);
});

// Skill Modal
$('#skillsGrid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-open-skill]');
  if (!b) return;
  const sk = SKILLS.find((x) => x.id === b.dataset.openSkill);
  if (!sk) return;
  $('#sdCat').textContent = `${sk.catLabel} · SKILL SPEC`;
  $('#sdTitle').textContent = sk.id;
  $('#sdDesc').textContent = sk.desc;
  $('#sdMeta').innerHTML = `<span>中文名：${sk.zh}</span><span>触发条件：${sk.trigger}</span><span>链路：${sk.flow}</span>`;
  $('#sdCode').textContent = sk.spec;
  $('#skillDialog').showModal();
});
$('#sdClose').addEventListener('click', () => $('#skillDialog').close());
$('#skillDialog').addEventListener('click', (e) => {
  if (e.target.id === 'skillDialog') e.target.close();
});
$('#sdCopy').addEventListener('click', () =>
  navigator.clipboard.writeText($('#sdCode').textContent).then(() => toast('已复制 SKILL.md 规范'))
);

// ── 4. Grounded Q&A Preview ─────────────────────────────────────
const QAS = [
  {
    meta: 'MATCH 98.4% · 3 CITATIONS',
    answer:
      'Clone And Convert 会分三步将外部 GitHub 仓库转换为离线可检索知识库：\n1. 执行浅克隆（shallow clone）并按 .gitignore 过滤构建产物与二进制文件；\n2. 抽取 README、代码注释、路由定义与接口 Schema，同时将相对路径图片资产本地化；\n3. 交由 LLM-Wiki-Compiler 切分原子概念并生成 [[wikilink]] 与 INDEX.md，供知识库直接挂载检索。',
    cites: ['[[clone-and-convert]] · 98%', '[[llm-wiki-compiler]] · 95%', '[[wiki/INDEX.md]] · 91%'],
  },
  {
    meta: 'MATCH 96.8% · 3 CITATIONS',
    answer:
      '传统 RAG 按固定字符切片，极易切断跨文件的逻辑因果链。LLM-Wiki-Compiler 在入库阶段先由大模型完成一次「结构化编译」：\n• 将分散在会议纪要、PR 评论与代码中的同一概念合并成独立词条；\n• 建立显式 [[wikilink]] 双向图谱关系；\n• 检索时可沿图谱扩展 1 跳上下文，使跨模块架构问题回答准确率提升约 28%。',
    cites: ['[[llm-wiki-compiler]] · 97%', '[[rag-hybrid-search]] · 94%', '[[ADR-007]] · 89%'],
  },
  {
    meta: 'MATCH 99.1% · 2 CITATIONS',
    answer:
      '只需将写好的 Skill 文件夹放入规范目录 ~/.agents/skills/<skill-name>/，运行 skill-sync：\n• 工具会自动校验 SKILL.md 的 YAML frontmatter 格式与脚本完整性；\n• 通过目录软链接或内容镜像同步至本机所有支持 Agent（Claude Code、Codex、Gemini、Cursor 等）；\n• 团队仓库也可通过 doc-sync-repo 推送共享，做到一处维护、全端生效。',
    cites: ['[[skill-sync]] · 99%', '[[doc-sync-repo]] · 92%'],
  },
];

let qaTimer = null;
function showQa(idx) {
  clearInterval(qaTimer);
  const q = QAS[idx];
  $('#qaMeta').textContent = q.meta;
  $('#qaCites').innerHTML = q.cites.map((c) => `<span class="cite-chip">${c}</span>`).join('');
  const el = $('#qaAnswer');
  if (reducedMotion) {
    el.textContent = q.answer;
    return;
  }
  let pos = 0;
  el.textContent = '';
  qaTimer = setInterval(() => {
    pos += 4;
    el.textContent = q.answer.slice(0, pos);
    if (pos >= q.answer.length) clearInterval(qaTimer);
  }, 18);
}

$('#qaPrompts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  $$('#qaPrompts button').forEach((x) => x.classList.toggle('active', x === b));
  showQa(Number(b.dataset.q));
});
showQa(0);
