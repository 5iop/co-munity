/**
 * Platforms YAML Config API - 获取平台配置文件内容
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "content": "yaml content..."
 *   }
 * }
 */

import { readFileSync } from 'fs'
import { join } from 'path'

export default defineEventHandler(() => {
  try {
    const configPath = join(process.cwd(), 'config/platforms.yaml')
    const content = readFileSync(configPath, 'utf8')

    return {
      success: true,
      data: {
        content
      }
    }
  } catch (error) {
    console.error('Failed to load platforms.yaml:', error)
    throw createError({
      statusCode: 500,
      message: '无法读取配置文件'
    })
  }
})
