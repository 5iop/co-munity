import { existsSync, unlinkSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const dbPath = process.env.DB_PATH || join(__dirname, '../data/comunity.db')
const dbDir = dirname(dbPath)

console.log('🔄 开始重置数据库...\n')

// 1. 删除旧数据库文件
console.log('📦 步骤 1/3: 删除旧数据库文件')
const filesToDelete = [
  dbPath,
  `${dbPath}-shm`,
  `${dbPath}-wal`
]

let deletedCount = 0
filesToDelete.forEach(file => {
  if (existsSync(file)) {
    try {
      unlinkSync(file)
      console.log(`   ✓ 已删除: ${file}`)
      deletedCount++
    } catch (error) {
      console.log(`   ✗ 无法删除: ${file} - ${error.message}`)
    }
  }
})

if (deletedCount === 0) {
  console.log('   ℹ️  没有找到旧数据库文件')
}

console.log('')

// 2. 推送 schema 变更
console.log('📦 步骤 2/3: 推送 schema 变更到数据库')
try {
  execSync('npm run db:push', { stdio: 'inherit' })
  console.log('')
} catch (error) {
  console.error('❌ 推送 schema 失败')
  process.exit(1)
}

// 3. 初始化数据库（插入示例数据）
console.log('📦 步骤 3/3: 初始化数据库')
try {
  execSync('npm run db:init', { stdio: 'inherit' })
  console.log('')
} catch (error) {
  console.error('❌ 初始化数据库失败')
  process.exit(1)
}

console.log('✅ 数据库重置完成！')
console.log('')
console.log('现在你可以运行:')
console.log('  npm run dev      # 启动开发服务器')
console.log('  npm run worker   # 启动任务队列工作进程')
console.log('')
