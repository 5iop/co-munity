import { getDatabase, schema, logSystem, getPlanningConfig, updatePlanningConfig } from '~/server/database/db'
import { eq } from 'drizzle-orm'
import { generateSessionPlan } from '~/server/utils/planning'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)
  const { account_id, start_date, end_date } = body

  const config = await getPlanningConfig()
  if (!config) {
    throw createError({
      statusCode: 500,
      message: 'Planning config not initialized'
    })
  }

  const now = new Date()

  // 如果指定了单个账号，使用新的规划逻辑
  if (account_id) {
    try {
      const startDate = start_date ? new Date(start_date) : undefined
      const endDate = end_date ? new Date(end_date) : new Date(now.getTime() + config.planningWindowDays * 24 * 60 * 60 * 1000)

      const result = await generateSessionPlan({
        accountId: Number(account_id),
        startDate,
        endDate,
        previewOnly: false
      })

      await logSystem('INFO', 'PLANNING', `Single account planning completed, created ${result.newCount} sessions`, {
        accountId: account_id,
        sessionCount: result.newCount,
        existingCount: result.existingCount
      })

      return {
        success: true,
        data: {
          sessionCount: result.newCount,
          existingCount: result.existingCount,
          planned_messages: result.newCount, // 为了兼容旧UI
          accounts_processed: 1
        }
      }
    } catch (error: any) {
      throw createError({
        statusCode: 500,
        message: error.message || 'Planning failed'
      })
    }
  }

  // 批量规划所有活跃账号（使用新逻辑）
  const accounts = await db.query.socialAccounts.findMany({
    where: eq(schema.socialAccounts.isActive, true)
  })

  let totalPlanned = 0
  const windowEndTime = new Date(now.getTime() + config.planningWindowDays * 24 * 60 * 60 * 1000)

  for (const account of accounts) {
    const plannedUntil = account.plannedUntil ? new Date(account.plannedUntil) : now

    // 如果已经规划到窗口结束时间，跳过
    if (plannedUntil >= windowEndTime) {
      continue
    }

    try {
      const result = await generateSessionPlan({
        accountId: account.id,
        startDate: plannedUntil,
        endDate: windowEndTime,
        previewOnly: false
      })

      totalPlanned += result.newCount
    } catch (error) {
      console.error(`Failed to plan for account ${account.id}:`, error)
      // 继续处理其他账号
    }
  }

  // 更新最后一次规划运行时间
  await updatePlanningConfig({ lastPlanningRun: now })

  await logSystem('INFO', 'PLANNING', `Batch planning completed, created ${totalPlanned} sessions`, {
    totalPlanned,
    accountsProcessed: accounts.length,
    windowEndTime: windowEndTime.toISOString()
  })

  return {
    success: true,
    data: {
      planned_messages: totalPlanned,
      sessionCount: totalPlanned,
      accounts_processed: accounts.length,
      window_end_time: windowEndTime.toISOString()
    }
  }
})
