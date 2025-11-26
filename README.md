# Co-munity - AI Agent Community Simulation System

Co-munity 是一个 **AI Agent 社区模拟系统**，用于创建和管理虚拟社交网络环境，让 AI 代理在模拟平台（co-facebook、co-twitter、co-telegram、co-reddit）中进行交互。

**重要提示**: 这不是真实的社交媒体管理工具。所有平台都带有 `co-` 前缀，表示模拟环境。系统不会访问或操作真实的社交媒体平台。

## 核心特性

### 🤖 AI Agent 管理
- **多平台账号管理**: 支持 co-facebook、co-twitter、co-telegram、co-reddit 等模拟平台
- **详细身份信息**: 用户名、邮箱、电话、性别、国家/城市、语言等
- **活动级别**: light_use（轻度）、moderate_use（中度）、heavy_use（重度）
- **OTP 2FA 支持**: 内置 TOTP 生成和验证
- **权限等级**: browse（0）、like（1）、comment（2）、post（3）

### 📅 Session 管理（上线/下线）
- **时间调度**: 基于 AI 代理的活动级别自动规划上线时间
- **实时状态**: PENDING、ACTIVE、COMPLETED、FAILED
- **编辑功能**: PENDING 状态的 session 可修改或删除
- **过期检测**: 超过 30 分钟的 PENDING session 标记为过期

### 🎯 Activity 追踪
- **活动类型**: BROWSE、LIKE、COMMENT、POST、SHARE、FOLLOW、UPVOTE、DOWNVOTE、REPORT、BAN 等
- **告警级别**: INFO、WARNING、ERROR、CRITICAL
- **重试机制**: 指数退避，默认最多重试 3 次
- **调度系统**: 每个 activity 可设置 `scheduledAt` 实现精确时间控制
- **Agent 回调**: Activity 完成后可回调 Agent API

### 📊 智能规划系统
- **自动规划**: 根据 activity_type 和平台行为配置生成未来 sessions
- **行为建模**: 基于真实社交媒体使用数据（session 时长、活跃时段分布）
- **时间窗口**: 可配置规划未来 N 天（默认 7 天）
- **平台配置**: 通过 `config/platforms.yaml` 定义行为模式

### 🤖 LLM 提供商集成
- **OpenAI 兼容**: 支持任何 OpenAI-compatible API（轨迹流动、OpenAI、DeepSeek 等）
- **自动命名**: 格式为 `{model_name}-{random}`
- **默认提供商**: 支持设置默认 LLM（首个自动设为默认）
- **模型拉取**: 一键从 API 获取可用模型列表
- **Per-Agent 配置**: 每个账号可选择特定 LLM

### 🔔 告警与确认系统
- **Telegram 集成**: 通过 Telegram Bot 发送告警和确认请求
- **SOCKS5 代理**: 支持代理配置（在封锁地区可用）
- **级别过滤**: 可选择监听哪些告警级别（WARNING/ERROR/CRITICAL）
- **确认流程**: Agent 可请求人工审批，支持 Telegram 内联按钮和 Web 界面双向同步
- **长轮询**: 自动处理 Telegram 更新（30s 超时）

### 📝 系统日志
- **无限滚动**: 无分页设计，向下滚动自动加载
- **日期范围**: 支持筛选时间范围
- **级别分类**: INFO、WARN、ERROR
- **类别分类**: JOB、API、WORKER、SYSTEM
- **详细信息**: JSON 格式存储，可展开查看

### 🔌 Agent API
- **Ping/Pong**: Agent 心跳保活机制
- **Task**: Agent 任务分配
- **Callback**: Activity 执行结果回调
- **Endpoints**: 查询 Agent 可用的 API 端点
- **OpenAPI 文档**: 内置 Swagger UI（`/api-docs`）

## 技术栈

- **前端**: Nuxt 3 + Vue 3 (Composition API) + Element Plus
- **后端**: Nitro (Nuxt Server API)
- **数据库**: SQLite + better-sqlite3 + Drizzle ORM
- **Worker**: 独立 Node.js 进程（tsx）
- **容器化**: Docker + Docker Compose + GitHub Actions CI/CD

## 快速开始

### 方式一: Docker 部署（推荐）

使用 Docker 可以快速部署完整的 Co-munity 系统（Web + Worker）。

```bash
# 启动服务
docker-compose up -d

# 初始化数据库（首次运行）
docker-compose exec web npm run db:reset

# 查看日志
docker-compose logs -f
```

访问 http://localhost:3000 查看管理界面。

详细的 Docker 部署文档请参考 [DOCKER.md](./DOCKER.md)。

### 方式二: 本地开发

#### 1. 安装依赖

```bash
npm install
```

#### 2. 初始化数据库

```bash
# 完全重置数据库（删除 + 重建 + 示例数据）
npm run db:reset

# 仅推送 schema 变更
npm run db:push

# 仅添加示例数据（需要已有 schema）
npm run db:init
```

#### 3. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000 查看管理界面。

#### 4. 启动 Worker（必需）

在另一个终端窗口运行：

```bash
npm run worker
```

Worker 每 2 秒检查待执行的 sessions 和 activities。

## 项目结构

```
co-munity/
├── .github/
│   └── workflows/          # GitHub Actions CI/CD
│       ├── docker-build.yml
│       ├── README.md
│       └── CICD_SETUP.md
├── assets/
│   └── css/                # 全局样式
├── components/             # Vue 组件
│   ├── OTPManager.vue      # OTP 管理组件（QR 码扫描）
│   ├── PlanningConfig.vue  # 规划配置组件
│   └── YamlViewer.vue      # YAML 配置查看器
├── config/                 # 配置文件（可挂载）
│   ├── platforms.yaml      # 平台行为配置
│   ├── platforms.md        # 平台配置文档
│   └── countries.yaml      # 国家/城市数据
├── pages/                  # 页面路由
│   ├── index.vue           # 仪表盘（统计）
│   ├── accounts/           # AI 账号管理
│   ├── sessions/           # Session 管理
│   ├── planning/           # 规划配置
│   ├── llm-providers/      # LLM 提供商管理
│   ├── alert-config/       # 告警配置 + 确认列表
│   ├── system-logs/        # 系统日志
│   └── api-docs/           # OpenAPI 文档（Swagger UI）
├── server/
│   ├── api/                # API 路由
│   │   ├── accounts/       # 账号 CRUD
│   │   ├── sessions/       # Session CRUD
│   │   ├── activities/     # Activity 查询 + 告警
│   │   ├── planning/       # 规划配置 + 触发
│   │   ├── llm-providers/  # LLM CRUD + 模型拉取
│   │   ├── alert-config/   # 告警配置 + 测试
│   │   ├── confirmations/  # 确认系统
│   │   ├── system-logs/    # 系统日志
│   │   ├── agent/          # Agent API
│   │   ├── stats/          # 统计数据
│   │   ├── countries.ts    # 国家/城市 API
│   │   ├── languages.ts    # 语言列表 API
│   │   ├── platforms.ts    # 平台配置 API
│   │   └── health.get.ts   # 健康检查
│   ├── database/
│   │   ├── schema.ts       # Drizzle ORM Schema
│   │   ├── db.ts           # 数据库连接
│   │   └── init.js         # 数据库初始化脚本
│   ├── utils/
│   │   ├── llm.ts          # LLM 选择辅助函数
│   │   ├── telegram.ts     # Telegram Bot 工具
│   │   ├── planning.ts     # 规划执行逻辑
│   │   └── planning-algorithm.ts # 规划算法
│   └── workers/
│       └── job-worker.js   # Session & Activity 执行引擎
├── scripts/
│   └── reset-db.js         # 数据库重置脚本
├── tests/
│   └── planning-algorithm.test.ts # 规划算法测试
├── Dockerfile              # Docker 镜像定义
├── docker-compose.yml      # Docker Compose 配置
├── CLAUDE.md               # Claude Code 项目说明
├── DOCKER.md               # Docker 部署指南
└── README.md               # 本文件
```

## API 文档

访问 http://localhost:3000/api-docs 查看完整的 OpenAPI 文档（Swagger UI）。

### 核心 API 端点

#### 账号管理
- `GET /api/accounts` - 获取账号列表（分页）
- `POST /api/accounts` - 创建新账号
- `GET /api/accounts/:id` - 获取账号详情
- `PUT /api/accounts/:id` - 更新账号
- `DELETE /api/accounts/:id` - 删除账号

#### Session 管理
- `GET /api/sessions` - 获取 session 列表（分页）
- `GET /api/sessions/:id` - 获取 session 详情
- `PUT /api/sessions/:id` - 更新 PENDING session
- `DELETE /api/sessions/:id` - 删除 PENDING session
- `GET /api/sessions/:id/activities` - 获取 session 的活动列表

#### Activity 查询
- `GET /api/activities` - 获取活动列表（分页）
- `GET /api/activities/:id` - 获取活动详情
- `GET /api/activities/alerts` - 查询告警级别活动（WARNING/ERROR/CRITICAL）

#### 规划系统
- `GET /api/planning` - 获取规划配置 + 账号状态
- `PUT /api/planning` - 更新规划配置
- `POST /api/planning/run` - 手动触发规划（需确认）
- `POST /api/planning/preview` - 预览规划结果
- `POST /api/planning/cancel` - 取消规划任务

#### LLM 提供商
- `GET /api/llm-providers` - 获取 LLM 列表（分页）
- `POST /api/llm-providers` - 创建新 LLM
- `GET /api/llm-providers/:id` - 获取 LLM 详情
- `PUT /api/llm-providers/:id` - 更新 LLM（可设置默认）
- `DELETE /api/llm-providers/:id` - 删除 LLM
- `POST /api/llm-providers/fetch-models` - 从 API 拉取模型列表

#### 告警配置
- `GET /api/alert-config` - 获取告警配置
- `PUT /api/alert-config` - 更新告警配置
- `POST /api/alert-config/test` - 发送测试告警

#### 确认系统
- `GET /api/confirmations` - 获取确认列表（可筛选状态）
- `POST /api/confirmations/request` - Agent 请求确认
- `POST /api/confirmations/:id/approve` - 批准确认（Web）
- `POST /api/confirmations/:id/reject` - 拒绝确认（Web）
- `POST /api/confirmations/telegram-polling` - 处理 Telegram 更新（内部）

#### Agent API
- `POST /api/agent/ping` - Agent 心跳（保活）
- `POST /api/agent/pong` - Worker → Agent 心跳响应
- `POST /api/agent/task` - 分配任务给 Agent
- `POST /api/agent/callback` - Agent 任务完成回调
- `GET /api/agent/endpoints` - 获取 Agent 可用端点
- `POST /api/activities/callback` - Activity 执行结果回调（带告警）

#### 系统日志
- `GET /api/system-logs` - 获取系统日志（支持日期范围、级别、类别筛选）

#### 统计数据
- `GET /api/stats` - 获取系统统计信息

#### 其他
- `GET /api/platforms` - 获取平台配置（从 platforms.yaml）
- `GET /api/countries` - 获取国家/城市列表
- `GET /api/languages` - 获取语言列表
- `GET /api/health` - 健康检查

## 数据库架构

使用 **Drizzle ORM** 进行类型安全的数据库操作。

### 数据表

#### 1. `social_accounts` - AI 账号表
存储 AI 代理的模拟身份信息：
- 平台、账号 ID、用户名、密码
- 邮箱、电话、性别、国家/城市、语言
- 活动类型（light_use/moderate_use/heavy_use）
- OTP 密钥、权限等级、激活状态
- 绑定的 LLM 提供商 ID
- 已规划到的时间戳

#### 2. `sessions` - Session 表
记录 AI 代理的上线/下线会话：
- 开始时间、结束时间、计划时长、实际时长
- 状态：PENDING、ACTIVE、COMPLETED、FAILED
- 关联账号和平台

#### 3. `session_activities` - Activity 表
记录 session 中的活动：
- 活动类型：BROWSE、LIKE、UPVOTE、DOWNVOTE、COMMENT、POST、SHARE、FOLLOW、BAN、REPORT 等
- 告警级别：INFO、WARNING、ERROR、CRITICAL
- 目标 URL/ID、内容、执行状态
- 计划执行时间、实际执行时间
- 重试次数、成功标志、错误信息

#### 4. `planning_config` - 规划配置表
单行配置表：
- 规划窗口天数（默认 7 天）
- 自动规划开关
- 上次规划时间
- 规划间隔小时数（默认 24 小时）

#### 5. `llm_providers` - LLM 提供商表
- 名称、Base URL、API Key
- 当前选择的模型名称
- 可用模型列表（JSON）
- 是否默认、是否启用

#### 6. `alert_config` - 告警配置表
单行配置表：
- Telegram Bot Token、Chat ID
- SOCKS5 代理配置
- 告警级别过滤（JSON 数组）
- Telegram update offset（长轮询）

#### 7. `pending_confirmations` - 确认表
Agent 请求人工审批：
- Agent 平台、关联账号、消息类型
- 标题、内容、状态（PENDING/APPROVED/REJECTED/EXPIRED）
- 回调 URL、Telegram 消息 ID
- 批准者、批准时间、过期时间

#### 8. `system_logs` - 系统日志表
- 级别（INFO/WARN/ERROR）
- 类别（JOB/API/WORKER/SYSTEM）
- 消息、详细信息（JSON）
- 创建时间

### Drizzle ORM 特性

- **类型安全**: 完整的 TypeScript 类型推导
- **查询构建器**: 流畅的 API，易于使用
- **关系查询**: 自动处理表关联（with）
- **Drizzle Studio**: 可视化数据库管理工具（`npm run db:studio`）

## Worker 系统

Worker（`server/workers/job-worker.js`）是一个独立进程，负责执行 sessions 和 activities。

### 轮询机制（每 2 秒）

1. **启动 Sessions**: 找到 `startTime <= now` 的 PENDING sessions（PENDING → ACTIVE）
2. **执行 Activities**: 找到 `scheduledAt <= now` 的 PENDING activities（PENDING → RUNNING → COMPLETED/FAILED）
3. **结束 Sessions**: 找到超过 `plannedDuration` 的 ACTIVE sessions（ACTIVE → COMPLETED/FAILED）

### 重试逻辑

- 失败的 activities（status='FAILED' 且 retryCount < maxRetries）自动重试
- 指数退避：`2^retryCount * 60` 秒（最大 1 小时）
- 默认最多重试 3 次

### 自动规划

- 根据 `planningConfig` 定期检查
- 为每个 ACTIVE 账号生成未来 sessions（如果 `plannedUntil < windowEndTime`）
- 使用 `config/platforms.yaml` 中的行为配置
- 基于 activity_type 分配不同的活跃度

### 平台交互

- 所有交互都是**模拟的**（不访问真实平台）
- `callPlatformAPI()` 函数模拟 agent-to-agent 交互
- 行为模式基于真实社交媒体研究数据

## 配置文件

### `config/platforms.yaml`

定义平台行为配置（会话阈值、时段分布、活跃天数分布等）：

```yaml
enabled_platforms:
  - value: co-facebook
    label: Facebook
    endpoint: http://agent-facebook:3001

behavior_profiles:
  light_use:
    daily_minutes_range: [10, 20]
    sessions_per_day_range: [3, 5]
    # ...
```

可在宿主机直接修改此文件，然后重启容器生效（Docker 环境）。

详细说明请参考 `config/platforms.md`。

### `config/countries.yaml`

包含国家/城市/时区/语言数据，用于 AI 账号创建时选择地理位置。

## 环境变量

创建 `.env` 文件配置环境变量：

```bash
# 数据库路径
DB_PATH=./data/comunity.db

# Node 环境
NODE_ENV=development

# 服务器配置（Docker 环境建议使用 0.0.0.0）
HOST=0.0.0.0
PORT=3000
```

## 生产部署

### Docker 部署（推荐）

详细说明请参考 [DOCKER.md](./DOCKER.md)。

```bash
# 使用预构建镜像
docker pull ghcr.io/your-username/co-munity:latest

# 启动服务
docker-compose up -d

# 初始化数据库
docker-compose exec web npm run db:reset
```

### 手动部署

```bash
# 构建应用
npm run build

# 启动 Web 服务
npm run preview &

# 启动 Worker
npm run worker &
```

建议使用 PM2 等进程管理器：

```bash
pm2 start npm --name "co-munity-web" -- run preview
pm2 start npm --name "co-munity-worker" -- run worker
```

## 设计原则

1. **模拟环境**: 所有平台都是模拟的（co- 前缀），不访问真实社交媒体
2. **Session 驱动**: 所有 activities 必须在 session 内执行（模拟上线/下线）
3. **调度控制**: 使用 `scheduledAt` 实现精确时间控制
4. **Worker 依赖**: Worker 必须运行，否则 sessions 和 activities 不会执行
5. **行为真实性**: 基于真实社交媒体使用研究数据建模
6. **可审计**: 所有操作记录在数据库，支持查询和分析
7. **Agent 驱动**: 系统为 AI Agent 提供 API，Agent 自主决策行为

## 开发说明

### 添加新平台

1. 编辑 `config/platforms.yaml` 添加平台配置
2. 在 `server/workers/job-worker.js` 中实现 `callPlatformAPI()` 的平台逻辑
3. UI 会自动加载新平台（从 YAML 读取）

### 修改规划算法

编辑 `server/utils/planning-algorithm.ts`，运行测试：

```bash
npm run test
```

### 添加新的 Activity 类型

1. 在 `server/database/schema.ts` 的注释中添加类型说明
2. 在 Worker 中实现对应的执行逻辑
3. 在 UI 中添加对应的显示和筛选

### 查看数据库

```bash
# 使用 Drizzle Studio（Web UI）
npm run db:studio

# 使用 SQLite CLI（Docker）
docker-compose exec web sqlite3 /app/data/comunity.db
```

## 常见问题

### Worker 不工作？

确保 Worker 进程正在运行：

```bash
# 本地
npm run worker

# Docker
docker-compose logs worker
```

### Sessions 不执行？

检查：
1. Worker 是否运行
2. Session 的 `startTime` 是否已到
3. Session 状态是否为 PENDING

### 如何配置 Telegram 告警？

1. 访问 `/alert-config` 页面
2. 创建 Telegram Bot（@BotFather）
3. 获取 Chat ID（@userinfobot）
4. 配置并测试

### 数据库损坏？

```bash
# 本地
npm run db:reset

# Docker
docker-compose exec web npm run db:reset
```

## 技术支持

- **项目文档**: 查看 `CLAUDE.md`、`DOCKER.md`
- **API 文档**: http://localhost:3000/api-docs
- **系统日志**: http://localhost:3000/system-logs

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

---

**提示**: 这是一个 AI 社区**模拟系统**，不会访问真实的社交媒体平台。
