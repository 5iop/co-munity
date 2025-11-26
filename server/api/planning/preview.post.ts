import { generateSessionPlan } from '~/server/utils/planning'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { account_id, start_date, end_date } = body

  if (!account_id) {
    throw createError({
      statusCode: 400,
      message: 'Account ID is required'
    })
  }

  if (!start_date || !end_date) {
    throw createError({
      statusCode: 400,
      message: 'Start date and end date are required'
    })
  }

  try {
    const result = await generateSessionPlan({
      accountId: Number(account_id),
      startDate: new Date(start_date),
      endDate: new Date(end_date),
      previewOnly: true
    })

    // 处理会话列表，添加类型信息
    const sessionsList = result.sessions.map((session: any) => {
      const metadata = JSON.parse(session.metadata)
      // 使用秒数来保留精确时长
      const durationInSeconds = metadata.plannedDurationSeconds || session.plannedDuration * 60
      return {
        startTime: session.startTime,
        durationSeconds: durationInSeconds,
        duration: session.plannedDuration,
        type: metadata.isShortSession ? 'short' : 'long',
        activityType: metadata.activityType
      }
    })

    // 按开始时间排序
    sessionsList.sort((a: any, b: any) => {
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    })

    return {
      success: true,
      data: {
        sessionCount: result.newCount,
        existingCount: result.existingCount,
        timeRange: `${start_date} 至 ${end_date}`,
        sessions: sessionsList
      }
    }
  } catch (error: any) {
    throw createError({
      statusCode: 500,
      message: error.message || 'Preview failed'
    })
  }
})
