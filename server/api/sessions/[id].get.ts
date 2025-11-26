import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = Number(getRouterParam(event, 'id'))

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Invalid session ID'
    })
  }

  // 查询session，带关联的账号信息
  const session = await db.query.sessions.findFirst({
    where: eq(schema.sessions.id, id),
    with: {
      // Note: Need to define relations in schema for this to work
      // For now, we'll use a simple join query
    }
  })

  if (!session) {
    throw createError({
      statusCode: 404,
      message: 'Session not found'
    })
  }

  // 获取关联的账号信息
  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, session.accountId)
  })

  // 获取该session的所有活动
  const activities = await db.query.sessionActivities.findMany({
    where: eq(schema.sessionActivities.sessionId, id),
    orderBy: (activities, { asc }) => [asc(activities.createdAt)]
  })

  return {
    success: true,
    data: {
      ...session,
      account,
      activities
    }
  }
})
