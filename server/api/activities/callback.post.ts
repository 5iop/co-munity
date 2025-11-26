import { getDatabase, schema, logSystem } from '~/server/database/db'
import { eq, and } from 'drizzle-orm'

/**
 * Agent回调API
 *
 * 供各个agent在执行活动后调用，记录活动执行结果
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)

  const {
    sessionId,
    accountId,
    activityType,
    level = 'INFO',
    targetUrl,
    targetId,
    content,
    status,
    success = false,
    errorMessage,
    responseData,
    metadata
  } = body

  // 验证必填字段
  if (!sessionId || !accountId || !activityType || !status) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields: sessionId, accountId, activityType, status'
    })
  }

  // 验证status值
  const validStatuses = ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED']
  if (!validStatuses.includes(status)) {
    throw createError({
      statusCode: 400,
      message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
    })
  }

  // 验证level值
  const validLevels = ['INFO', 'WARNING', 'ERROR', 'CRITICAL']
  if (!validLevels.includes(level)) {
    throw createError({
      statusCode: 400,
      message: `Invalid level. Must be one of: ${validLevels.join(', ')}`
    })
  }

  try {
    // 验证session存在
    const session = await db.query.sessions.findFirst({
      where: eq(schema.sessions.id, sessionId)
    })

    if (!session) {
      throw createError({
        statusCode: 404,
        message: 'Session not found'
      })
    }

    // 验证账号存在
    const account = await db.query.socialAccounts.findFirst({
      where: eq(schema.socialAccounts.id, accountId)
    })

    if (!account) {
      throw createError({
        statusCode: 404,
        message: 'Account not found'
      })
    }

    // 创建活动记录
    const now = new Date()
    const activityData: any = {
      sessionId,
      accountId,
      activityType,
      level,
      targetUrl: targetUrl || null,
      targetId: targetId || null,
      content: content || null,
      status,
      success,
      errorMessage: errorMessage || null,
      executedAt: status === 'COMPLETED' || status === 'FAILED' ? now : null,
      responseData: responseData ? JSON.stringify(responseData) : null,
      metadata: metadata ? JSON.stringify(metadata) : null,
      retryCount: 0,
      maxRetries: 3,
      scheduledAt: now,
      createdAt: now,
      updatedAt: now
    }

    const [activity] = await db.insert(schema.sessionActivities)
      .values(activityData)
      .returning()

    // 记录系统日志
    await logSystem(
      level === 'CRITICAL' ? 'ERROR' : 'INFO',
      'ACTIVITY',
      `Activity ${activityType} ${status.toLowerCase()} for account ${account.username}`,
      {
        activityId: activity.id,
        sessionId,
        accountId,
        activityType,
        level,
        status,
        success
      }
    )

    // TODO: 如果level为CRITICAL，触发告警机制
    if (level === 'CRITICAL') {
      // 这里未来可以实现：
      // - 发送邮件通知
      // - 发送Webhook通知
      // - 发送Slack/Discord通知
      // - 触发监控告警
      console.warn(`[CRITICAL] Activity ${activityType} requires attention:`, {
        activityId: activity.id,
        account: account.username,
        errorMessage: errorMessage || 'No error message'
      })
    }

    return {
      success: true,
      data: {
        activityId: activity.id,
        status: activity.status,
        level: activity.level
      }
    }
  } catch (error: any) {
    console.error('Activity callback error:', error)
    throw createError({
      statusCode: error.statusCode || 500,
      message: error.message || 'Failed to record activity'
    })
  }
})
