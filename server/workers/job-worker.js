import { drizzle } from 'drizzle-orm/better-sqlite3'
import Database from 'better-sqlite3'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { eq, and, lte, sql } from 'drizzle-orm'
import * as schema from '../database/schema.js'
import ct from 'countries-and-timezones'
import { processTelegramUpdates, updateTelegramMessage } from '../utils/telegram.js'
import { readFileSync } from 'fs'
import yaml from 'yaml'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const dbPath = process.env.DB_PATH || join(__dirname, '../../data/comunity.db')

console.log('🚀 Starting Co-munity Worker...')
console.log('Database:', dbPath)

const sqlite = new Database(dbPath)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

const db = drizzle(sqlite, { schema })

// 加载平台配置
let platformsConfig = null
function loadPlatformsConfig() {
  if (platformsConfig) return platformsConfig

  try {
    const platformsYamlPath = join(__dirname, '../../config/platforms.yaml')
    const platformsYaml = readFileSync(platformsYamlPath, 'utf8')
    platformsConfig = yaml.parse(platformsYaml)
    return platformsConfig
  } catch (error) {
    console.error('Failed to load platforms.yaml:', error)
    return { enabled_platforms: [] }
  }
}

// 获取平台endpoint
function getPlatformEndpoint(platform) {
  const config = loadPlatformsConfig()
  const platformConfig = config.enabled_platforms?.find(p => p.value === platform)
  return platformConfig?.endpoint || null
}

// 获取账号的LLM provider
async function getAccountLlm(accountId) {
  // 查询账号
  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, accountId)
  })

  if (!account || !account.llmId) {
    // 如果账号没有指定LLM，返回默认LLM
    const defaultLlm = await db.query.llmProviders.findFirst({
      where: and(
        eq(schema.llmProviders.isDefault, true),
        eq(schema.llmProviders.isEnabled, true)
      )
    })

    if (defaultLlm) return defaultLlm

    // 如果没有默认LLM，返回第一个启用的LLM
    return await db.query.llmProviders.findFirst({
      where: eq(schema.llmProviders.isEnabled, true),
      orderBy: (llmProviders, { asc }) => [asc(llmProviders.id)]
    })
  }

  // 查询账号指定的LLM
  const accountLlm = await db.query.llmProviders.findFirst({
    where: and(
      eq(schema.llmProviders.id, account.llmId),
      eq(schema.llmProviders.isEnabled, true)
    )
  })

  if (accountLlm) return accountLlm

  // 如果指定的LLM不可用，返回默认LLM
  return await db.query.llmProviders.findFirst({
    where: and(
      eq(schema.llmProviders.isDefault, true),
      eq(schema.llmProviders.isEnabled, true)
    )
  })
}

// 根据国家获取时区
function getTimezoneForCountry(countryName) {
  try {
    const country = ct.getCountryForTimezone(countryName) || ct.getAllCountries()[countryName]
    if (!country) {
      const countries = ct.getAllCountries()
      const matchedCountry = Object.values(countries).find(c => c.name === countryName)
      if (matchedCountry && matchedCountry.timezones && matchedCountry.timezones.length > 0) {
        return matchedCountry.timezones[0]
      }
      return 'UTC'
    }
    return country.timezones ? country.timezones[0] : 'UTC'
  } catch (error) {
    console.error('Error getting timezone for country:', countryName, error)
    return 'UTC'
  }
}

// 检查并执行自动规划
async function checkAndRunAutoPlanning() {
  const config = await db.query.planningConfig.findFirst({
    where: eq(schema.planningConfig.id, 1)
  })

  if (!config || !config.autoPlanning) {
    return
  }

  const now = new Date()
  const lastRun = config.lastPlanningRun ? new Date(config.lastPlanningRun) : null

  if (!lastRun || (now.getTime() - lastRun.getTime()) >= config.planningIntervalHours * 60 * 60 * 1000) {
    await log('INFO', 'WORKER', 'Auto planning triggered')

    const windowEndTime = new Date(now.getTime() + config.planningWindowDays * 24 * 60 * 60 * 1000)
    const accounts = await db.query.socialAccounts.findMany({
      where: eq(schema.socialAccounts.status, 'ACTIVE')
    })

    let totalPlanned = 0

    for (const account of accounts) {
      const plannedUntil = account.plannedUntil ? new Date(account.plannedUntil) : now

      if (plannedUntil >= windowEndTime) {
        continue
      }

      const timezone = account.country ? getTimezoneForCountry(account.country) : 'UTC'

      let dailyActiveMinutes = 60
      let sessionsPerDay = 1

      switch (account.activityType) {
        case 'heavy_use':
          dailyActiveMinutes = 120 + Math.random() * 60
          sessionsPerDay = 2 + Math.floor(Math.random() * 2)
          break
        case 'moderate_use':
          dailyActiveMinutes = 30 + Math.random() * 30
          sessionsPerDay = 1 + Math.floor(Math.random() * 2)
          break
        case 'light_use':
          dailyActiveMinutes = 10 + Math.random() * 20
          sessionsPerDay = 1
          break
        default:
          dailyActiveMinutes = 60
          sessionsPerDay = 1
      }

      let currentDate = new Date(plannedUntil)
      currentDate.setHours(0, 0, 0, 0)
      const sessionsToCreate = []

      while (currentDate < windowEndTime) {
        const sessionDuration = dailyActiveMinutes / sessionsPerDay

        for (let sessionIdx = 0; sessionIdx < sessionsPerDay; sessionIdx++) {
          const startHour = 10 + Math.floor(Math.random() * 14)
          const startMinute = Math.floor(Math.random() * 60)

          const sessionStart = new Date(currentDate)
          sessionStart.setHours(startHour, startMinute, 0, 0)

          if (sessionStart >= windowEndTime) break

          sessionsToCreate.push({
            accountId: account.id,
            platform: account.platform,
            startTime: sessionStart,
            endTime: null,
            plannedDuration: Math.floor(sessionDuration),
            actualDuration: null,
            status: 'PENDING',
            metadata: JSON.stringify({
              timezone,
              sessionIndex: sessionIdx,
              plannedActivities: Math.floor(sessionDuration / 15) + 1
            }),
            createdAt: new Date(),
            updatedAt: new Date()
          })
        }

        currentDate.setDate(currentDate.getDate() + 1)
      }

      if (sessionsToCreate.length > 0) {
        await db.insert(schema.sessions).values(sessionsToCreate)
        totalPlanned += sessionsToCreate.length
      }

      await db.update(schema.socialAccounts)
        .set({
          plannedUntil: windowEndTime,
          updatedAt: new Date()
        })
        .where(eq(schema.socialAccounts.id, account.id))
    }

    await db.update(schema.planningConfig)
      .set({
        lastPlanningRun: now,
        updatedAt: new Date()
      })
      .where(eq(schema.planningConfig.id, 1))

    await log('INFO', 'WORKER', `Auto planning completed: ${totalPlanned} sessions created`, {
      totalPlanned,
      accountsProcessed: accounts.length
    })
  }
}

// 日志记录
async function log(level, category, message, details = null) {
  await db.insert(schema.systemLogs).values({
    level,
    category,
    message,
    details: details ? JSON.stringify(details) : null,
    createdAt: new Date()
  })

  const timestamp = new Date().toISOString()
  console.log(`[${timestamp}] [${level}] [${category}] ${message}`)
  if (details) {
    console.log('  Details:', JSON.stringify(details, null, 2))
  }
}

// 调用平台API（真实HTTP请求）
async function callPlatformAPI(platform, action, context) {
  const { account, session, activity, payload } = context

  // 获取平台endpoint
  const endpoint = getPlatformEndpoint(platform)
  if (!endpoint) {
    throw new Error(`Platform endpoint not configured for ${platform}`)
  }

  // 获取账号的LLM provider
  const llm = await getAccountLlm(account.id)

  // 构建完整的webhook payload
  const webhookPayload = {
    action, // login, logout, browse, like, comment, post, share, follow
    timestamp: new Date().toISOString(),

    // Agent基本信息
    agent: {
      id: account.id,
      platform: account.platform,
      account_id: account.accountId,
      username: account.username,
      email: account.email,
      phone: account.phone,
      password: account.password,
      language: account.language,
      country: account.country,
      city: account.city,
      activity_type: account.activityType,
      status: account.status,
      otp_enabled: account.otpEnabled,
      otp_secret: account.otpSecret,
      avatar: account.avatar,
      bio: account.bio
    },

    // LLM Provider配置（用于生成内容）
    llm: llm ? {
      id: llm.id,
      name: llm.name,
      base_url: llm.baseUrl,
      api_key: llm.apiKey,
      model_name: llm.modelName,
      available_models: llm.availableModels ? JSON.parse(llm.availableModels) : []
    } : null,

    // Session信息
    session: session ? {
      id: session.id,
      start_time: session.startTime,
      planned_duration: session.plannedDuration,
      status: session.status,
      metadata: session.metadata ? JSON.parse(session.metadata) : null
    } : null,

    // Activity信息
    activity: activity ? {
      id: activity.id,
      type: activity.activityType,
      target_url: activity.targetUrl,
      target_id: activity.targetId,
      content: activity.content,
      scheduled_at: activity.scheduledAt,
      retry_count: activity.retryCount
    } : null,

    // 额外的payload数据
    ...payload
  }

  await log('INFO', 'WORKER', `Calling ${platform} API: ${action}`, {
    endpoint,
    agent_id: account.id,
    session_id: session?.id,
    activity_id: activity?.id
  })

  try {
    const response = await fetch(`${endpoint}/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Co-munity-Worker/1.0'
      },
      body: JSON.stringify(webhookPayload),
      signal: AbortSignal.timeout(30000) // 30秒超时
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Platform API error: ${platform} returned ${response.status} - ${errorText}`)
    }

    const result = await response.json()

    await log('INFO', 'WORKER', `${platform} API ${action} succeeded`, result)

    return result
  } catch (error) {
    await log('ERROR', 'WORKER', `${platform} API ${action} failed`, {
      error: error.message,
      agent_id: account.id
    })
    throw error
  }
}

// 启动 Session
async function startSession(session) {
  const now = new Date()

  await log('INFO', 'WORKER', `Starting session ${session.id}`, {
    session_id: session.id,
    account_id: session.accountId
  })

  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, session.accountId)
  })

  if (!account) {
    throw new Error('Account not found')
  }

  if (account.status === 'BANNED' || account.status === 'SUSPENDED') {
    throw new Error(`Account is ${account.status}`)
  }

  // 登录平台
  await callPlatformAPI(account.platform, 'login', {
    account,
    session,
    activity: null,
    payload: {}
  })

  // 更新session状态为ACTIVE
  await db.update(schema.sessions)
    .set({
      status: 'ACTIVE',
      startTime: now,
      updatedAt: now
    })
    .where(eq(schema.sessions.id, session.id))

  // 创建该session的活动记录
  const metadata = session.metadata ? JSON.parse(session.metadata) : {}
  const plannedActivities = metadata.plannedActivities || 3
  const sessionDuration = session.plannedDuration || 60 // 分钟
  const activitiesToCreate = []
  const activityTypes = ['BROWSE', 'LIKE', 'COMMENT', 'POST', 'SHARE']

  for (let i = 0; i < plannedActivities; i++) {
    const intervalMinutes = (i + 1) * (sessionDuration / plannedActivities)
    const scheduledTime = new Date(now.getTime() + intervalMinutes * 60 * 1000)
    const activityType = activityTypes[Math.floor(Math.random() * activityTypes.length)]

    activitiesToCreate.push({
      sessionId: session.id,
      accountId: account.id,
      activityType,
      targetUrl: `https://example.com/post/${Math.random().toString(36).substr(2, 9)}`,
      targetId: `post_${Math.random().toString(36).substr(2, 9)}`,
      content: activityType === 'COMMENT' || activityType === 'POST'
        ? `[AI Generated] ${activityType} content`
        : null,
      status: 'PENDING',
      success: false,
      scheduledAt: scheduledTime,
      executedAt: null,
      retryCount: 0,
      maxRetries: 3,
      createdAt: new Date(),
      updatedAt: new Date()
    })
  }

  if (activitiesToCreate.length > 0) {
    await db.insert(schema.sessionActivities).values(activitiesToCreate)
  }

  await log('INFO', 'WORKER', `Session ${session.id} started, created ${activitiesToCreate.length} activities`)
}

// 执行 Activity
async function executeActivity(activity) {
  const now = new Date()

  await log('INFO', 'WORKER', `Executing activity ${activity.id}: ${activity.activityType}`, {
    activity_id: activity.id,
    session_id: activity.sessionId
  })

  // 更新Activity状态为RUNNING
  await db.update(schema.sessionActivities)
    .set({ status: 'RUNNING', updatedAt: now })
    .where(eq(schema.sessionActivities.id, activity.id))

  try {
    const account = await db.query.socialAccounts.findFirst({
      where: eq(schema.socialAccounts.id, activity.accountId)
    })

    if (!account) {
      throw new Error('Account not found')
    }

    // 获取活动所属的session
    const session = await db.query.sessions.findFirst({
      where: eq(schema.sessions.id, activity.sessionId)
    })

    // 调用平台API执行活动
    const result = await callPlatformAPI(account.platform, activity.activityType.toLowerCase(), {
      account,
      session,
      activity,
      payload: {}
    })

    // 更新活动状态
    await db.update(schema.sessionActivities)
      .set({
        status: 'COMPLETED',
        success: true,
        executedAt: now,
        responseData: JSON.stringify(result),
        updatedAt: now
      })
      .where(eq(schema.sessionActivities.id, activity.id))

    await log('INFO', 'WORKER', `Activity ${activity.id} completed successfully`)
  } catch (error) {
    const errorMessage = error.message
    const newRetryCount = activity.retryCount + 1

    await log('ERROR', 'WORKER', `Activity ${activity.id} failed: ${errorMessage}`, {
      activity_id: activity.id,
      retry_count: newRetryCount,
      max_retries: activity.maxRetries
    })

    if (newRetryCount < activity.maxRetries) {
      // 可以重试
      const retryDelay = Math.min(Math.pow(2, newRetryCount) * 60, 3600) // 指数退避，最多1小时
      const newScheduledAt = new Date(now.getTime() + retryDelay * 1000)

      await db.update(schema.sessionActivities)
        .set({
          status: 'PENDING',
          retryCount: newRetryCount,
          scheduledAt: newScheduledAt,
          errorMessage: errorMessage,
          updatedAt: now
        })
        .where(eq(schema.sessionActivities.id, activity.id))

      await log('INFO', 'WORKER', `Activity ${activity.id} queued for retry ${newRetryCount}/${activity.maxRetries}`)
    } else {
      // 达到最大重试次数
      await db.update(schema.sessionActivities)
        .set({
          status: 'FAILED',
          success: false,
          retryCount: newRetryCount,
          errorMessage: errorMessage,
          executedAt: now,
          updatedAt: now
        })
        .where(eq(schema.sessionActivities.id, activity.id))

      await log('ERROR', 'WORKER', `Activity ${activity.id} permanently failed after ${newRetryCount} retries`)
    }
  }
}

// 结束 Session
async function endSession(session) {
  const now = new Date()

  await log('INFO', 'WORKER', `Ending session ${session.id}`, {
    session_id: session.id,
    account_id: session.accountId
  })

  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, session.accountId)
  })

  if (!account) {
    throw new Error('Account not found')
  }

  // 登出平台
  await callPlatformAPI(account.platform, 'logout', {
    account,
    session,
    activity: null,
    payload: {}
  })

  // 计算实际持续时间
  const actualDuration = Math.floor((now.getTime() - new Date(session.startTime).getTime()) / (60 * 1000))

  // 更新session状态为COMPLETED
  await db.update(schema.sessions)
    .set({
      status: 'COMPLETED',
      endTime: now,
      actualDuration,
      updatedAt: now
    })
    .where(eq(schema.sessions.id, session.id))

  await log('INFO', 'WORKER', `Session ${session.id} completed, duration: ${actualDuration} minutes`)
}

// 主处理循环
async function processWork() {
  const now = new Date()

  // 1. 检查并执行自动规划
  await checkAndRunAutoPlanning()

  // 2. 查找待启动的Sessions
  const pendingSessions = await db.query.sessions.findMany({
    where: and(
      eq(schema.sessions.status, 'PENDING'),
      lte(schema.sessions.startTime, now)
    ),
    limit: 5
  })

  for (const session of pendingSessions) {
    try {
      await startSession(session)
    } catch (error) {
      console.error(`Error starting session ${session.id}:`, error)
      await db.update(schema.sessions)
        .set({
          status: 'FAILED',
          errorMessage: error.message,
          updatedAt: now
        })
        .where(eq(schema.sessions.id, session.id))
    }
  }

  // 3. 查找待执行的Activities
  const pendingActivities = await db.query.sessionActivities.findMany({
    where: and(
      eq(schema.sessionActivities.status, 'PENDING'),
      lte(schema.sessionActivities.scheduledAt, now)
    ),
    limit: 10
  })

  for (const activity of pendingActivities) {
    try {
      await executeActivity(activity)
    } catch (error) {
      console.error(`Error executing activity ${activity.id}:`, error)
    }
  }

  // 4. 查找应该结束的Sessions
  const activeSessions = await db.query.sessions.findMany({
    where: eq(schema.sessions.status, 'ACTIVE')
  })

  for (const session of activeSessions) {
    const sessionStartTime = new Date(session.startTime).getTime()
    const plannedEndTime = sessionStartTime + (session.plannedDuration * 60 * 1000)

    if (now.getTime() >= plannedEndTime) {
      try {
        await endSession(session)
      } catch (error) {
        console.error(`Error ending session ${session.id}:`, error)
        await db.update(schema.sessions)
          .set({
            status: 'FAILED',
            errorMessage: error.message,
            updatedAt: now
          })
          .where(eq(schema.sessions.id, session.id))
      }
    }
  }
}

// Telegram long polling 处理
async function processTelegramPolling() {
  try {
    // 获取当前offset
    const config = await db.query.alertConfig.findFirst({
      where: eq(schema.alertConfig.id, 1)
    })

    // 如果未启用或没有配置token，跳过
    if (!config || !config.enabled || !config.telegramBotToken) {
      return
    }

    const currentOffset = config.telegramUpdateOffset || 0

    // 处理Telegram更新
    const { updates, newOffset } = await processTelegramUpdates(currentOffset)

    // 保存新的offset
    if (newOffset > currentOffset) {
      await db.update(schema.alertConfig)
        .set({ telegramUpdateOffset: newOffset })
        .where(eq(schema.alertConfig.id, 1))
    }

    // 处理每个callback_query
    const processedCount = updates.length
    for (const update of updates) {
      if (update.callback_query) {
        const callbackData = update.callback_query.data
        const messageId = update.callback_query.message?.message_id

        if (!callbackData || !messageId) continue

        // 解析callback_data: approve_123 or reject_123
        const match = callbackData.match(/^(approve|reject)_(\d+)$/)
        if (!match) continue

        const action = match[1] // approve or reject
        const confirmationId = parseInt(match[2])

        // 查找确认记录
        const confirmation = await db.query.pendingConfirmations.findFirst({
          where: eq(schema.pendingConfirmations.id, confirmationId)
        })

        if (!confirmation || confirmation.status !== 'PENDING') continue

        // 更新状态
        const newStatus = action === 'approve' ? 'APPROVED' : 'REJECTED'
        await db.update(schema.pendingConfirmations)
          .set({
            status: newStatus,
            approvedBy: 'telegram',
            approvedAt: new Date(),
            updatedAt: new Date()
          })
          .where(eq(schema.pendingConfirmations.id, confirmationId))

        // 更新Telegram消息
        const emoji = action === 'approve' ? '✅' : '❌'
        const updatedMessage = `${emoji} <b>${confirmation.title}</b>\n\n${confirmation.content}\n\n<b>Status:</b> ${newStatus} (via Telegram)\n\n<i>📡 From Co-munity Confirmation System</i>`
        await updateTelegramMessage(messageId, updatedMessage)

        // 调用Agent回调
        if (confirmation.callbackUrl) {
          try {
            const response = await fetch(confirmation.callbackUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                confirmation_id: confirmationId,
                status: newStatus,
                approved_by: 'telegram',
                approved_at: new Date().toISOString()
              }),
              signal: AbortSignal.timeout(5000)
            })

            if (!response.ok) {
              console.error(`[Telegram Polling] Callback failed with status ${response.status}`)
            }
          } catch (callbackError) {
            console.error('[Telegram Polling] Callback failed:', callbackError.message)
          }
        }

        await log('INFO', 'WORKER', `Telegram confirmation ${action}`, {
          confirmationId,
          status: newStatus
        })
      }
    }

    if (processedCount > 0) {
      console.log(`[Telegram Polling] Processed ${processedCount} updates`)
    }
  } catch (error) {
    console.error('[Telegram Polling] Error:', error)
    await log('ERROR', 'WORKER', 'Telegram polling error', { error: error.message })
  }
}

// 定期执行
const POLL_INTERVAL = 2000 // 每2秒检查一次
const TELEGRAM_POLL_INTERVAL = 10000 // 每10秒检查Telegram更新
console.log(`⏱️  Worker polling interval: ${POLL_INTERVAL}ms`)
console.log(`📱 Telegram polling interval: ${TELEGRAM_POLL_INTERVAL}ms`)
console.log('✅ Worker started successfully\n')

setInterval(async () => {
  try {
    await processWork()
  } catch (error) {
    console.error('Worker error:', error)
    await log('ERROR', 'WORKER', 'Worker error', { error: error.message })
  }
}, POLL_INTERVAL)

// Telegram polling 定时器
setInterval(async () => {
  try {
    await processTelegramPolling()
  } catch (error) {
    console.error('Telegram polling error:', error)
    await log('ERROR', 'WORKER', 'Telegram polling error', { error: error.message })
  }
}, TELEGRAM_POLL_INTERVAL)

// 优雅关闭
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down worker...')
  sqlite.close()
  process.exit(0)
})

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down worker...')
  sqlite.close()
  process.exit(0)
})
