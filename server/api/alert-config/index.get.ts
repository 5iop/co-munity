import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

/**
 * 获取告警配置
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()

  try {
    let config = await db.query.alertConfig.findFirst({
      where: eq(schema.alertConfig.id, 1)
    })

    // 如果配置不存在，创建默认配置
    if (!config) {
      const [newConfig] = await db.insert(schema.alertConfig).values({
        id: 1,
        enabled: false,
        socks5Enabled: false,
        alertLevels: JSON.stringify(['WARNING', 'ERROR', 'CRITICAL'])
      }).returning()
      config = newConfig
    }

    return {
      success: true,
      data: config
    }
  } catch (error: any) {
    console.error('Get alert config error:', error)
    throw createError({
      statusCode: 500,
      message: 'Failed to fetch alert config'
    })
  }
})
