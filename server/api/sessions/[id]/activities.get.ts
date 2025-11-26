import { getDatabase, schema } from '~/server/database/db'
import { eq, and, desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = Number(getRouterParam(event, 'id'))
  const query = getQuery(event)

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Invalid session ID'
    })
  }

  // 验证session是否存在
  const session = await db.query.sessions.findFirst({
    where: eq(schema.sessions.id, id)
  })

  if (!session) {
    throw createError({
      statusCode: 404,
      message: 'Session not found'
    })
  }

  // 构建查询条件
  const conditions = [eq(schema.sessionActivities.sessionId, id)]

  if (query.activity_type) {
    conditions.push(eq(schema.sessionActivities.activityType, query.activity_type as string))
  }

  if (query.success !== undefined) {
    conditions.push(eq(schema.sessionActivities.success, query.success === 'true'))
  }

  // 查询活动记录
  const activities = await db.query.sessionActivities.findMany({
    where: and(...conditions),
    orderBy: (activities, { asc }) => [asc(activities.createdAt)]
  })

  return {
    success: true,
    data: activities
  }
})
