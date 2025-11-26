/**
 * Ping API - 服务端向Agent发送ping请求，检查链路畅通
 *
 * Request body:
 * {
 *   "platform": "co-facebook" | "co-twitter" | "co-reddit" | "co-telegram",
 *   "account_id": number (optional)
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "platform": string,
 *     "endpoint": string,
 *     "status": "reachable" | "unreachable",
 *     "latency": number (milliseconds),
 *     "timestamp": string
 *   }
 * }
 */

import { readFileSync } from 'fs'
import { join } from 'path'
import yaml from 'js-yaml'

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
  const { platform, account_id } = body

  if (!platform) {
    throw createError({
      statusCode: 400,
      message: 'Platform is required'
    })
  }

  // 获取平台配置
  const platforms = loadPlatformsConfig()
  const platformConfig = platforms.find((p: any) => p.value === platform)

  if (!platformConfig) {
    throw createError({
      statusCode: 404,
      message: `Platform ${platform} not found`
    })
  }

  const endpoint = platformConfig.endpoint
  const startTime = Date.now()

  try {
    // 尝试向agent发送ping请求
    const response = await $fetch(`${endpoint}/ping`, {
      method: 'POST',
      body: {
        source: 'co-munity-server',
        timestamp: new Date().toISOString(),
        account_id
      },
      timeout: 5000 // 5秒超时
    })

    const latency = Date.now() - startTime

    return {
      success: true,
      data: {
        platform,
        endpoint,
        status: 'reachable',
        latency,
        timestamp: new Date().toISOString(),
        response
      }
    }
  } catch (error: any) {
    const latency = Date.now() - startTime

    return {
      success: false,
      data: {
        platform,
        endpoint,
        status: 'unreachable',
        latency,
        timestamp: new Date().toISOString(),
        error: error.message || 'Connection failed'
      }
    }
  }
})
