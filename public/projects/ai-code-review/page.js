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

// ── 1. 6-Stage Pipeline + Animated Pulse Canvas ─────────────────
const STAGES = [
  {
    title: '01 · 需求拆解与接口契约（Spec Generator）',
    desc: '读取需求文档与现有数据库/接口上下文，生成精确的任务清单、状态机边界和 OpenAPI Schema。',
    chips: ['输入: PRD / Issue', '输出: SPEC.md + Schema', '耗时: ~6s'],
  },
  {
    title: '02 · 仓库级 AI 编码生成（Repo-Aware Coding）',
    desc: '基于 AST Repo-Map 检索相关模块与已有公共工具函数，直接产出符合团队代码规范的多文件变更。',
    chips: ['上下文: AST Repo-Map', '采纳率: 68%', '零重复造轮子'],
  },
  {
    title: '03 · 本地单测与静态检查自愈（Self-Healing）',
    desc: '自动运行单元测试、TypeScript / ESLint / Go Vet 检查，遇到报错自动回溯修复直到全绿。',
    chips: ['测试补全: Pytest / Vitest', '自动重试上限: 3 轮', '门禁: 100% Pass'],
  },
  {
    title: '04 · MR / PR Webhook 秒级拉取 Diff',
    desc: '开发者提交 PR 后由 CI Webhook 触发，按文件依赖图拆分 Hunk 并注入历史踩坑知识库。',
    chips: ['平台: GitLab / GitHub', '触发延迟: <1.2s', '增量评审支持'],
  },
  {
    title: '05 · 四维 AI 审查并行审计（Multi-Agent Review）',
    desc: '安全、架构逻辑、性能、规范 4 个 Agent 并行分析 Diff，过滤误报后精准输出行级行号评论。',
    chips: ['平均耗时: 35s', '误报抑制: Critic 二次校验', '召回率: 94.2%'],
  },
  {
    title: '06 · 一键应用修复补丁与门禁推送',
    desc: '直接在评论中输出可一键采纳的 Suggestion Patch，并将审查汇总推送至 AI 提效导航滚动看板。',
    chips: ['一键 Suggestion', '看板联动: /api/push/updates', '状态: LGTM'],
  },
];

let activeStage = 0;
function renderStage(idx) {
  activeStage = idx;
  $$('.stage').forEach((b, i) => b.classList.toggle('active', i === idx));
  const s = STAGES[idx];
  $('#stageInspector').innerHTML = `
    <div class="si-left"><b>${s.title}</b><p>${s.desc}</p></div>
    <div class="si-meta">${s.chips.map((c) => `<span class="si-chip">${c}</span>`).join('')}</div>`;
}
$('#pipelineSteps').addEventListener('click', (e) => {
  const b = e.target.closest('.stage');
  if (b) renderStage(Number(b.dataset.stage));
});
renderStage(0);

(function initPipelineCanvas() {
  const canvas = $('#pipelineCanvas');
  const wrap = $('#pipeline');
  if (!canvas || !wrap) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w = 0, h = 0, visible = true, pulse = 0;
  const resize = () => {
    w = wrap.clientWidth; h = wrap.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(wrap);

  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!visible) return;
    ctx.clearRect(0, 0, w, h);
    pulse = (pulse + 0.008) % 1;
    const steps = $$('.stage', wrap);
    if (steps.length < 2) return;
    const wr = wrap.getBoundingClientRect();
    ctx.lineWidth = 1.5;
    for (let i = 0; i < steps.length - 1; i++) {
      const a = steps[i].getBoundingClientRect();
      const b = steps[i + 1].getBoundingClientRect();
      if (Math.abs(a.top - b.top) > 20) continue;
      const x1 = a.right - wr.left, y1 = a.top + a.height / 2 - wr.top;
      const x2 = b.left - wr.left, y2 = b.top + b.height / 2 - wr.top;
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.25)';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      const px = x1 + (x2 - x1) * pulse;
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath(); ctx.arc(px, y1, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  })();
})();

// ── 2. Interactive PR Review Sandbox ────────────────────────────
const PRS = {
  go: {
    file: 'internal/session/cache.go',
    meta: 'Go · 2 处高危缺陷 · 扫描耗时 28ms',
    lines: [
      [' ', 'func GetOrInit(uid string) *Session {'],
      ['-', '  if s := store[uid]; s != nil { return s }'],
      ['+', '  s := store[uid]'],
      ['+', '  if s.ExpiresAt.Before(time.Now()) {'],
      ['+', '    s = &Session{UID: uid, ExpiresAt: time.Now().Add(time.Hour)}'],
      ['+', '    store[uid] = s'],
      ['+', '  }'],
      [' ', '  return s'],
      [' ', '}'],
    ],
    fixedLines: [
      [' ', 'func GetOrInit(uid string) *Session {'],
      ['+', '  mu.Lock()'],
      ['+', '  defer mu.Unlock()'],
      ['+', '  s, ok := store[uid]'],
      ['+', '  if !ok || s == nil || s.ExpiresAt.Before(time.Now()) {'],
      ['+', '    s = &Session{UID: uid, ExpiresAt: time.Now().Add(time.Hour)}'],
      ['+', '    store[uid] = s'],
      ['+', '  }'],
      [' ', '  return s'],
      [' ', '}'],
    ],
    findings: [
      { sev: 'crit', tag: 'CRITICAL · 空指针', line: 'Line 4', title: '首次访问 uid 时 s 为 nil，直接 panic', desc: 'store[uid] 未命中时返回 nil，下一行 s.ExpiresAt 会直接触发 nil pointer dereference。' },
      { sev: 'high', tag: 'HIGH · 并发竞态', line: 'Line 3-6', title: '全局 map 无锁并发读写风险', desc: '高并发请求下会触发 Go runtime fatal error: concurrent map read and map write，建议加 sync.RWMutex / Mutex。' },
    ],
  },
  node: {
    file: 'src/routes/orders.js',
    meta: 'Node.js · 2 处安全漏洞 · 扫描耗时 34ms',
    lines: [
      [' ', "app.get('/api/orders/:id', async (req, res) => {"],
      ['-', '  const row = await db.get("SELECT * FROM orders WHERE id = ?", req.params.id);'],
      ['+', '  const sql = `SELECT * FROM orders WHERE id = ${req.params.id}`;'],
      ['+', '  const row = await db.query(sql);'],
      ['+', '  res.json(row);'],
      [' ', '});'],
    ],
    fixedLines: [
      [' ', "app.get('/api/orders/:id', requireAuth, async (req, res) => {"],
      ['+', '  const row = await db.query('],
      ['+', "    'SELECT * FROM orders WHERE id = ? AND user_id = ?',"],
      ['+', '    [req.params.id, req.user.id]'],
      ['+', '  );'],
      ['+', '  if (!row) return res.status(404).json({ error: "Not found" });'],
      [' ', '  res.json(row);'],
      [' ', '});'],
    ],
    findings: [
      { sev: 'crit', tag: 'CRITICAL · SQL 注入', line: 'Line 3', title: '模板字符串直接拼接 req.params.id', desc: '攻击者可通过参数注入任意 SQL；已替换为参数化占位符绑定查询。' },
      { sev: 'high', tag: 'HIGH · IDOR 越权', line: 'Line 1-4', title: '未校验登录态及订单归属人', desc: '任意用户可遍历订单 ID 读取他人数据；需增加 requireAuth 与 user_id = req.user.id 约束。' },
    ],
  },
  react: {
    file: 'src/hooks/useMetricsStream.ts',
    meta: 'TypeScript · 2 处性能与泄漏 · 扫描耗时 26ms',
    lines: [
      [' ', 'export function useMetricsStream(topic: string) {'],
      [' ', '  const [data, setData] = useState([]);'],
      [' ', '  useEffect(() => {'],
      ['+', '    const timer = setInterval(() => fetchMetrics(topic).then(setData), 1000);'],
      ['+', '  });'],
      [' ', '  return data;'],
      [' ', '}'],
    ],
    fixedLines: [
      [' ', 'export function useMetricsStream(topic: string) {'],
      [' ', '  const [data, setData] = useState([]);'],
      [' ', '  useEffect(() => {'],
      ['+', '    let active = true;'],
      ['+', '    const timer = setInterval(() => fetchMetrics(topic).then((d) => active && setData(d)), 2000);'],
      ['+', '    return () => { active = false; clearInterval(timer); };'],
      ['+', '  }, [topic]);'],
      [' ', '  return data;'],
      [' ', '}'],
    ],
    findings: [
      { sev: 'crit', tag: 'CRITICAL · 内存泄漏', line: 'Line 4-5', title: 'useEffect 缺少依赖数组且未清理定时器', desc: '每次状态更新都会叠加新 setInterval，导致指数级请求风暴与组件卸载后泄漏。' },
      { sev: 'perf', tag: 'PERF · 竞态覆写', line: 'Line 4', title: '快速切换 topic 时旧请求可能覆盖新状态', desc: '补充 active 标记与 cleanup 函数，防止过期响应污染当前视图。' },
    ],
  },
};

let currentPrKey = 'go';
let fixedState = false;

function renderPrDiff(showFindings = true) {
  const pr = PRS[currentPrKey];
  $('#prFile').textContent = pr.file;
  $('#prMeta').textContent = fixedState ? 'AI 补丁已应用 · 0 风险 · 通过门禁' : pr.meta;
  $('#prStatus').textContent = fixedState ? 'APPROVED · LGTM' : 'CHANGES REQUESTED';
  $('#prStatus').className = `pr-badge ${fixedState ? 'approved' : 'pending'}`;
  $('#applyFixBtn').disabled = fixedState;

  const lines = fixedState ? pr.fixedLines : pr.lines;
  $('#codePane').innerHTML = lines
    .map(([op, text], i) => {
      const cls = op === '-' ? 'del' : op === '+' ? 'add' : '';
      return `<div class="code-line ${cls}"><span class="ln">${i + 1}</span><span>${op} ${text.replace(/</g, '&lt;')}</span></div>`;
    })
    .join('');

  if (!showFindings) {
    $('#reviewPane').innerHTML = '<div class="finding"><b>正在启动多 Agent 并发审查…</b><p>正在分析 AST 影响面与污点路径…</p></div>';
    return;
  }
  if (fixedState) {
    $('#reviewPane').innerHTML = `
      <div class="finding">
        <div class="finding-top"><span class="sev ok">PASSED · 全部通过</span><span class="finding-line">4 Agents</span></div>
        <b>已安全应用 AI 修复补丁</b>
        <p>安全审计、并发逻辑与资源清理校验均已通过，可一键合入主干并推送至导航看板。</p>
      </div>`;
    return;
  }
  $('#reviewPane').innerHTML = pr.findings
    .map(
      (f, idx) => `
      <div class="finding" style="animation-delay:${idx * 90}ms">
        <div class="finding-top"><span class="sev ${f.sev}">${f.tag}</span><span class="finding-line">${f.line}</span></div>
        <b>${f.title}</b>
        <p>${f.desc}</p>
      </div>`
    )
    .join('');
}

$('#prTabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pr]');
  if (!b) return;
  currentPrKey = b.dataset.pr;
  fixedState = false;
  $$('#prTabs button').forEach((x) => x.classList.toggle('active', x === b));
  renderPrDiff(true);
});

$('#runScanBtn').addEventListener('click', () => {
  fixedState = false;
  const beam = $('#scanBeam');
  beam.classList.remove('scanning');
  void beam.offsetWidth;
  beam.classList.add('scanning');
  renderPrDiff(false);
  setTimeout(() => renderPrDiff(true), 650);
});

$('#applyFixBtn').addEventListener('click', () => {
  fixedState = true;
  renderPrDiff(true);
  toast('已应用 AI 修复补丁，PR 状态已更新为 APPROVED');
});
renderPrDiff(true);

// ── 3. Card Spotlight ───────────────────────────────────────────
document.addEventListener('pointermove', (e) => {
  const c = e.target.closest?.('.glass-card');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`);
  c.style.setProperty('--my', `${e.clientY - r.top}px`);
});

// ── 4. Quality Gate .ai-review.yml Configurator ─────────────────
function updateYaml() {
  const flags = {};
  $$('#rulesToggles input[data-rule]').forEach((el) => (flags[el.dataset.rule] = el.checked));
  $('#yamlOut').textContent = `version: 2
model: gemini-2.5-pro
agents:
  - security
  - logic
  - performance
  - tests
gates:
  block_critical_security: ${flags.blockSecurity}
  require_unit_tests: ${flags.requireTests}
  secret_scanner: ${flags.secretScan}
pr_assistant:
  auto_summary: ${flags.autoSummary}
  inline_suggestions: true
webhook:
  push_to_nav_portal: ${flags.pushPortal}
  endpoint: "${location.origin}/api/push/updates"`;
}
$('#rulesToggles').addEventListener('change', updateYaml);
updateYaml();

$('#ciOut').textContent = `ai_pr_review:
  stage: test
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
  script:
    - npx ai-review run --mr $CI_MERGE_REQUEST_IID
    - |
      curl -s -X POST "${location.origin}/api/push/updates" \\
        -H "Authorization: Bearer $NAV_PROJECT_KEY" \\
        -H "Content-Type: application/json" \\
        -d '{"title":"MR #'$CI_MERGE_REQUEST_IID' AI 审查完成","type":"feature"}'`;

$('#copyYamlBtn').addEventListener('click', () =>
  navigator.clipboard.writeText($('#yamlOut').textContent).then(() => toast('已复制 .ai-review.yml'))
);
$('#copyCiBtn').addEventListener('click', () =>
  navigator.clipboard.writeText($('#ciOut').textContent).then(() => toast('已复制 GitLab CI 配置'))
);

// ── 5. Impact Chart Canvas ──────────────────────────────────────
(function initImpactChart() {
  const canvas = $('#impactCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const items = [
    { label: 'PR 等待(分)', before: 180, after: 45 },
    { label: '审查耗时(分)', before: 42, after: 6 },
    { label: '缺陷拦截(%)', before: 58, after: 94 },
    { label: '单测覆盖(%)', before: 52, after: 86 },
  ];
  let progress = 0, started = false;
  const draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const padB = 34, padT = 22, maxH = h - padB - padT;
    const groupW = w / items.length;
    const barW = Math.min(28, groupW * 0.24);
    const maxVal = 200;

    ctx.font = '500 11.5px "Inter", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    items.forEach((it, i) => {
      const cx = i * groupW + groupW / 2;
      const hb = (it.before / maxVal) * maxH * progress;
      const ha = (it.after / maxVal) * maxH * progress;

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - barW - 3, h - padB - hb, barW, hb);
      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(cx + 3, h - padB - ha, barW, ha);

      ctx.fillStyle = '#64748b';
      ctx.fillText(it.label, cx, h - 12);
      if (progress > 0.8) {
        ctx.fillStyle = '#0f172a';
        ctx.fillText(String(it.before), cx - barW / 2 - 3, h - padB - hb - 6);
        ctx.fillStyle = '#4f46e5';
        ctx.fillText(String(it.after), cx + barW / 2 + 3, h - padB - ha - 6);
      }
    });
  };
  new IntersectionObserver(([en]) => {
    if (!en.isIntersecting || started) return;
    started = true;
    if (reducedMotion) { progress = 1; return draw(); }
    const t0 = performance.now();
    (function step(now) {
      const t = Math.min((now - t0) / 900, 1);
      progress = 1 - Math.pow(1 - t, 3);
      draw();
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }, { threshold: 0.2 }).observe(canvas);
  addEventListener('resize', draw);
})();
