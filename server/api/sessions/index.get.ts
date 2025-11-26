import { getDatabase, schema } from '~/server/database/db'
import { eq, sql, and, desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  // 构建查询条件
  const conditions = []

  if (query.account_id) {
    conditions.push(eq(schema.sessions.accountId, Number(query.account_id)))
  }

  if (query.status) {
    conditions.push(eq(schema.sessions.status, query.status as string))
  }

  if (query.platform) {
    conditions.push(eq(schema.sessions.platform, query.platform as string))
  }

  // 分页参数
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 20
  const offset = (page - 1) * limit

  // 查询数据（带关联账号信息）
  const sessionsQuery = db.select({
    id: schema.sessions.id,
    accountId: schema.sessions.accountId,
    platform: schema.sessions.platform,
    startTime: schema.sessions.startTime,
    endTime: schema.sessions.endTime,
    plannedDuration: schema.sessions.plannedDuration,
    actualDuration: schema.sessions.actualDuration,
    status: schema.sessions.status,
    errorMessage: schema.sessions.errorMessage,
    metadata: schema.sessions.metadata,
    createdAt: schema.sessions.createdAt,
    updatedAt: schema.sessions.updatedAt,
    username: schema.socialAccounts.username
  })
    .from(schema.sessions)
    .leftJoin(schema.socialAccounts, eq(schema.sessions.accountId, schema.socialAccounts.id))
    .limit(limit)
    .offset(offset)
    .orderBy(desc(schema.sessions.startTime))

  if (conditions.length > 0) {
    sessionsQuery.where(and(...conditions))
  }

  const sessions = await sessionsQuery

  // 获取总数
  const countQuery = db.select({ count: sql<number>`count(*)` })
    .from(schema.sessions)

  if (conditions.length > 0) {
    countQuery.where(and(...conditions))
  }

  const [{ count: total }] = await countQuery

  return {
    data: sessions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  }
})
