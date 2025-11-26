import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'
import { processTelegramUpdates, updateTelegramMessage } from '~/server/utils/telegram'

/**
 * Telegram长轮询处理
 * 此端点应该由客户端定期调用或通过Worker处理
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()

  try {
    // 获取当前offset
    const config = await db.query.alertConfig.findFirst({
      where: eq(schema.alertConfig.id, 1)
    })

    const currentOffset = config?.telegramUpdateOffset || 0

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
            await $fetch(confirmation.callbackUrl, {
              method: 'POST',
              body: {
                confirmation_id: confirmationId,
                status: newStatus,
                approved_by: 'telegram',
                approved_at: new Date().toISOString()
              },
              timeout: 5000
            })
          } catch (callbackError: any) {
            console.error('[Confirmation] Callback failed:', callbackError.message)
          }
        }
      }
    }

    return {
      success: true,
      data: {
        processed_count: processedCount,
        new_offset: newOffset
      }
    }
  } catch (error: any) {
    console.error('Telegram polling error:', error)
    throw createError({
      statusCode: 500,
      message: 'Failed to process Telegram updates'
    })
  }
})
