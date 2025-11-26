import { getDatabase, schema } from '~/server/database/db'
import { eq, and, gte, lte } from 'drizzle-orm'
import ct from 'countries-and-timezones'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import yaml from 'js-yaml'
import { generateSessions, type BehaviorProfile, type TimeSlot } from './planning-algorithm'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// 加载平台配置
let platformsConfig: any = null
function loadPlatformsConfig() {
  if (platformsConfig) return platformsConfig

  try {
    const configPath = join(__dirname, '../../config/platforms.yaml')
    const fileContent = readFileSync(configPath, 'utf8')
    platformsConfig = yaml.load(fileContent) as any
    return platformsConfig
  } catch (error) {
    console.error('Failed to load platforms config:', error)
    return null
  }
}

// 根据国家获取时区
function getTimezoneForCountry(countryName: string): string {
  try {
    const country = ct.getCountryForTimezone(countryName) || ct.getAllCountries()[countryName]
    if (!country) {
      const countries = ct.getAllCountries()
      const matchedCountry = Object.values(countries).find((c: any) => c.name === countryName)
      if (matchedCountry && matchedCountry.timezones && matchedCountry.timezones.length > 0) {
        return matchedCountry.timezones[0]
      }
      return 'UTC'
    }
    return country.timezones ? country.timezones[0] : 'UTC'
  } catch (error) {
    console.error('Error getting timezone for country:', countryName, error)
    return 'UTC'
  }
}

interface PlanningOptions {
  accountId: number
  startDate?: Date
  endDate?: Date
  activityTypeOverride?: string
  previewOnly?: boolean
}

interface SessionPlan {
  accountId: number
  platform: string
  startTime: Date
  endTime: null
  plannedDuration: number
  actualDuration: null
  status: string
  metadata: string
  createdAt: Date
  updatedAt: Date
}

export async function generateSessionPlan(options: PlanningOptions) {
  const db = getDatabase()
  const { accountId, startDate, endDate, activityTypeOverride, previewOnly = false } = options

  // 获取账号信息
  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, accountId)
  })

  if (!account) {
    throw new Error('Account not found')
  }

  // 确定活动类型（使用覆盖值或账号原有值）
  const activityType = activityTypeOverride || account.activityType || 'moderate_use'

  // 加载平台配置
  const config = loadPlatformsConfig()
  if (!config || !config.enabled_platforms) {
    throw new Error('Platforms config not loaded')
  }

  // 查找平台配置
  const platformConfig = config.enabled_platforms.find((p: any) => p.value === account.platform)
  if (!platformConfig || !platformConfig.behavior_profiles) {
    throw new Error(`Platform config not found for ${account.platform}`)
  }

  // 获取行为配置
  const behaviorProfile: BehaviorProfile = platformConfig.behavior_profiles[activityType]
  if (!behaviorProfile) {
    throw new Error(`Behavior profile not found for ${activityType}`)
  }

  // 确定时间范围
  const now = new Date()
  const planStartDate = startDate || (account.plannedUntil ? new Date(account.plannedUntil) : now)
  const planEndDate = endDate || new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  // 查询该时间范围内现有的会话
  const existingSessions = await db.query.sessions.findMany({
    where: and(
      eq(schema.sessions.accountId, accountId),
      gte(schema.sessions.startTime, planStartDate),
      lte(schema.sessions.startTime, planEndDate)
    )
  })

  // 创建已占用时间段的映射（按日期组织）
  const occupiedTimeSlots: Map<string, TimeSlot[]> = new Map()
  for (const session of existingSessions) {
    const dateKey = session.startTime.toISOString().split('T')[0]
    if (!occupiedTimeSlots.has(dateKey)) {
      occupiedTimeSlots.set(dateKey, [])
    }
    const sessionEnd = new Date(session.startTime.getTime() + (session.plannedDuration || 30) * 60 * 1000)
    occupiedTimeSlots.get(dateKey)!.push({
      start: session.startTime,
      end: sessionEnd
    })
  }

  // 获取账号时区
  const tz = account.country ? getTimezoneForCountry(account.country) : 'UTC'

  // 使用核心算法生成会话计划
  const planningResult = generateSessions({
    startDate: planStartDate,
    endDate: planEndDate,
    behaviorProfile,
    occupiedTimeSlots
  })

  // 转换为数据库格式
  const sessionsToCreate: SessionPlan[] = planningResult.sessions.map((sessionParams, index) => ({
    accountId: account.id,
    platform: account.platform,
    startTime: sessionParams.startTime,
    endTime: null,
    plannedDuration: Math.floor(sessionParams.durationSeconds / 60), // 转换为分钟
    actualDuration: null,
    status: 'PENDING',
    metadata: JSON.stringify({
      timezone: tz,
      sessionIndex: index,
      activityType,
      isShortSession: sessionParams.isShortSession,
      plannedDurationSeconds: sessionParams.durationSeconds
    }),
    createdAt: new Date(),
    updatedAt: new Date()
  }))

  // 如果是预览模式，只返回计划数据
  if (previewOnly) {
    return {
      sessions: sessionsToCreate,
      existingCount: existingSessions.length,
      newCount: sessionsToCreate.length,
      timeRange: {
        start: planStartDate,
        end: planEndDate
      },
      stats: planningResult.stats
    }
  }

  // 实际创建会话
  let insertedSessions: any[] = []
  if (sessionsToCreate.length > 0) {
    insertedSessions = await db.insert(schema.sessions).values(sessionsToCreate).returning()
  }

  // 更新账号的 plannedUntil
  await db.update(schema.socialAccounts)
    .set({
      plannedUntil: planEndDate,
      updatedAt: new Date()
    })
    .where(eq(schema.socialAccounts.id, account.id))

  return {
    sessions: insertedSessions,
    existingCount: existingSessions.length,
    newCount: insertedSessions.length,
    timeRange: {
      start: planStartDate,
      end: planEndDate
    },
    stats: planningResult.stats
  }
}
