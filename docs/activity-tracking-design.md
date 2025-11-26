# 活动记录追踪系统设计

## 概述

扩展现有的活动记录系统，支持更多活动类型和告警级别机制。

## 需求

### 1. 活动类型扩展

支持以下活动类型：
- **BROWSE** - 浏览记录
- **LIKE** - 点赞（通用，已有）
- **UPVOTE** - 向上投票（类似Reddit的upvote）
- **DOWNVOTE** - 向下投票（类似Reddit的downvote）
- **COMMENT** - 评论记录
- **POST** - 发帖记录
- **SHARE** - 分享记录
- **FOLLOW** - 关注记录
- **UNFOLLOW** - 取消关注
- **UNLIKE** - 取消点赞
- **BAN** - 账号封禁记录
- **UNBAN** - 账号解封记录
- **REPORT** - 举报记录

### 2. 告警级别机制

每个活动记录都有一个告警级别（level），用于区分活动的严重程度：

- **INFO** - 普通信息，正常操作（默认）
- **WARNING** - 警告，需要注意但不紧急
- **ERROR** - 错误，操作失败
- **CRITICAL** - 严重，需要立即处理（会触发告警，TODO: 实现告警机制）

告警级别的使用场景：
- `INFO`: 正常的浏览、点赞、评论等
- `WARNING`: 连续失败重试、接近限额等
- `ERROR`: 操作失败、API错误等
- `CRITICAL`: 账号被封禁、严重违规、系统异常等

### 3. Agent回调API

提供标准化的API接口供各个agent调用，记录活动执行结果。

### 4. 告警机制（✅ 已实现）

当活动级别为CRITICAL时，系统应该触发告警：
- ✅ 发送Telegram通知（已实现，支持SOCKS5代理）
- 发送邮件通知（TODO）
- 发送Webhook通知（TODO）
- 发送Slack/Discord通知（TODO）
- 触发监控告警（TODO）
- 在系统中显示通知徽章（TODO）

**已实现功能：**
- Telegram Bot 集成，支持 SOCKS5 代理
- 可配置告警级别过滤
- 测试告警功能
- 告警配置页面 (`/alert-config`)
- Agent API 文档页面 (`/api-docs`)

## 数据库设计

### sessionActivities 表

```typescript
{
  // 主键和关联
  id: number
  sessionId: number
  accountId: number

  // 活动信息
  activityType: string  // 活动类型（见上方列表）
  level: string         // 告警级别：'INFO', 'WARNING', 'ERROR', 'CRITICAL'
  targetUrl: string | null
  targetId: string | null
  content: string | null

  // 执行状态
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'
  success: boolean
  errorMessage: string | null

  // 时间记录
  scheduledAt: Date
  executedAt: Date | null

  // 重试机制
  retryCount: number
  maxRetries: number

  // 额外数据
  responseData: string | null  // JSON格式
  metadata: string | null      // JSON格式

  // 时间戳
  createdAt: Date
  updatedAt: Date
}
```

### metadata字段结构示例

```json
{
  // 投票相关
  "voteType": "upvote|downvote",

  // 封禁相关
  "banReason": "spam|abuse|violation",
  "banDuration": 7,

  // 目标信息
  "commentId": "abc123",
  "postId": "xyz789",
  "targetUsername": "user123",

  // 操作结果
  "actionResult": "success|failed|partial",
  "errorCode": "ACCOUNT_SUSPENDED",
  "retryable": true|false
}
```

## API设计

### 1. Agent回调API

**POST /api/activities/callback**

Agent执行活动后调用此API记录结果。

请求参数：
```typescript
{
  sessionId: number          // 会话ID（必填）
  accountId: number          // 账号ID（必填）
  activityType: string       // 活动类型（必填）
  status: string             // 执行状态：'PENDING', 'RUNNING', 'COMPLETED', 'FAILED'（必填）
  level?: string             // 告警级别，默认'INFO'
  targetUrl?: string         // 目标URL
  targetId?: string          // 目标ID
  content?: string           // 内容
  success?: boolean          // 是否成功，默认false
  errorMessage?: string      // 错误信息
  responseData?: object      // 平台返回的数据
  metadata?: object          // 额外信息
}
```

响应：
```typescript
{
  success: boolean
  data: {
    activityId: number
    status: string
    level: string
  }
}
```

### 2. 获取告警活动列表

**GET /api/activities/alerts**

查询WARNING、ERROR、CRITICAL级别的活动。

查询参数：
- `page` - 页码（默认1）
- `limit` - 每页数量（默认20）
- `level` - 过滤特定级别（可选：'WARNING', 'ERROR', 'CRITICAL'）
- `accountId` - 过滤特定账号（可选）

响应：
```typescript
{
  success: boolean
  data: Activity[]  // 活动列表，包含account和session信息
  pagination: {
    page: number
    limit: number
    total: number
  }
  stats: {
    WARNING: number
    ERROR: number
    CRITICAL: number
  }
}
```

### 3. 现有API

继续使用现有的活动查询API：
- `GET /api/sessions/:id/activities` - 获取会话的活动记录

## 前端UI设计

### 活动记录表格增强

1. **活动类型列**
   - 使用不同颜色的标签
   - 显示图标（可选）
   - 类型映射：
     ```typescript
     BROWSE → '浏览' (info)
     LIKE → '点赞' (success)
     UPVOTE → '👍向上' (success)
     DOWNVOTE → '👎向下' (warning)
     COMMENT → '评论' (primary)
     POST → '发帖' (warning)
     SHARE → '分享' (primary)
     FOLLOW → '关注' (success)
     UNFOLLOW → '取消关注' (info)
     UNLIKE → '取消点赞' (info)
     BAN → '封禁' (danger)
     UNBAN → '解封' (success)
     REPORT → '举报' (warning)
     ```

2. **告警级别列**
   - INFO: 不显示或显示"-"
   - WARNING: 显示橙色徽章"⚠️ 警告"
   - ERROR: 显示红色徽章"❌ 错误"
   - CRITICAL: 显示深红色徽章"🚨 严重"，闪烁效果

3. **过滤器**
   - 按活动类型过滤
   - 按告警级别过滤
   - 按账号过滤
   - 按时间范围过滤

### 告警页面（新增）

创建专门的告警页面 `/alerts`，显示所有需要关注的活动：
- 实时更新
- 按级别分组或排序
- 提供详情查看
- 提供批量操作（未来）

### 导航栏徽章

在导航栏显示未处理的CRITICAL告警数量徽章。

## Worker集成

Worker在执行活动时的逻辑：

```typescript
// 执行活动
const result = await executePlatformAction(activity)

// 确定告警级别
let level = 'INFO'
if (result.isBanned) {
  level = 'CRITICAL'  // 账号被封，严重
} else if (result.error && result.error.code === 'RATE_LIMIT') {
  level = 'WARNING'   // 频率限制，警告
} else if (!result.success) {
  level = 'ERROR'     // 操作失败，错误
}

// 调用内部API记录结果
await recordActivity({
  sessionId: activity.sessionId,
  accountId: activity.accountId,
  activityType: activity.activityType,
  level,
  status: result.success ? 'COMPLETED' : 'FAILED',
  success: result.success,
  errorMessage: result.error?.message,
  responseData: result.data,
  metadata: {
    errorCode: result.error?.code,
    retryable: result.error?.retryable
  }
})
```

## 告警规则建议

### 自动设置为CRITICAL的情况：
- 账号被封禁（BAN）
- 账号被举报（REPORT）
- 检测到异常行为
- API密钥失效
- 持续失败超过阈值

### 自动设置为ERROR的情况：
- 操作失败
- API错误
- 网络超时
- 权限不足

### 自动设置为WARNING的情况：
- 接近频率限制
- 重试次数较多
- 响应时间较慢
- 内容被审核

## 使用示例

### Agent调用示例

```typescript
// 正常操作
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'UPVOTE',
    status: 'COMPLETED',
    success: true,
    targetUrl: 'https://co-reddit.com/post/789',
    metadata: {
      voteType: 'upvote',
      postId: '789'
    }
  })
})

// 封禁操作（CRITICAL）
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'BAN',
    level: 'CRITICAL',
    status: 'COMPLETED',
    success: false,
    targetUrl: 'https://co-facebook.com/user/spam123',
    errorMessage: 'Account has been banned by platform',
    metadata: {
      targetUsername: 'spam123',
      banReason: 'spam',
      banDuration: 7,
      appealAvailable: true
    }
  })
})

// 操作失败（ERROR）
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'COMMENT',
    level: 'ERROR',
    status: 'FAILED',
    success: false,
    errorMessage: 'API request timeout',
    metadata: {
      errorCode: 'TIMEOUT',
      retryable: true
    }
  })
})
```

### 前端查询告警

```typescript
// 获取所有告警
const alerts = await fetch('/api/activities/alerts')

// 仅获取CRITICAL级别
const critical = await fetch('/api/activities/alerts?level=CRITICAL')

// 获取特定账号的告警
const accountAlerts = await fetch('/api/activities/alerts?accountId=456')
```

## TODO列表

- [x] ~~实现CRITICAL告警的通知机制~~
  - [x] ~~Telegram通知（已实现，支持SOCKS5代理）~~
  - [ ] 邮件通知
  - [ ] Webhook通知
  - [ ] Slack/Discord集成
- [x] ~~创建告警配置页面（已实现 `/alert-config`）~~
- [x] ~~创建Agent API文档页面（已实现 `/api-docs`）~~
- [ ] 在导航栏显示告警徽章
- [ ] 创建专门的告警页面（当前在sessions页面显示）
- [ ] 实现告警规则引擎
- [ ] 添加告警历史和统计
- [ ] 实现告警确认/忽略功能
- [ ] 导出告警报告

## 注意事项

1. **向后兼容**：level字段有默认值'INFO'，不影响现有数据
2. **性能考虑**：为level字段添加了索引，查询性能良好
3. **安全性**：Agent回调API需要在生产环境中添加认证
4. **日志记录**：所有活动都记录到systemLogs表
5. **监控**：CRITICAL级别的活动应该被监控系统捕获
