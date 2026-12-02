'use strict';
// 首次启动时写入样例团队与项目；若已有旧版无团队数据，自动平滑迁移到 4 个团队层级。
const db = require('./db');

const ago = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

const SAMPLE_TEAMS = [
  {
    slug: 'frontend',
    name: '前端体验组',
    icon: '✨',
    leader: '林一',
    contact: 'frontend@example.com',
    description: '负责交互体验、视觉动效组件库与高定特效样板建设',
    sortOrder: 100,
  },
  {
    slug: 'devops',
    name: '研发效能组',
    icon: '⚙️',
    leader: '王强',
    contact: 'devops@example.com',
    description: '聚焦代码评审、自动化测试与研发流水线 AI 提效',
    sortOrder: 90,
  },
  {
    slug: 'workspace',
    name: '办公智能组',
    icon: '💡',
    leader: '陈静',
    contact: 'meeting-ai@example.com',
    description: '沉淀会议纪要、企业知识库问答与日常协作助手',
    sortOrder: 80,
  },
  {
    slug: 'data-legal',
    name: '数据与合规组',
    icon: '📊',
    leader: '孙悦',
    contact: 'data@example.com',
    description: '打造自然语言问数 BI 与智能合同风控审阅工具',
    sortOrder: 70,
  },
];

const SAMPLES = [
  {
    teamSlug: 'frontend',
    name: '黑科技特效样板页（深色）',
    description: '3D 神经核心、GLSL 极光流体、点阵地球、全息卡片、神经拓扑推理、3D 粒子形态变换与赛博实验室等 23 项特效合集。',
    url: '/showcase/',
    team: '前端体验组',
    owner: '林一',
    contact: 'frontend@example.com',
    tags: ['样板', '可视化', '前端'],
    status: 'online',
    icon: '🛸',
    color: '#8b5cf6',
    pinned: 1,
    sortOrder: 100,
    links: [
      { label: '全息模块', url: '/showcase/#modules' },
      { label: '粒子形态', url: '/showcase/#morph' },
      { label: '指挥中心', url: '/showcase/#command' },
    ],
    updates: [
      ['page', '新增「神经拓扑」「粒子形态变换」「赛博实验室」', '支持点击发射脉冲、4 种形态跃迁、引力井与蜂窝交互。', 1],
      ['page', '新增「全息卡片」3D 倾斜特效区块', '鼠标悬浮时卡片随视角倾斜并带彩虹镭射光泽。', 2],
      ['feature', '3D 点阵地球支持深浅主题实时切换', '飞线动画改为大圆弧轨迹，增加光点拖尾。', 20],
      ['improve', '离屏 Canvas 自动暂停渲染', '不在视口内的特效暂停绘制，CPU 占用下降约 60%。', 50],
    ],
  },
  {
    teamSlug: 'frontend',
    name: '浅色高定特效样板页',
    description: '瓷白磨砂玻璃拟态、3D 棱镜水晶核心、珠光丝绸 GLSL 流场、瓷白算力地球、镜面折射卡片与浅色交互实验室。',
    url: '/showcase-light/',
    team: '前端体验组',
    owner: '林一',
    contact: 'frontend@example.com',
    tags: ['样板', '浅色', '可视化'],
    status: 'online',
    icon: '💎',
    color: '#06b6d4',
    pinned: 1,
    sortOrder: 99,
    links: [
      { label: '瓷白地球', url: '/showcase-light/#globe' },
      { label: '交互实验', url: '/showcase-light/#light-lab' },
    ],
    updates: [
      ['page', '上线「PRISM // AI」浅色高定样板页', '包含 3D 棱镜核心、珠光丝绸着色器与 9 组浅色交互特效。', 1],
      ['feature', '瓷白 3D 点阵地球支持拖拽旋转', '配靛蓝、青色与玫瑰粉飞线，高对比度适配浅色背景。', 4],
      ['page', '新增浅色磁力波点矩阵与智能体推理流', '支持鼠标排斥波纹与点击节点发射推理光束。', 12],
      ['improve', '所有画布均支持离屏自动暂停', '保证 60 FPS 流畅度并降低闲置功耗。', 24],
    ],
  },
  {
    teamSlug: 'devops',
    name: 'AI Code & PR Review 全流程',
    description: '覆盖需求拆解、仓库级 AI 编码、本地单测自愈、GitLab/GitHub MR 多 Agent 审查与一键修复补丁全流程。',
    url: '/projects/ai-code-review/',
    team: '研发效能组',
    owner: '王强',
    contact: 'devops@example.com',
    tags: ['研发', 'AI Code', 'PR Review'],
    status: 'online',
    icon: '🤖',
    color: '#6366f1',
    sortOrder: 90,
    links: [
      { label: 'PR 审查沙盒', url: '/projects/ai-code-review/#sandbox' },
      { label: '规则配置器', url: '/projects/ai-code-review/#rules' },
    ],
    updates: [
      ['page', '上线「AI Code & PR Review」专属项目主页', '内置 6 阶段全流程视图、交互式 PR Diff 沙盒与 .ai-review.yml 配置器。', 1],
      ['feature', '支持 Go / Rust 语言评审', '新增两套语言规则集，可在项目设置中开启。', 5],
      ['page', '上线「评审统计」看板页面', '按团队、仓库维度查看问题分布与修复率。', 30],
      ['fix', '修复超长 Diff 评论定位错位', '', 72],
    ],
  },
  {
    teamSlug: 'workspace',
    name: '会议纪要自动生成',
    description: '上传会议录音或接入在线会议，自动转写、区分发言人，并生成结构化纪要和待办事项。',
    url: 'http://10.12.5.8:3000',
    team: '办公智能组',
    owner: '陈静',
    contact: 'meeting-ai@example.com',
    tags: ['办公', '语音', '纪要'],
    status: 'online',
    icon: '📝',
    color: '#06b6d4',
    sortOrder: 80,
    updates: [
      ['page', '新增「待办追踪」页面', '纪要中的待办自动同步，可一键指派负责人。', 8],
      ['feature', '支持中英混合会议转写', '', 48],
      ['improve', '发言人识别准确率提升至 94%', '', 120],
    ],
  },
  {
    teamSlug: 'workspace',
    name: '知识库与全套 Skill 工作台',
    description: '集成 Clone And Convert 与 LLM-Wiki-Compiler，将代码仓、文档与对话编译为双向链接 Wiki，并管理全套 Agent Skills。',
    url: '/projects/knowledge-skills/',
    team: '办公智能组',
    owner: '赵磊',
    contact: 'kb@example.com',
    tags: ['知识库', 'Skill', 'Wiki'],
    status: 'online',
    icon: '📚',
    color: '#10b981',
    sortOrder: 70,
    links: [
      { label: 'Wiki 编译器', url: '/projects/knowledge-skills/#compiler' },
      { label: 'Skill 矩阵', url: '/projects/knowledge-skills/#skills' },
    ],
    updates: [
      ['page', '上线「知识库与全套 Skill 工作台」主页', '新增 Clone And Convert / LLM-Wiki-Compiler 交互编译器与 8 个核心 Skill 规范卡片。', 1],
      ['feature', '接入 Confluence 增量同步', '文档修改后 10 分钟内可被检索到。', 12],
      ['page', '上线「热门问题」排行页', '', 60],
      ['fix', '修复表格类文档解析丢列问题', '', 100],
    ],
  },
  {
    teamSlug: 'devops',
    name: '测试用例生成器',
    description: '根据需求文档和接口定义自动生成测试用例与接口自动化脚本，支持导出到用例管理平台。',
    url: 'http://10.12.9.15:8000',
    team: '研发效能组',
    owner: '刘洋',
    contact: 'qa@example.com',
    tags: ['测试', '自动化'],
    status: 'online',
    icon: '🧪',
    color: '#f59e0b',
    sortOrder: 60,
    updates: [
      ['feature', '支持从 OpenAPI 生成 Pytest 脚本', '', 26],
      ['page', '新增「用例评审」协作页面', '', 90],
    ],
  },
  {
    teamSlug: 'data-legal',
    name: '数据报表 Agent',
    description: '用自然语言提问即可生成 SQL、图表和分析结论，支持定时推送日报、周报。',
    url: 'http://10.12.11.3:8501',
    team: '数据与合规组',
    owner: '孙悦',
    contact: 'data@example.com',
    tags: ['数据', 'BI', 'Agent'],
    status: 'beta',
    icon: '📊',
    color: '#ec4899',
    sortOrder: 50,
    updates: [
      ['page', '上线「订阅中心」页面', '可订阅任意问题的定时报告。', 3],
      ['feature', '新增漏斗图、桑基图支持', '', 40],
      ['improve', 'SQL 生成正确率提升 12%', '', 110],
    ],
  },
  {
    teamSlug: 'data-legal',
    name: '合同审阅助手',
    description: '识别合同中的风险条款、缺失条款，并对照公司模板给出修改建议。',
    url: 'http://10.12.13.9:9000',
    team: '数据与合规组',
    owner: '周敏',
    contact: 'legal-tech@example.com',
    tags: ['法务', '文档'],
    status: 'dev',
    icon: '⚖️',
    color: '#0ea5e9',
    sortOrder: 40,
    updates: [['notice', '内测招募中，欢迎联系周敏开通', '', 15]],
  },
];

function insertTeamsMap() {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO teams (slug, name, description, icon, leader, contact, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const map = new Map();
  for (const t of SAMPLE_TEAMS) {
    const info = stmt.run(t.slug, t.name, t.description, t.icon, t.leader, t.contact, t.sortOrder, now, now);
    map.set(t.slug, { id: Number(info.lastInsertRowid), name: t.name });
  }
  return map;
}

/** 已有旧库升级：若 projects 已有数据但 teams 为空，自动创建 4 个团队并关联已有项目 */
function ensureTeamsMigrated() {
  const teamCount = db.prepare('SELECT COUNT(*) AS n FROM teams').get().n;
  if (teamCount > 0) return;

  const urlToSlug = new Map(SAMPLES.map((s) => [s.url, s.teamSlug]));
  const rows = db.prepare('SELECT id, url, team FROM projects').all();
  if (rows.length === 0) return;

  db.transaction(() => {
    const teamMap = insertTeamsMap();
    const byName = new Map([...teamMap.values()].map((t) => [t.name, t]));
    const now = new Date().toISOString();
    const createTeam = db.prepare(`
      INSERT INTO teams (slug, name, description, icon, leader, contact, sort_order, created_at, updated_at)
      VALUES (?, ?, '', '🏢', '', '', 10, ?, ?)
    `);
    const linkStmt = db.prepare('UPDATE projects SET team_id = ?, team = ? WHERE id = ?');

    let customIdx = 1;
    for (const row of rows) {
      const slug = urlToSlug.get(row.url);
      let ref = slug ? teamMap.get(slug) : null;
      if (!ref && row.team) {
        ref = byName.get(row.team);
        if (!ref) {
          const customSlug = `team-${customIdx++}`;
          const info = createTeam.run(customSlug, row.team, now, now);
          ref = { id: Number(info.lastInsertRowid), name: row.team };
          byName.set(row.team, ref);
        }
      }
      if (ref) linkStmt.run(ref.id, ref.name, row.id);
    }
  });
  console.log('[seed] 已将现有项目自动归类到团队层级');
}

function seedIfEmpty() {
  if (process.env.SEED_SAMPLES === '0') return;
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM projects').get();
  if (n > 0) {
    ensureTeamsMigrated();
    return;
  }
  const insertProject = db.prepare(`
    INSERT INTO projects (team_id, name, description, url, links, team, owner, contact, tags, status, icon, color,
                          sort_order, pinned, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertUpdate = db.prepare(`
    INSERT INTO updates (project_id, title, content, type, source, created_at) VALUES (?, ?, ?, ?, 'seed', ?)`);
  db.transaction(() => {
    const teamMap = insertTeamsMap();
    for (const p of SAMPLES) {
      const now = new Date().toISOString();
      const teamRef = p.teamSlug ? teamMap.get(p.teamSlug) : null;
      const info = insertProject.run(
        teamRef ? teamRef.id : null,
        p.name, p.description, p.url, JSON.stringify(p.links || []),
        teamRef ? teamRef.name : p.team, p.owner, p.contact,
        JSON.stringify(p.tags), p.status, p.icon, p.color, p.sortOrder || 0, p.pinned || 0, now, now
      );
      for (const [type, title, content, hours] of p.updates) {
        insertUpdate.run(info.lastInsertRowid, title, content, type, ago(hours));
      }
    }
  });
  console.log(`[seed] 已写入 ${SAMPLE_TEAMS.length} 个团队与 ${SAMPLES.length} 个样例项目`);
}

module.exports = { seedIfEmpty };
