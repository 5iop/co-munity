import { getDatabase, schema, logSystem, updatePlanningConfig } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)

  const updateData: any = {}

  if (body.planning_window_days !== undefined) {
    updateData.planningWindowDays = Number(body.planning_window_days)
  }

  if (body.auto_planning !== undefined) {
    updateData.autoPlanning = Boolean(body.auto_planning)
  }

  if (body.planning_interval_hours !== undefined) {
    updateData.planningIntervalHours = Number(body.planning_interval_hours)
  }

  if (Object.keys(updateData).length === 0) {
    throw createError({
      statusCode: 400,
      message: 'No fields to update'
    })
  }

  await updatePlanningConfig(updateData)

  const config = await db.query.planningConfig.findFirst({
    where: eq(schema.planningConfig.id, 1)
  })

  await logSystem('INFO', 'API', 'Planning config updated', body)

  return {
    success: true,
    data: config
  }
})
