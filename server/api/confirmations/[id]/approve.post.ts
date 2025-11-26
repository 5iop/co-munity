import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'
import { updateTelegramMessage } from '~/server/utils/telegram'

/**
 * 批准确认请求
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = parseInt(event.context.params?.id || '0')

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Invalid confirmation ID'
    })
  }

  try {
    // 查找确认记录
    const confirmation = await db.query.pendingConfirmations.findFirst({
      where: eq(schema.pendingConfirmations.id, id)
    })

    if (!confirmation) {
      throw createError({
        statusCode: 404,
        message: 'Confirmation not found'
      })
    }

    if (confirmation.status !== 'PENDING') {
      throw createError({
        statusCode: 400,
        message: `Cannot approve confirmation with status: ${confirmation.status}`
      })
    }

    // 更新状态
    await db.update(schema.pendingConfirmations)
      .set({
        status: 'APPROVED',
        approvedBy: 'web',
        approvedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(schema.pendingConfirmations.id, id))

    // 更新Telegram消息（移除按钮）
    if (confirmation.telegramMessageId) {
      const updatedMessage = `✅ <b>${confirmation.title}</b>\n\n${confirmation.content}\n\n<b>Status:</b> APPROVED (via Web)\n\n<i>📡 From Co-munity Confirmation System</i>`
      await updateTelegramMessage(confirmation.telegramMessageId, updatedMessage)
    }

    // 调用Agent回调
    if (confirmation.callbackUrl) {
      try {
        await $fetch(confirmation.callbackUrl, {
          method: 'POST',
          body: {
            confirmation_id: id,
            status: 'APPROVED',
            approved_by: 'web',
            approved_at: new Date().toISOString()
          },
          timeout: 5000
        })
      } catch (callbackError: any) {
        console.error('[Confirmation] Callback failed:', callbackError.message)
      }
    }

    return {
      success: true,
      data: {
        confirmation_id: id,
        status: 'APPROVED',
        approved_by: 'web'
      }
    }
  } catch (error: any) {
    console.error('Approve confirmation error:', error)
    throw createError({
      statusCode: error.statusCode || 500,
      message: error.message || 'Failed to approve confirmation'
    })
  }
})
