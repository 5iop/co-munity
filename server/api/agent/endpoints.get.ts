/**
 * Endpoints API - 获取所有平台的HTTP端点配置
 *
 * Response:
 * {
 *   "success": true,
 *   "data": [
 *     {
 *       "platform": "co-facebook",
 *       "label": "Facebook",
 *       "endpoint": "http://co-facebook:8080"
 *     },
 *     ...
 *   ]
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

export default defineEventHandler(() => {
  const platforms = loadPlatformsConfig()

  const endpoints = platforms.map((p: any) => ({
    platform: p.value,
    label: p.label,
    endpoint: p.endpoint
  }))

  return {
    success: true,
    data: endpoints
  }
})
