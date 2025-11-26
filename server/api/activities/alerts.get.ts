import { getDatabase, schema } from '~/server/database/db'
import { eq, and, desc, or } from 'drizzle-orm'

/**
 * 获取告警活动列表
 *
 * 查询WARNING、ERROR、CRITICAL级别的活动
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  const page = parseInt(query.page as string) || 1
  const limit = parseInt(query.limit as string) || 20
  const level = query.level as string // 可选：过滤特定级别
  const accountId = query.accountId ? parseInt(query.accountId as string) : null

  const offset = (page - 1) * limit

  try {
    // 构建查询条件
    const conditions: any[] = [
      or(
        eq(schema.sessionActivities.level, 'WARNING'),
        eq(schema.sessionActivities.level, 'ERROR'),
        eq(schema.sessionActivities.level, 'CRITICAL')
      )
    ]

    // 如果指定了level，过滤特定级别
    if (level && ['WARNING', 'ERROR', 'CRITICAL'].includes(level)) {
      conditions.length = 0 // 清空之前的条件
      conditions.push(eq(schema.sessionActivities.level, level))
    }

    // 如果指定了accountId，过滤特定账号
    if (accountId) {
      conditions.push(eq(schema.sessionActivities.accountId, accountId))
    }

    // 查询活动列表（带账号信息）
    const activities = await db.query.sessionActivities.findMany({
      where: and(...conditions),
      with: {
        account: true,
        session: true
      },
      orderBy: [desc(schema.sessionActivities.createdAt)],
      limit,
      offset
    })

    // 查询总数
    const totalResult = await db
      .select({ count: schema.sessionActivities.id })
      .from(schema.sessionActivities)
      .where(and(...conditions))

    const total = totalResult.length

    // 统计各级别数量
    const statsResult = await db
      .select({
        level: schema.sessionActivities.level,
        count: schema.sessionActivities.id
      })
      .from(schema.sessionActivities)
      .where(
        or(
          eq(schema.sessionActivities.level, 'WARNING'),
          eq(schema.sessionActivities.level, 'ERROR'),
          eq(schema.sessionActivities.level, 'CRITICAL')
        )
      )
      .groupBy(schema.sessionActivities.level)

    const stats = {
      WARNING: 0,
      ERROR: 0,
      CRITICAL: 0
    }

    statsResult.forEach((row: any) => {
      if (row.level in stats) {
        stats[row.level as keyof typeof stats] = row.count
      }
    })

    return {
      success: true,
      data: activities,
      pagination: {
        page,
        limit,
        total
      },
      stats
    }
  } catch (error: any) {
    console.error('Get alerts error:', error)
    throw createError({
      statusCode: 500,
      message: 'Failed to fetch alerts'
    })
  }
})
