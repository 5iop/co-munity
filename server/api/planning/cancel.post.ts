/**
 * Planning Cancel API - 撤销账号规划
 *
 * 删除指定账号从现在开始的所有待执行会话
 * 如果遇到非 PENDING 状态的会话，停止删除
 *
 * Request Body:
 * {
 *   "account_id": 1
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "deletedCount": 5
 *   }
 * }
 */

import { getDatabase } from '~/server/database/db'
import * as schema from '~/server/database/schema'
import { eq, and, gte } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  if (!body.account_id) {
    throw createError({
      statusCode: 400,
      message: '缺少账号 ID'
    })
  }

  const db = getDatabase()

  try {
    // 查询该账号从现在开始的所有会话，按开始时间升序排列
    const now = new Date()
    const futureSessions = await db.query.sessions.findMany({
      where: and(
        eq(schema.sessions.accountId, body.account_id),
        gte(schema.sessions.startTime, now)
      ),
      orderBy: (sessions, { asc }) => [asc(sessions.startTime)]
    })

    let deletedCount = 0

    // 遍历会话，删除连续的 PENDING 会话
    for (const session of futureSessions) {
      if (session.status === 'PENDING') {
        // 删除该会话
        await db.delete(schema.sessions)
          .where(eq(schema.sessions.id, session.id))

        deletedCount++
      } else {
        // 遇到非 PENDING 状态，停止删除
        break
      }
    }

    // 如果删除了会话，更新账号的 plannedUntil 时间
    if (deletedCount > 0) {
      // 重新查询该账号未来的会话中最晚的那个
      const lastFutureSession = await db.query.sessions.findFirst({
        where: and(
          eq(schema.sessions.accountId, body.account_id),
          gte(schema.sessions.startTime, now)
        ),
        orderBy: (sessions, { desc }) => [desc(sessions.startTime)]
      })

      if (lastFutureSession) {
        // 计算结束时间：startTime + plannedDuration (分钟)
        const plannedUntil = new Date(lastFutureSession.startTime)
        plannedUntil.setMinutes(plannedUntil.getMinutes() + lastFutureSession.plannedDuration)

        await db.update(schema.socialAccounts)
          .set({ plannedUntil })
          .where(eq(schema.socialAccounts.id, body.account_id))
      } else {
        // 如果没有未来会话了，将 plannedUntil 设为 null
        await db.update(schema.socialAccounts)
          .set({ plannedUntil: null })
          .where(eq(schema.socialAccounts.id, body.account_id))
      }
    }

    return {
      success: true,
      data: {
        deletedCount
      }
    }
  } catch (error: any) {
    console.error('Cancel planning error:', error)
    throw createError({
      statusCode: 500,
      message: error.message || '撤销规划失败'
    })
  }
})
