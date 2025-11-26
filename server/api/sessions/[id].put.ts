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

  // 只允许修改待执行状态的session
  if (existingSession.status !== 'PENDING') {
    throw createError({
      statusCode: 400,
      message: '只能修改待执行状态的上线时间'
    })
  }

  const body = await readBody(event)

  // 验证并解析数据
  const updateData: any = {}

  if (body.start_time) {
    const startTime = new Date(body.start_time)
    if (isNaN(startTime.getTime())) {
      throw createError({
        statusCode: 400,
        message: 'Invalid start time'
      })
    }
    updateData.startTime = startTime
  }

  if (body.planned_duration !== undefined) {
    const duration = parseInt(body.planned_duration)
    if (isNaN(duration) || duration <= 0) {
      throw createError({
        statusCode: 400,
        message: 'Invalid planned duration'
      })
    }
    updateData.plannedDuration = duration
  }

  // 更新session
  await db.update(schema.sessions)
    .set(updateData)
    .where(eq(schema.sessions.id, id))

  // 返回更新后的session
  const updatedSession = await db.query.sessions.findFirst({
    where: eq(schema.sessions.id, id),
    with: {
      account: true
    }
  })

  return {
    success: true,
    data: updatedSession
  }
})
