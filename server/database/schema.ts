import { sqliteTable, text, integer, index, unique } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

// 1. 社交账号表
export const socialAccounts = sqliteTable('social_accounts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  platform: text('platform').notNull(), // 'co-facebook', 'co-twitter', 'co-telegram', 'co-reddit', etc.
  accountId: text('account_id').notNull(), // 平台账号ID
  username: text('username').notNull(),
  password: text('password'), // 账号密码（明文存储）
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  email: text('email'), // 邮箱地址
  emailPassword: text('email_password'), // 邮箱密码
  secondaryEmail: text('secondary_email'), // 辅助邮箱
  phoneNumber: text('phone_number'), // 手机号（含区号，如 +1234567890）
  gender: text('gender'), // 'male', 'female', 'neutral'
  language: text('language'), // 使用的语言，如 'zh-CN', 'en-US'
  country: text('country'), // 国家
  city: text('city'), // 城市（时区将通过城市自动推算）
  activityType: text('activity_type'), // 'heavy_use'（1-3小时/天）, 'moderate_use'（30-60分钟/天）, 'light_use'（<30分钟/天）
  otpSecret: text('otp_secret'), // OTP Base32 密钥
  notes: text('notes'), // 备注信息
  plannedUntil: integer('planned_until', { mode: 'timestamp' }), // 已规划到的时间戳
  llmId: integer('llm_id').references(() => llmProviders.id, { onDelete: 'set null' }), // 选择的LLM
  permissionLevel: integer('permission_level').notNull().default(0), // 权限等级 0-3 (0=browse, 1=like, 2=comment, 3=post)
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true), // 账户是否激活（默认开启）
  aiAgentId: text('ai_agent_id'), // 绑定的AI Agent（可选）
  metadata: text('metadata'), // JSON: 其他平台特定信息
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}, (table) => ({
  platformAccountIdx: unique().on(table.platform, table.accountId),
  platformIdx: index('idx_accounts_platform').on(table.platform),
  isActiveIdx: index('idx_accounts_is_active').on(table.isActive),
  emailIdx: index('idx_accounts_email').on(table.email),
  llmIdx: index('idx_accounts_llm').on(table.llmId)
}))

// 2. 上线时间表（Sessions）
export const sessions = sqliteTable('sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  accountId: integer('account_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  platform: text('platform').notNull(),
  startTime: integer('start_time', { mode: 'timestamp' }).notNull(), // 上线开始时间
  endTime: integer('end_time', { mode: 'timestamp' }), // 上线结束时间（可能为空，表示仍在线）
  plannedDuration: integer('planned_duration'), // 计划持续时长（分钟）
  actualDuration: integer('actual_duration'), // 实际持续时长（分钟）
  status: text('status').notNull().default('PENDING'), // 'PENDING', 'ACTIVE', 'COMPLETED', 'FAILED'
  errorMessage: text('error_message'), // 失败原因
  metadata: text('metadata'), // JSON: 其他信息
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}, (table) => ({
  accountIdx: index('idx_sessions_account').on(table.accountId),
  statusIdx: index('idx_sessions_status').on(table.status),
  startTimeIdx: index('idx_sessions_start').on(table.startTime)
}))

// 3. 活动记录表（Session Activities）
// 支持的活动类型：
// - BROWSE: 浏览记录
// - LIKE: 点赞记录（通用）
// - UPVOTE: 向上投票（Reddit风格）
// - DOWNVOTE: 向下投票（Reddit风格）
// - COMMENT: 评论记录
// - POST: 发帖记录
// - SHARE: 分享记录
// - FOLLOW: 关注记录
// - BAN: 账号封禁记录
// - UNBAN: 账号解封记录
// - REPORT: 举报记录
// - UNFOLLOW: 取消关注
// - UNLIKE: 取消点赞
//
// 告警级别（level）：
// - INFO: 普通信息，正常操作
// - WARNING: 警告，需要注意但不紧急
// - ERROR: 错误，操作失败
// - CRITICAL: 严重，需要立即处理（会触发告警，TODO: 实现告警机制）
export const sessionActivities = sqliteTable('session_activities', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  accountId: integer('account_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  activityType: text('activity_type').notNull(), // 活动类型（见上方注释）
  level: text('level').notNull().default('INFO'), // 告警级别：'INFO', 'WARNING', 'ERROR', 'CRITICAL'
  targetUrl: text('target_url'), // 帖子链接或目标URL
  targetId: text('target_id'), // 目标ID（帖子ID、用户ID等）
  content: text('content'), // 评论或发帖内容
  status: text('status').notNull().default('PENDING'), // 'PENDING', 'RUNNING', 'COMPLETED', 'FAILED'
  success: integer('success', { mode: 'boolean' }).notNull().default(false), // 是否成功
  errorMessage: text('error_message'), // 失败原因
  scheduledAt: integer('scheduled_at', { mode: 'timestamp' }), // 计划执行时间
  executedAt: integer('executed_at', { mode: 'timestamp' }), // 实际执行时间
  retryCount: integer('retry_count').notNull().default(0), // 重试次数
  maxRetries: integer('max_retries').notNull().default(3), // 最大重试次数
  responseData: text('response_data'), // JSON: 平台返回的数据
  metadata: text('metadata'), // JSON: 其他元数据（如投票类型、封禁原因等）
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}, (table) => ({
  sessionIdx: index('idx_activities_session').on(table.sessionId),
  accountIdx: index('idx_activities_account').on(table.accountId),
  typeIdx: index('idx_activities_type').on(table.activityType),
  statusIdx: index('idx_activities_status').on(table.status),
  levelIdx: index('idx_activities_level').on(table.level),
  scheduledIdx: index('idx_activities_scheduled').on(table.scheduledAt)
}))

// 4. 发言计划配置表
export const planningConfig = sqliteTable('planning_config', {
  id: integer('id').primaryKey().default(1), // 单行表
  planningWindowDays: integer('planning_window_days').notNull().default(7), // 计划窗口（天数）
  autoPlanning: integer('auto_planning', { mode: 'boolean' }).notNull().default(true), // 是否启用自动规划
  lastPlanningRun: integer('last_planning_run', { mode: 'timestamp' }), // 上次规划运行时间
  planningIntervalHours: integer('planning_interval_hours').notNull().default(24), // 规划间隔（小时）
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
})

// 5. LLM提供商配置表
export const llmProviders = sqliteTable('llm_providers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(), // 自动生成的名称，格式：{model_name}-{xxxxx}
  baseUrl: text('base_url').notNull(), // API base URL
  apiKey: text('api_key').notNull(), // API密钥
  modelName: text('model_name'), // 当前选择的模型名称
  availableModels: text('available_models'), // JSON: 可用的模型列表
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false), // 是否为默认模型
  isEnabled: integer('is_enabled', { mode: 'boolean' }).notNull().default(true), // 是否启用
  metadata: text('metadata'), // JSON: 其他配置信息
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}, (table) => ({
  isDefaultIdx: index('idx_llm_is_default').on(table.isDefault),
  isEnabledIdx: index('idx_llm_is_enabled').on(table.isEnabled)
}))

// 6. 告警配置表
export const alertConfig = sqliteTable('alert_config', {
  id: integer('id').primaryKey().default(1), // 单行表
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false), // 是否启用告警
  telegramBotToken: text('telegram_bot_token'), // Telegram Bot Token
  telegramChatId: text('telegram_chat_id'), // Telegram Chat ID
  socks5Enabled: integer('socks5_enabled', { mode: 'boolean' }).notNull().default(false), // 是否启用SOCKS5代理
  socks5Host: text('socks5_host'), // SOCKS5代理主机
  socks5Port: integer('socks5_port'), // SOCKS5代理端口
  socks5Username: text('socks5_username'), // SOCKS5代理用户名（可选）
  socks5Password: text('socks5_password'), // SOCKS5代理密码（可选）
  alertLevels: text('alert_levels').notNull().default('["WARNING","ERROR","CRITICAL"]'), // JSON: 需要告警的级别
  telegramUpdateOffset: integer('telegram_update_offset').default(0), // Telegram长轮询offset
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
})

// 7. 待确认消息表
export const pendingConfirmations = sqliteTable('pending_confirmations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  agentPlatform: text('agent_platform').notNull(), // Agent平台
  accountId: integer('account_id').references(() => socialAccounts.id, { onDelete: 'cascade' }), // 关联账号（可选）
  messageType: text('message_type').notNull(), // 消息类型：task, alert, approval等
  title: text('title').notNull(), // 消息标题
  content: text('content').notNull(), // 消息内容
  status: text('status').notNull().default('PENDING'), // 状态：PENDING, APPROVED, REJECTED, EXPIRED
  callbackUrl: text('callback_url'), // Agent回调URL
  telegramMessageId: integer('telegram_message_id'), // Telegram消息ID
  approvedBy: text('approved_by'), // 批准者（telegram或web）
  approvedAt: integer('approved_at', { mode: 'timestamp' }), // 批准时间
  expiresAt: integer('expires_at', { mode: 'timestamp' }), // 过期时间
  metadata: text('metadata'), // JSON: 额外数据
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}, (table) => ({
  statusIdx: index('idx_confirmations_status').on(table.status),
  createdIdx: index('idx_confirmations_created').on(table.createdAt),
  accountIdx: index('idx_confirmations_account').on(table.accountId)
}))

// 8. 系统日志表
export const systemLogs = sqliteTable('system_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  level: text('level').notNull(), // 'INFO', 'WARN', 'ERROR'
  category: text('category').notNull(), // 'JOB', 'API', 'WORKER', 'SYSTEM'
  message: text('message').notNull(),
  details: text('details'), // JSON: 详细信息
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}, (table) => ({
  createdIdx: index('idx_logs_created').on(table.createdAt),
  categoryIdx: index('idx_logs_category').on(table.category)
}))

// TypeScript 类型导出
export type SocialAccount = typeof socialAccounts.$inferSelect
export type NewSocialAccount = typeof socialAccounts.$inferInsert

export type Session = typeof sessions.$inferSelect
export type NewSession = typeof sessions.$inferInsert

export type SessionActivity = typeof sessionActivities.$inferSelect
export type NewSessionActivity = typeof sessionActivities.$inferInsert

export type PlanningConfig = typeof planningConfig.$inferSelect
export type NewPlanningConfig = typeof planningConfig.$inferInsert

export type LlmProvider = typeof llmProviders.$inferSelect
export type NewLlmProvider = typeof llmProviders.$inferInsert

export type AlertConfig = typeof alertConfig.$inferSelect
export type NewAlertConfig = typeof alertConfig.$inferInsert

export type PendingConfirmation = typeof pendingConfirmations.$inferSelect
export type NewPendingConfirmation = typeof pendingConfirmations.$inferInsert

export type SystemLog = typeof systemLogs.$inferSelect
export type NewSystemLog = typeof systemLogs.$inferInsert
