# Co-munity - Account & Content Queue Management System

Co-munity 是一个专为 AI 社区设计的账号与内容队列管理系统。本系统负责统一管理多个社交平台账号，提供消息内容的 CRUD 管理，并通过队列系统执行所有对外部平台的写操作。

## 核心特性

- **多平台账号管理**: 支持微博、Twitter、内部站点等多个社交平台
- **账号状态控制**: 激活/只读/暂停/封禁等状态管理
- **消息内容管理**: 统一管理帖子、评论、私信等多种类型消息
- **队列任务系统**: 所有外部平台写操作通过队列执行，可控、可审计
- **虚拟时间调度**: 可调节的时间系统，支持时间偏移和流速控制
- **统一 API**: 标准化接口供其他 AI 服务调用

## 技术栈

- **前端**: Nuxt.js 3 + Vue 3 + Element Plus
- **后端**: Nuxt Server API (Nitro)
- **数据库**: SQLite (better-sqlite3) + Drizzle ORM
- **样式**: Element Plus + 自定义 CSS

## 快速开始

### 方式一: Docker 部署（推荐）

使用 Docker 可以快速部署完整的 Co-munity 系统（Web + Worker）。

```bash
# 启动服务
docker-compose up -d

# 初始化数据库（首次运行）
docker-compose exec web npm run db:reset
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
# 方式1: 使用 Drizzle Kit 推送 schema（推荐）
npm run db:push

# 方式2: 使用初始化脚本（包含示例数据）
npm run db:init
```

这将创建所有必要的数据表。`db:init` 会在开发环境插入示例数据。

#### 3. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000 查看管理界面。

#### 4. 启动任务队列 Worker

在另一个终端窗口运行：

```bash
npm run worker
```

Worker 将每 2 秒检查一次待执行的任务。

## 目录结构

```
co-munity/
├── assets/              # 静态资源
│   └── css/            # 样式文件
├── pages/              # 页面组件
│   ├── index.vue       # 控制台
│   ├── accounts/       # 账号管理
│   ├── messages/       # 消息管理
│   ├── jobs/           # 任务队列
│   └── virtual-time/   # 虚拟时间
├── server/             # 服务端代码
│   ├── api/           # API 路由
│   │   ├── accounts/  # 账号相关 API
│   │   ├── messages/  # 消息相关 API
│   │   ├── jobs/      # 任务相关 API
│   │   ├── virtual-time/ # 虚拟时间 API
│   │   └── stats/     # 统计 API
│   ├── database/      # 数据库
│   │   ├── schema.ts  # Drizzle Schema 定义
│   │   ├── init.js    # 初始化脚本
│   │   └── db.ts      # Drizzle 数据库连接
│   └── workers/       # 后台任务
│       └── job-worker.js # 队列执行引擎
├── data/              # 数据目录（自动创建）
│   └── comunity.db    # SQLite 数据库
└── nuxt.config.ts     # Nuxt 配置
```

## API 文档

### 账号管理

- `GET /api/accounts` - 获取账号列表
- `POST /api/accounts` - 创建新账号
- `GET /api/accounts/:id` - 获取账号详情
- `PUT /api/accounts/:id` - 更新账号
- `DELETE /api/accounts/:id` - 删除账号

### 消息管理

- `GET /api/messages` - 获取消息列表
- `POST /api/messages` - 创建新消息（自动创建对应 Job）
- `GET /api/messages/:id` - 获取消息详情
- `DELETE /api/messages/:id` - 删除消息（已发送的会创建删除 Job）

### 任务队列

- `GET /api/jobs` - 获取任务列表
- `GET /api/jobs/:id` - 获取任务详情
- `PUT /api/jobs/:id` - 更新任务
- `POST /api/jobs/retry` - 重试失败的任务

### 虚拟时间

- `GET /api/virtual-time` - 获取虚拟时间配置
- `PUT /api/virtual-time` - 更新虚拟时间配置
- `POST /api/virtual-time/adjust` - 调整时间偏移

### 统计

- `GET /api/stats` - 获取系统统计信息

## 数据库架构

使用 **Drizzle ORM** 进行类型安全的数据库操作。

### social_accounts - 社交账号表

- 存储多平台账号信息
- 支持账号状态控制
- 支持权限管理

### messages - 消息内容表

- 存储所有消息内容
- 支持多种消息类型（POST/COMMENT/DM）
- 支持会话线程和回复关系

### jobs - 任务队列表

- 存储所有待执行任务
- 支持优先级和重试机制
- 支持多种任务类型

### virtual_time_config - 虚拟时间配置表

- 单行配置表
- 控制虚拟时间偏移和流速

### system_logs - 系统日志表

- 记录所有系统操作
- 支持日志级别和分类

## Drizzle ORM 特性

- **类型安全**: 完整的 TypeScript 类型推导
- **查询构建器**: 流畅的 API，易于使用
- **关系查询**: 自动处理表关联
- **Drizzle Studio**: 可视化数据库管理工具（`npm run db:studio`）

## 虚拟时间系统

虚拟时间系统允许你控制任务队列的执行时间：

- **时间偏移**: 将虚拟时间向前或向后调整
- **流速控制**: 加速或减慢时间流逝
- **暂停/恢复**: 完全停止或恢复时间流动

所有任务的 `run_after` 字段都基于虚拟时间，而非真实时间。

## 队列 Worker

Worker 系统负责执行队列中的任务：

- 每 2 秒扫描待执行的任务
- 按优先级和时间排序
- 支持并发执行（最多 5 个任务）
- 自动重试失败的任务（指数退避）
- 模拟平台 API 调用（90% 成功率）

实际生产环境中，需要将模拟的 API 调用替换为真实的平台 API。

## 环境变量

创建 `.env` 文件配置环境变量：

```bash
# 数据库路径
DB_PATH=./data/comunity.db

# Node 环境
NODE_ENV=development
```

## 生产部署

1. 构建应用：

```bash
npm run build
```

2. 启动生产服务器：

```bash
npm run preview
```

3. 在后台运行 Worker：

```bash
nohup npm run worker > worker.log 2>&1 &
```

建议使用 PM2 等进程管理器管理 Worker 进程。

## 设计原则

1. **统一入口**: 其他 AI 服务不能直接创建 Job，只能创建 Message，系统自动创建对应 Job
2. **可控可审**: 所有外部操作都通过队列，支持审计和回滚
3. **时间可调**: 虚拟时间系统支持模拟和测试
4. **解耦设计**: 内容生成与内容发布分离

## 开发说明

### 添加新的平台

1. 在数据库中添加新的平台账号
2. 在 `server/workers/job-worker.js` 中实现该平台的 API 调用
3. 根据需要调整 UI 组件

### 添加新的任务类型

1. 在 `schema.sql` 中定义新的任务类型
2. 在 Worker 中实现对应的执行逻辑
3. 在 API 中创建生成该类型 Job 的接口

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！
