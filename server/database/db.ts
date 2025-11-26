import { drizzle } from 'drizzle-orm/better-sqlite3'
import Database from 'better-sqlite3'
import { join } from 'path'
import * as schema from './schema'
import { eq, sql } from 'drizzle-orm'

let dbInstance: ReturnType<typeof drizzle> | null = null
let sqlite: Database.Database | null = null

export function getDatabase() {
  if (!dbInstance) {
    const config = useRuntimeConfig()
    const dbPath = config.dbPath || join(process.cwd(), 'data/comunity.db')

    sqlite = new Database(dbPath)
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')

    dbInstance = drizzle(sqlite, { schema })
  }

  return dbInstance
}

export function closeDatabase() {
  if (sqlite) {
    sqlite.close()
    sqlite = null
    dbInstance = null
  }
}

// 发言计划配置工具
export async function getPlanningConfig() {
  const db = getDatabase()

  const config = await db.query.planningConfig.findFirst({
    where: eq(schema.planningConfig.id, 1)
  })

  return config
}

export async function updatePlanningConfig(updates: Partial<schema.NewPlanningConfig>) {
  const db = getDatabase()
  await db.update(schema.planningConfig)
    .set({
      ...updates,
      updatedAt: new Date()
    })
    .where(eq(schema.planningConfig.id, 1))
}

// 日志记录
export async function logSystem(level: 'INFO' | 'WARN' | 'ERROR', category: string, message: string, details?: any) {
  const db = getDatabase()
  await db.insert(schema.systemLogs).values({
    level,
    category,
    message,
    details: details ? JSON.stringify(details) : null,
    createdAt: new Date()
  })
}

// 导出 schema 以便在其他地方使用
export { schema }
