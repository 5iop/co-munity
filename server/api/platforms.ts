import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import yaml from 'js-yaml'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// 读取 YAML 配置
const configPath = join(__dirname, '../../config/platforms.yaml')
let enabledPlatforms: Array<{ value: string; label: string }> = []

try {
  const fileContent = readFileSync(configPath, 'utf8')
  const config: any = yaml.load(fileContent)
  enabledPlatforms = config.enabled_platforms || []
} catch (error) {
  console.error('Failed to load platforms config:', error)
  enabledPlatforms = []
}

export default defineEventHandler(() => {
  return {
    success: true,
    data: enabledPlatforms
  }
})
