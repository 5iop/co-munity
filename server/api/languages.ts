import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import yaml from 'js-yaml'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// 读取 YAML 配置
const configPath = join(__dirname, '../../config/countries.yaml')
let enabledLanguages: any[] = []

try {
  const fileContent = readFileSync(configPath, 'utf8')
  const config: any = yaml.load(fileContent)
  enabledLanguages = config.enabled_languages || []
} catch (error) {
  console.error('Failed to load languages config:', error)
  enabledLanguages = []
}

export default defineEventHandler(() => {
  return {
    success: true,
    data: enabledLanguages.map(lang => ({
      code: lang.code,
      name: lang.name,
      language: lang.language,
      region: lang.region
    }))
  }
})
