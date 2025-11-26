import { getDatabase, schema } from '~/server/database/db'
import { eq, desc, or, and, lt } from 'drizzle-orm'

/**
 * 获取待确认列表
 *
 * Query params:
 * - status: PENDING | APPROVED | REJECTED | EXPIRED (optional)
 * - page: number (default 1)
 * - limit: number (default 20)
 */
export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  const status = query.status as string
  const page = parseInt(query.page as string) || 1
  const limit = parseInt(query.limit as string) || 20
  const offset = (page - 1) * limit

  try {
    // 构建查询条件
    const conditions: any[] = []

    if (status && ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'].includes(status)) {
      conditions.push(eq(schema.pendingConfirmations.status, status))
    }

    // 查询确认列表
    const confirmations = await db.query.pendingConfirmations.findMany({
      where: conditions.length > 0 ? and(...conditions) : undefined,
      orderBy: [desc(schema.pendingConfirmations.createdAt)],
      limit,
      offset
    })

    // 查询总数
    const totalResult = await db
      .select({ count: schema.pendingConfirmations.id })
      .from(schema.pendingConfirmations)
      .where(conditions.length > 0 ? and(...conditions) : undefined)

    const total = totalResult.length

    // 检查过期的PENDING记录
    const now = new Date()
    const expiredConfirmations = confirmations.filter(
      c => c.status === 'PENDING' && c.expiresAt && new Date(c.expiresAt) < now
    )

    // 自动标记过期
    for (const expired of expiredConfirmations) {
      await db.update(schema.pendingConfirmations)
        .set({ status: 'EXPIRED', updatedAt: new Date() })
        .where(eq(schema.pendingConfirmations.id, expired.id))
      expired.status = 'EXPIRED'
    }

    return {
      success: true,
      data: confirmations,
      pagination: {
        page,
        limit,
        total
      }
    }
  } catch (error: any) {
    console.error('Get confirmations error:', error)
    throw createError({
      statusCode: 500,
      message: 'Failed to fetch confirmations'
    })
  }
})
