# AI 提效项目导航

用于集中展示各团队部署在不同机器上的 AI 提效项目入口，支持浅色玻璃拟态主导航、公开实时滚动更新看板、管理员后台维护以及独立 API Key 推送更新。同时内置深/浅色黑科技特效样板页与案例项目主页；**所有 Web 字体与 Three.js 3D 依赖已全部本地化打包在 `public/vendor/` 下，支持完全离线内网开箱运行**。

## 快速开始

环境要求：**Node.js >= 22.13**（后端仅使用内置 `node:http` / `node:sqlite` 等标准库，**零第三方 npm 依赖**；前端字体与 Three.js 已全部打包在 `public/vendor/`）。

```bash
npm install        # 离线环境可直接 npm install --offline（或跳过直接 npm start）
npm start
```

启动后访问：
- 主导航页：`http://localhost:3000/`（支持「按团队分层」与「全部平铺」切换）
- 团队独立主页：`http://localhost:3000/team/<团队slug>`（如 `/team/frontend`、`/team/devops`、`/team/workspace`、`/team/data-legal`）
- 专用管理后台：`http://localhost:3000/admin/`（增删项目卡片、管理团队分类层级与独立主页、配置推送密钥与多管理员）
- 深色黑科技样板页：`http://localhost:3000/showcase/`
- 浅色高定科技样板页：`http://localhost:3000/showcase-light/`
- 案例项目主页：
  - AI Code & AI PR Review 全流程：`http://localhost:3000/projects/ai-code-review/`
  - 知识库 & 全套 Skill 工作台（含 Clone And Convert / LLM-Wiki-Compiler）：`http://localhost:3000/projects/knowledge-skills/`

首次启动会自动完成两件事：
1. 若数据库中尚无管理员，创建一个初始管理员账号（默认用户名 `admin`，随机密码会直接打印在控制台；也可通过环境变量 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 指定）。
2. 若项目表为空，自动写入 7 个样例项目及示例更新数据（设置 `SEED_SAMPLES=0` 可关闭）。

### 命令行创建或重置管理员

```bash
npm run create-admin -- <用户名> <密码>
```
- 若用户名不存在，则新增管理员（密码至少 8 位）。
- 若用户名已存在，则直接重置该管理员密码。

## 访问权限模型

- **默认完全公开**：打开 `/` 或 `/team/<slug>` 无需任何登录即可浏览所有项目、按团队层级查看、搜索筛选与查看更新滚动看板。
- **仅管理员需要登录**：可通过顶部「管理后台」（`/admin/`）或页脚「管理员登录」进入管理界面。登录后即可集中管理团队分类层级、增删改项目卡片、管理更新记录、生成/作废推送密钥与管理多管理员。

## 团队层级与接口

- `GET /api/teams`：公开获取团队列表及项目数、运行中数统计。
- `GET /api/teams/:slug`：公开获取指定团队的专属主页数据（团队详情、所属项目、团队内更新流）。
- `GET /api/projects?team=<slug>` / `GET /api/updates?team=<slug>`：按团队筛选项目或更新流。
- `POST / PUT / DELETE /api/teams`（管理员）：创建、编辑或删除团队分类（删除团队不会误删旗下项目）。

## 环境变量配置

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 服务监听端口 |
| `DATA_DIR` | `./data` | SQLite 数据库文件（`nav.db`）存储目录 |
| `ADMIN_USERNAME` | `admin` | 首次启动自动创建的管理员用户名 |
| `ADMIN_PASSWORD` | 随机生成 | 首次启动自动创建的管理员密码 |
| `UPDATES_PER_PROJECT` | `20` | 每个项目看板最多展示的更新条数 |
| `UPDATE_RETENTION_DAYS` | `90` | 超过该天数的历史更新不在公开看板展示 |
| `HEALTH_CHECK_MINUTES` | `5` | 后台自动检测项目地址可用性的间隔分钟数（设为 `0` 关闭） |
| `SEED_SAMPLES` | `1` | 设为 `0` 时首次启动不写入样例数据 |
| `COOKIE_SECURE` | `0` | 设为 `1` 时为会话 Cookie 添加 `Secure` 标志（HTTPS 环境） |
| `TRUST_PROXY` | `0` | 反向代理后部署时设为 `1` |

## 项目更新推送接口（Webhook / API）

管理员在项目卡片右上角点击「⚿ 推送密钥」即可为单个项目生成专属 API Key（每个 Key 只能向该项目推送，且每分钟限流 60 次）。

- **接口地址**：`POST /api/push/updates`
- **鉴权方式**（二选一）：
  - `Authorization: Bearer <api_key>`
  - `X-API-Key: <api_key>`
- **请求体格式**：支持单条对象，或 `{ "updates": [ ... ] }` 批量数组（单次 1～50 条）。

| 字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `title` | 是 | string | 更新标题（最多 120 字符） |
| `type` | 否 | string | `feature`（默认）/ `page` / `improve` / `fix` / `notice` |
| `content` | 否 | string | 更新详情（最多 1000 字符） |
| `link` | 否 | string | 相关页面跳转链接（`http(s)://` 或 `/path`） |
| `external_id` | 否 | string | 外部幂等 ID（最多 100 字符）；相同 ID 重复推送会覆盖更新而不是重复插入 |
| `created_at` | 否 | string | ISO 8601 时间戳，默认取服务器当前时间 |

### `curl` 调用示例

```bash
curl -X POST http://localhost:3000/api/push/updates \
  -H "Authorization: Bearer nav_你的项目密钥" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "上线了「团队效能周报」页面",
    "type": "page",
    "content": "支持按周对比研发吞吐与 AI 辅助采纳率。",
    "link": "http://10.12.3.21:8080/weekly",
    "external_id": "weekly-page-v1"
  }'
```

### `Python` 调用示例

```python
import requests

resp = requests.post(
    "http://localhost:3000/api/push/updates",
    headers={"Authorization": "Bearer nav_你的项目密钥"},
    json={
        "updates": [
            {
                "title": "新增多模型路由切换",
                "type": "feature",
                "content": "支持按延迟与成本自动选择推理后端。",
                "external_id": "router-v2.1",
            }
        ]
    },
    timeout=5,
)
print(resp.status_code, resp.json())
```

## 黑科技特效样板页（`/showcase/`）清单

源码全部按 `【特效编号】` 分段标注，方便对照模仿与拆解复制：

| 编号 | 特效名称 | 所在文件 |
| --- | --- | --- |
| 01 | 开机引导动画（BIOS 终端日志 + 进度条） | `public/showcase/index.html`, `showcase.css`, `showcase.js` |
| 02 | 自定义双层光标 + 磁吸按钮 + 点击波纹 | `public/showcase/showcase.css`, `showcase.js` |
| 03 | 顶部渐变滚动进度条 | `public/showcase/showcase.css`, `showcase.js` |
| 04 | WebGL 3D AI 神经核心（GLSL 等离子球 + 陀螺仪轨道 + 粒子星系 + Bloom + 2D 降级） | `public/showcase/hero3d.js` |
| 05 | 故障（Glitch）双层错位文字 | `public/showcase/showcase.css` |
| 06 | 打字机多语循环副标题 | `public/showcase/showcase.js` |
| 07 | 四角 HUD 边框与实时遥测读数（时钟 / FPS / 负载柱） | `public/showcase/showcase.css`, `showcase.js` |
| 08 | `@property` 霓虹流光边框按钮 | `public/showcase/showcase.css` |
| 09 | 双向倾斜无限跑马灯 | `public/showcase/showcase.css` |
| 10 | 环形 SVG 进度条 + 数字滚动动画 | `public/showcase/showcase.css`, `showcase.js` |
| 11 | 原生 WebGL GLSL 域扭曲极光流体着色器 | `public/showcase/showcase.js` |
| 12 | 3D 斐波那契点阵地球 + 大圆弧飞线（支持拖拽惯性旋转） | `public/showcase/showcase.js` |
| 13 | 3D 全息镭射倾斜卡片（随指针光泽 + 彩虹膜） | `public/showcase/showcase.css`, `showcase.js` |
| 14 | 模拟终端打字日志 | `public/showcase/showcase.css`, `showcase.js` |
| 15 | 雷达扫描与目标脉冲标注 | `public/showcase/showcase.js` |
| 16 | 实时交互式频谱柱与波形线 | `public/showcase/showcase.js` |
| 17 | 矩阵代码雨 | `public/showcase/showcase.js` |
| 18 | 文字乱码解码（Scramble） | `public/showcase/showcase.js` |
| 19 | 合成波（Synthwave）落日与无限透视网格地平线 | `public/showcase/showcase.css` |
| 20 | CRT 扫描线 + 胶片噪点全局覆盖层 | `public/showcase/showcase.css` |
| 21 | AI 神经拓扑推理流（可点击发射脉冲数据包） | `public/showcase/index.html`, `showcase.js` |
| 22 | 3D 粒子形态变换（NEXUS / 球体 / DNA 螺旋 / 圆环） | `public/showcase/index.html`, `showcase.js` |
| 23 | 赛博交互实验室（磁力蜂窝矩阵 / 引力井轨道 / Token 测速） | `public/showcase/index.html`, `showcase.js` |

## 浅色高定科技特效样板页（`/showcase-light/`）

面向浅色玻璃拟态与桌面工作台场景的独立样板页，源码位于 `public/showcase-light/`：

- `hero3d-light.js`：Three.js 3D 棱镜水晶核心（含 2D 降级）
- `light.js` & `light.css`：柔光环绕光标、双向跑马灯、渐变环形仪表、GLSL 珠光丝绸流场、瓷白 3D 点阵地球、VisionOS 镜面折射倾斜卡片、浅色 3D 粒子形态变换、磁力波点矩阵、智能体推理流与实时吞吐曲线。
