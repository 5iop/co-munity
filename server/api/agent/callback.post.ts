/**
 * Callback API - 接收Agent完成任务后的回调
 *
 * Request body:
 * {
 *   "task_id": string,
 *   "platform": string,
 *   "account_id": number,
 *   "session_id": number (optional),
 *   "activity_id": number (optional),
 *   "status": "success" | "failed" | "partial",
 *   "result": object,
 *   "error": string (optional),
 *   "timestamp": string
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "received": true,
 *     "activity_updated": boolean
 *   }
 * }
 */

import { getDatabase, schema, logSystem } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { task_id, platform, account_id, session_id, activity_id, status, result, error, timestamp } = body

  if (!task_id || !platform || !account_id || !status) {
    throw createError({
      statusCode: 400,
      message: 'task_id, platform, account_id, and status are required'
    })
  }

  const db = getDatabase()
  let activityUpdated = false

  // 如果有activity_id，更新activity状态
  if (activity_id) {
    try {
      const activity = await db.query.sessionActivities.findFirst({
        where: eq(schema.sessionActivities.id, activity_id)
      })

      if (activity) {
        await db.update(schema.sessionActivities)
          .set({
            status: status === 'success' ? 'COMPLETED' : 'FAILED',
            success: status === 'success',
            errorMessage: error || null,
            executedAt: new Date(),
            responseData: JSON.stringify(result),
            updatedAt: new Date()
          })
          .where(eq(schema.sessionActivities.id, activity_id))

        activityUpdated = true
      }
    } catch (err) {
      console.error('Failed to update activity:', err)
    }
  }

  // 记录回调日志
  await logSystem(
    status === 'success' ? 'INFO' : 'ERROR',
    'AGENT',
    `Received callback from ${platform} - Task ${task_id}: ${status}`,
    {
      task_id,
      platform,
      account_id,
      session_id,
      activity_id,
      status,
      result: result ? JSON.stringify(result).substring(0, 500) : null, // 截断长结果
      error,
      agent_timestamp: timestamp,
      latency: timestamp ? Date.now() - new Date(timestamp).getTime() : null
    }
  )

  return {
    success: true,
    data: {
      received: true,
      activity_updated: activityUpdated,
      server_timestamp: new Date().toISOString()
    }
  }
})
