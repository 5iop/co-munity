import { getDatabase, schema } from '~/server/database/db'
import { sql, desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()

  // 账号统计
  const accountStats = await db.select({
    status: schema.socialAccounts.status,
    count: sql<number>`count(*)`
  })
    .from(schema.socialAccounts)
    .groupBy(schema.socialAccounts.status)

  // Session统计
  const sessionStats = await db.select({
    status: schema.sessions.status,
    count: sql<number>`count(*)`
  })
    .from(schema.sessions)
    .groupBy(schema.sessions.status)

  // 活动统计
  const activityStats = await db.select({
    activityType: schema.sessionActivities.activityType,
    count: sql<number>`count(*)`
  })
    .from(schema.sessionActivities)
    .groupBy(schema.sessionActivities.activityType)

  // 活动状态统计
  const activityStatusStats = await db.select({
    status: schema.sessionActivities.status,
    count: sql<number>`count(*)`
  })
    .from(schema.sessionActivities)
    .groupBy(schema.sessionActivities.status)

  // 平台统计
  const platformStats = await db.select({
    platform: schema.socialAccounts.platform,
    count: sql<number>`count(*)`
  })
    .from(schema.socialAccounts)
    .groupBy(schema.socialAccounts.platform)

  // 最近活动
  const recentActivity = await db.select({
    level: schema.systemLogs.level,
    category: schema.systemLogs.category,
    message: schema.systemLogs.message,
    created_at: sql<number>`CAST(strftime('%s', ${schema.systemLogs.createdAt}) AS INTEGER)`
  })
    .from(schema.systemLogs)
    .orderBy(desc(schema.systemLogs.createdAt))
    .limit(10)

  return {
    data: {
      accounts: accountStats,
      sessions: sessionStats,
      activities: activityStats,
      activity_status: activityStatusStats,
      platforms: platformStats,
      recent_activity: recentActivity
    }
  }
})
