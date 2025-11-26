import { getDatabase, schema } from '~/server/database/db'
import { eq, sql, and, desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  // 构建查询条件
  const conditions = []

  if (query.session_id) {
    conditions.push(eq(schema.sessionActivities.sessionId, Number(query.session_id)))
  }

  if (query.account_id) {
    conditions.push(eq(schema.sessionActivities.accountId, Number(query.account_id)))
  }

  if (query.activity_type) {
    conditions.push(eq(schema.sessionActivities.activityType, query.activity_type as string))
  }

  if (query.success !== undefined) {
    conditions.push(eq(schema.sessionActivities.success, query.success === 'true'))
  }

  // 分页参数
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 20
  const offset = (page - 1) * limit

  // 查询数据（带关联账号和session信息）
  const activitiesQuery = db.select({
    id: schema.sessionActivities.id,
    sessionId: schema.sessionActivities.sessionId,
    accountId: schema.sessionActivities.accountId,
    activityType: schema.sessionActivities.activityType,
    targetUrl: schema.sessionActivities.targetUrl,
    targetId: schema.sessionActivities.targetId,
    content: schema.sessionActivities.content,
    success: schema.sessionActivities.success,
    errorMessage: schema.sessionActivities.errorMessage,
    executedAt: schema.sessionActivities.executedAt,
    responseData: schema.sessionActivities.responseData,
    metadata: schema.sessionActivities.metadata,
    createdAt: schema.sessionActivities.createdAt,
    updatedAt: schema.sessionActivities.updatedAt,
    username: schema.socialAccounts.username,
    session_start_time: schema.sessions.startTime,
    session_status: schema.sessions.status
  })
    .from(schema.sessionActivities)
    .leftJoin(schema.socialAccounts, eq(schema.sessionActivities.accountId, schema.socialAccounts.id))
    .leftJoin(schema.sessions, eq(schema.sessionActivities.sessionId, schema.sessions.id))
    .limit(limit)
    .offset(offset)
    .orderBy(desc(schema.sessionActivities.createdAt))

  if (conditions.length > 0) {
    activitiesQuery.where(and(...conditions))
  }

  const activities = await activitiesQuery

  // 获取总数
  const countQuery = db.select({ count: sql<number>`count(*)` })
    .from(schema.sessionActivities)

  if (conditions.length > 0) {
    countQuery.where(and(...conditions))
  }

  const [{ count: total }] = await countQuery

  return {
    data: activities,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  }
})
