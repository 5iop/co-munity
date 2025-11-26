import { getDatabase, schema } from '~/server/database/db'
import { sendConfirmationRequest } from '~/server/utils/telegram'
import { eq } from 'drizzle-orm'

/**
 * Agent请求确认
 *
 * Request body:
 * {
 *   "agent_platform": "co-facebook" | "co-twitter" | ...,
 *   "account_id": number (optional),
 *   "message_type": "task" | "alert" | "approval",
 *   "title": string,
 *   "content": string,
 *   "callback_url": string,
 *   "expires_in_minutes": number (optional, default 60),
 *   "metadata": object (optional)
 * }
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)

  const {
    agent_platform,
    account_id,
    message_type,
    title,
    content,
    callback_url,
    expires_in_minutes = 60,
    metadata
  } = body

  // 验证必填字段
  if (!agent_platform || !message_type || !title || !content) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields: agent_platform, message_type, title, content'
    })
  }

  try {
    // 计算过期时间
    const expiresAt = new Date(Date.now() + expires_in_minutes * 60 * 1000)

    // 创建待确认记录
    const [confirmation] = await db.insert(schema.pendingConfirmations).values({
      agentPlatform: agent_platform,
      accountId: account_id || null,
      messageType: message_type,
      title,
      content,
      status: 'PENDING',
      callbackUrl: callback_url || null,
      expiresAt,
      metadata: metadata ? JSON.stringify(metadata) : null
    }).returning()

    // 发送Telegram消息
    const telegramResult = await sendConfirmationRequest(confirmation.id, title, content)

    if (telegramResult.success && telegramResult.messageId) {
      // 更新Telegram消息ID
      await db.update(schema.pendingConfirmations)
        .set({ telegramMessageId: telegramResult.messageId })
        .where(eq(schema.pendingConfirmations.id, confirmation.id))
    }

    return {
      success: true,
      data: {
        confirmation_id: confirmation.id,
        status: 'PENDING',
        expires_at: expiresAt,
        telegram_sent: telegramResult.success
      }
    }
  } catch (error: any) {
    console.error('Create confirmation error:', error)
    throw createError({
      statusCode: 500,
      message: 'Failed to create confirmation request'
    })
  }
})
