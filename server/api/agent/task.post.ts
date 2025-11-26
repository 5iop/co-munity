/**
 * Task API - 向Agent下发任务
 *
 * Request body:
 * {
 *   "platform": "co-facebook" | "co-twitter" | "co-reddit" | "co-telegram",
 *   "account_id": number,
 *   "session_id": number,
 *   "activity_id": number,
 *   "task_type": "BROWSE" | "LIKE" | "COMMENT" | "POST" | "SHARE" | "FOLLOW",
 *   "task_data": object
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "task_id": string,
 *     "status": "dispatched" | "failed",
 *     "agent_response": object
 *   }
 * }
 */

import { readFileSync } from 'fs'
import { join } from 'path'
import yaml from 'js-yaml'
import { getDatabase, schema, logSystem } from '~/server/database/db'
import { eq } from 'drizzle-orm'

// 加载平台配置
function loadPlatformsConfig() {
  try {
    const configPath = join(process.cwd(), 'config/platforms.yaml')
    const fileContent = readFileSync(configPath, 'utf8')
    const config: any = yaml.load(fileContent)
    return config.enabled_platforms || []
  } catch (error) {
    console.error('Failed to load platforms config:', error)
    return []
  }
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { platform, account_id, session_id, activity_id, task_type, task_data } = body

  if (!platform || !account_id || !task_type) {
    throw createError({
      statusCode: 400,
      message: 'Platform, account_id, and task_type are required'
    })
  }

  const db = getDatabase()

  // 获取平台配置
  const platforms = loadPlatformsConfig()
  const platformConfig = platforms.find((p: any) => p.value === platform)

  if (!platformConfig) {
    throw createError({
      statusCode: 404,
      message: `Platform ${platform} not found`
    })
  }

  // 获取账号信息
  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, account_id)
  })

  if (!account) {
    throw createError({
      statusCode: 404,
      message: `Account ${account_id} not found`
    })
  }

  const endpoint = platformConfig.endpoint
  const taskId = `task_${Date.now()}_${account_id}_${activity_id || 'manual'}`

  try {
    // 向agent下发任务
    const response = await $fetch(`${endpoint}/task`, {
      method: 'POST',
      body: {
        task_id: taskId,
        account: {
          id: account.id,
          username: account.username,
          platform: account.platform
        },
        session_id,
        activity_id,
        task_type,
        task_data,
        callback_url: `${getRequestURL(event).origin}/api/agent/callback`,
        timestamp: new Date().toISOString()
      },
      timeout: 10000 // 10秒超时
    })

    // 记录任务下发日志
    await logSystem(
      'INFO',
      'AGENT',
      `Task dispatched to ${platform} (account: ${account_id}, type: ${task_type})`,
      {
        task_id: taskId,
        platform,
        account_id,
        session_id,
        activity_id,
        task_type,
        endpoint,
        response
      }
    )

    return {
      success: true,
      data: {
        task_id: taskId,
        status: 'dispatched',
        agent_response: response
      }
    }
  } catch (error: any) {
    // 记录任务下发失败日志
    await logSystem(
      'ERROR',
      'AGENT',
      `Task dispatch failed to ${platform} (account: ${account_id}, type: ${task_type})`,
      {
        task_id: taskId,
        platform,
        account_id,
        task_type,
        endpoint,
        error: error.message
      }
    )

    return {
      success: false,
      data: {
        task_id: taskId,
        status: 'failed',
        error: error.message || 'Task dispatch failed'
      }
    }
  }
})
