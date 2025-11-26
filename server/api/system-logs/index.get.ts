import { getDatabase, schema } from '~/server/database/db'
import { and, gte, lte, desc, eq, count } from 'drizzle-orm'

/**
 * 获取系统日志
 *
 * Query params:
 * - startDate: ISO date string (optional)
 * - endDate: ISO date string (optional)
 * - level: INFO | WARN | ERROR (optional)
 * - category: JOB | API | WORKER | SYSTEM (optional)
 * - limit: number (default 50)
 * - offset: number (default 0)
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  const startDate = query.startDate as string
  const endDate = query.endDate as string
  const level = query.level as string
  const category = query.category as string
  const limit = parseInt(query.limit as string) || 50
  const offset = parseInt(query.offset as string) || 0

  try {
    // 构建查询条件
    const conditions: any[] = []

    if (startDate) {
      conditions.push(gte(schema.systemLogs.createdAt, new Date(startDate)))
    }

    if (endDate) {
      const endDateTime = new Date(endDate)
      // 设置为当天的23:59:59
      endDateTime.setHours(23, 59, 59, 999)
      conditions.push(lte(schema.systemLogs.createdAt, endDateTime))
    }

    if (level && ['INFO', 'WARN', 'ERROR'].includes(level)) {
      conditions.push(eq(schema.systemLogs.level, level))
    }

    if (category && ['JOB', 'API', 'WORKER', 'SYSTEM'].includes(category)) {
      conditions.push(eq(schema.systemLogs.category, category))
    }

    // 查询日志
    const logs = await db.query.systemLogs.findMany({
      where: conditions.length > 0 ? and(...conditions) : undefined,
      orderBy: [desc(schema.systemLogs.createdAt)],
      limit,
      offset
    })

    // 查询总数（用于判断是否还有更多数据）
    const totalResult = await db
      .select({ count: count() })
      .from(schema.systemLogs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)

    const total = totalResult[0]?.count || 0

    return {
      success: true,
      data: logs,
      pagination: {
        offset,
        limit,
        total,
        hasMore: offset + logs.length < total
      }
    }
  } catch (error: any) {
    console.error('Get system logs error:', error)
    throw createError({
      statusCode: 500,
      message: 'Failed to fetch system logs'
    })
  }
})
