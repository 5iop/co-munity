import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = Number(getRouterParam(event, 'id'))

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Invalid activity ID'
    })
  }

  // 查询activity
  const activity = await db.query.sessionActivities.findFirst({
    where: eq(schema.sessionActivities.id, id)
  })

  if (!activity) {
    throw createError({
      statusCode: 404,
      message: 'Activity not found'
    })
  }

  // 获取关联的账号和session信息
  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, activity.accountId)
  })

  const session = await db.query.sessions.findFirst({
    where: eq(schema.sessions.id, activity.sessionId)
  })

  return {
    success: true,
    data: {
      ...activity,
      account,
      session
    }
  }
})
