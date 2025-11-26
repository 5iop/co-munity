import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

/**
 * 更新告警配置
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)

  try {
    // 验证必要字段
    if (body.enabled && (!body.telegramBotToken || !body.telegramChatId)) {
      throw createError({
        statusCode: 400,
        message: 'Telegram bot token and chat ID are required when enabled'
      })
    }

    // 验证告警级别
    if (body.alertLevels) {
      const levels = JSON.parse(body.alertLevels)
      const validLevels = ['INFO', 'WARNING', 'ERROR', 'CRITICAL']
      for (const level of levels) {
        if (!validLevels.includes(level)) {
          throw createError({
            statusCode: 400,
            message: `Invalid alert level: ${level}`
          })
        }
      }
    }

    // 检查配置是否存在
    const existing = await db.query.alertConfig.findFirst({
      where: eq(schema.alertConfig.id, 1)
    })

    let config
    if (existing) {
      // 更新现有配置
      const [updated] = await db.update(schema.alertConfig)
        .set({
          enabled: body.enabled,
          telegramBotToken: body.telegramBotToken,
          telegramChatId: body.telegramChatId,
          socks5Enabled: body.socks5Enabled,
          socks5Host: body.socks5Host,
          socks5Port: body.socks5Port,
          socks5Username: body.socks5Username,
          socks5Password: body.socks5Password,
          alertLevels: body.alertLevels,
          updatedAt: new Date()
        })
        .where(eq(schema.alertConfig.id, 1))
        .returning()
      config = updated
    } else {
      // 创建新配置
      const [created] = await db.insert(schema.alertConfig)
        .values({
          id: 1,
          enabled: body.enabled,
          telegramBotToken: body.telegramBotToken,
          telegramChatId: body.telegramChatId,
          socks5Enabled: body.socks5Enabled,
          socks5Host: body.socks5Host,
          socks5Port: body.socks5Port,
          socks5Username: body.socks5Username,
          socks5Password: body.socks5Password,
          alertLevels: body.alertLevels
        })
        .returning()
      config = created
    }

    return {
      success: true,
      data: config
    }
  } catch (error: any) {
    console.error('Update alert config error:', error)
    throw createError({
      statusCode: error.statusCode || 500,
      message: error.message || 'Failed to update alert config'
    })
  }
})
