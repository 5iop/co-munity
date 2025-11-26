/**
 * Pong API - 接收Agent发来的pong响应或主动的健康检查
 *
 * Request body:
 * {
 *   "platform": "co-facebook" | "co-twitter" | "co-reddit" | "co-telegram",
 *   "account_id": number (optional),
 *   "status": "healthy" | "busy" | "error",
 *   "message": string (optional),
 *   "timestamp": string
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "received": true,
 *     "server_timestamp": string
 *   }
 * }
 */

import { getDatabase, schema, logSystem } from '~/server/database/db'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { platform, account_id, status, message, timestamp } = body

  if (!platform) {
    throw createError({
      statusCode: 400,
      message: 'Platform is required'
    })
  }

  // 记录pong日志
  await logSystem(
    'INFO',
    'AGENT',
    `Received pong from ${platform}${account_id ? ` (account: ${account_id})` : ''}`,
    {
      platform,
      account_id,
      status: status || 'healthy',
      message,
      agent_timestamp: timestamp,
      latency: timestamp ? Date.now() - new Date(timestamp).getTime() : null
    }
  )

  return {
    success: true,
    data: {
      received: true,
      server_timestamp: new Date().toISOString(),
      status: 'acknowledged'
    }
  }
})
