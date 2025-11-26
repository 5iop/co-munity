import { getDatabase, schema, getPlanningConfig } from '~/server/database/db'
import { eq, sql } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()

  const config = await getPlanningConfig()

  if (!config) {
    throw createError({
      statusCode: 500,
      message: 'Planning config not initialized'
    })
  }

  // 获取所有账号的计划进度
  const accounts = await db.query.socialAccounts.findMany({
    columns: {
      id: true,
      username: true,
      activityType: true,
      plannedUntil: true,
      status: true
    }
  })

  // 计算每个账号距离计划窗口终点还有多久
  const now = new Date()
  const windowEndTime = new Date(now.getTime() + config.planningWindowDays * 24 * 60 * 60 * 1000)

  const accountsWithPlanning = accounts.map(account => {
    const plannedUntil = account.plannedUntil ? new Date(account.plannedUntil) : now
    const needsPlanning = plannedUntil < windowEndTime
    const plannedDays = Math.floor((plannedUntil.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))

    return {
      ...account,
      planned_until_formatted: account.plannedUntil ? new Date(account.plannedUntil).toISOString() : null,
      needs_planning: needsPlanning,
      planned_days: Math.max(0, plannedDays)
    }
  })

  return {
    data: {
      config: {
        planning_window_days: config.planningWindowDays,
        auto_planning: config.autoPlanning,
        last_planning_run: config.lastPlanningRun,
        planning_interval_hours: config.planningIntervalHours,
        last_planning_run_formatted: config.lastPlanningRun ? new Date(config.lastPlanningRun).toISOString() : null
      },
      accounts: accountsWithPlanning,
      current_time: now.toISOString(),
      window_end_time: windowEndTime.toISOString()
    }
  }
})
