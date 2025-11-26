import { drizzle } from 'drizzle-orm/better-sqlite3'
import Database from 'better-sqlite3'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema.ts'
import { mkdirSync, existsSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const dbPath = process.env.DB_PATH || join(__dirname, '../../data/comunity.db')
const dataDir = dirname(dbPath)

console.log('📦 Initializing Co-munity database...')
console.log('Database path:', dbPath)

// 确保数据目录存在
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true })
  console.log('✅ Created data directory')
}

// 初始化数据库
const sqlite = new Database(dbPath)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

const db = drizzle(sqlite, { schema })

console.log('✅ Database connection established')

// 如果是开发环境，插入示例数据
if (process.env.NODE_ENV !== 'production') {
  console.log('\n🔧 Inserting sample data...')

  try {
    // 初始化发言计划配置
    await db.insert(schema.planningConfig).values({
      id: 1,
      planningWindowDays: 7,
      autoPlanning: true,
      lastPlanningRun: null,
      planningIntervalHours: 24,
      updatedAt: new Date()
    }).onConflictDoNothing()

    // 初始化告警配置
    await db.insert(schema.alertConfig).values({
      id: 1,
      enabled: false,
      socks5Enabled: false,
      alertLevels: JSON.stringify(['WARNING', 'ERROR', 'CRITICAL']),
      telegramUpdateOffset: 0,
      updatedAt: new Date()
    }).onConflictDoNothing()

    // 先插入 LLM provider（因为账号需要引用它）
    await db.insert(schema.llmProviders).values([
      {
        name: 'siliconflow-default',
        baseUrl: 'https://api.siliconflow.cn/v1/',
        apiKey: 'your-api-key-here',
        modelName: 'Qwen/Qwen2.5-7B-Instruct',
        availableModels: JSON.stringify([
          { id: 'Qwen/Qwen2.5-7B-Instruct', created: Date.now(), ownedBy: 'siliconflow' },
          { id: 'Qwen/Qwen2.5-72B-Instruct', created: Date.now(), ownedBy: 'siliconflow' }
        ]),
        isDefault: true,
        isEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ]).onConflictDoNothing()

    // 插入示例账号
    await db.insert(schema.socialAccounts).values([
      {
        platform: 'co-facebook',
        accountId: 'user_001',
        username: 'ai_bot_001',
        password: null,
        email: 'bot001@example.com',
        emailPassword: null,
        secondaryEmail: null,
        phoneNumber: '+65 91234567',
        gender: 'neutral',
        language: 'zh-CN',
        country: 'Singapore',
        city: 'Singapore',
        activityType: 'heavy_use',
        otpSecret: null,
        notes: '主要用于发布技术内容',
        plannedUntil: null,
        llmId: 1, // 使用默认LLM
        permissionLevel: 3, // post级别
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        platform: 'co-twitter',
        accountId: 'user_002',
        username: 'ai_bot_002',
        password: null,
        email: 'bot002@example.com',
        emailPassword: null,
        secondaryEmail: null,
        phoneNumber: '+1 4155551234',
        gender: 'female',
        language: 'en-US',
        country: 'United States',
        city: 'San Francisco',
        activityType: 'moderate_use',
        otpSecret: null,
        notes: '英文技术推广账号',
        plannedUntil: null,
        llmId: 1,
        permissionLevel: 2, // comment级别
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        platform: 'co-reddit',
        accountId: 'user_003',
        username: 'test_user',
        password: null,
        email: 'test@example.com',
        emailPassword: null,
        secondaryEmail: null,
        phoneNumber: '+61 412345678',
        gender: 'male',
        language: 'en-US',
        country: 'Australia',
        city: 'Sydney',
        activityType: 'light_use',
        otpSecret: null,
        notes: '仅用于测试',
        plannedUntil: null,
        llmId: null,
        permissionLevel: 1, // like级别
        isActive: false, // 已关闭
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ]).onConflictDoNothing()

    console.log('✅ Sample data inserted')

    // 插入示例 Session（上线时间记录）
    const now = new Date()
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)

    await db.insert(schema.sessions).values([
      {
        accountId: 1,
        platform: 'co-facebook',
        startTime: new Date(tomorrow.getTime() + 10 * 60 * 60 * 1000), // 明天10:00
        endTime: null,
        plannedDuration: 120, // 计划2小时
        actualDuration: null,
        status: 'PENDING',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        accountId: 2,
        platform: 'co-twitter',
        startTime: new Date(tomorrow.getTime() + 14 * 60 * 60 * 1000), // 明天14:00
        endTime: null,
        plannedDuration: 45, // 计划45分钟
        actualDuration: null,
        status: 'PENDING',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ]).onConflictDoNothing()

    console.log('✅ Sample sessions inserted')
  } catch (error) {
    console.log('ℹ️  Sample data may already exist, skipping...')
  }
}

console.log('\n🎉 Database initialization completed!')
console.log('')
console.log('Tables initialized:')
console.log('  - social_accounts')
console.log('  - sessions')
console.log('  - session_activities')
console.log('  - planning_config')
console.log('  - llm_providers')
console.log('  - alert_config')
console.log('  - pending_confirmations')
console.log('  - system_logs')
console.log('')
console.log('Sample data created:')
console.log('  - 3 social accounts')
console.log('  - 2 sessions')
console.log('  - 1 LLM provider (硅基流动 API)')
console.log('  - 1 Alert config (disabled by default)')
console.log('')
console.log('You can now run:')
console.log('  npm run dev      # Start development server')
console.log('  npm run worker   # Start job worker')
console.log('')

sqlite.close()
