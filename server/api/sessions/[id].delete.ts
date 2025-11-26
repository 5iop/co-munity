import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = parseInt(event.context.params?.id || '')

  if (isNaN(id)) {
    throw createError({
      statusCode: 400,
      message: 'Invalid session ID'
    })
  }

  // 获取现有session
  const existingSession = await db.query.sessions.findFirst({
    where: eq(schema.sessions.id, id)
  })

  if (!existingSession) {
    throw createError({
      statusCode: 404,
      message: 'Session not found'
    })
  }

  // 只允许删除待执行状态的session
  if (existingSession.status !== 'PENDING') {
    throw createError({
      statusCode: 400,
      message: '只能删除待执行状态的上线时间'
    })
  }

  // 删除session（相关的activities会通过外键级联删除）
  await db.delete(schema.sessions)
    .where(eq(schema.sessions.id, id))

  return {
    success: true,
    message: '上线时间已删除'
  }
})
