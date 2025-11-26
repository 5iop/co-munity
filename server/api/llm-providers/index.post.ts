import { getDatabase, schema } from '~/server/database/db'
import { eq, sql } from 'drizzle-orm'
import { setDefaultLlm } from '~/server/utils/llm'
import { uniqueNamesGenerator, adjectives, animals } from 'unique-names-generator'

// 生成随机名称的辅助函数
function generateRandomName(): string {
  return uniqueNamesGenerator({
    dictionaries: [adjectives, animals],
    separator: '-',
    length: 2,
    style: 'lowerCase'
  })
}

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)

  // 验证必填字段
  if (!body.baseUrl || !body.apiKey) {
    throw createError({
      statusCode: 400,
      message: '缺少必填字段: baseUrl 和 apiKey'
    })
  }

  // 生成名称（如果没有提供）
  let name = body.name
  if (!name && body.modelName) {
    // 使用 unique-names-generator 生成随机名称
    const randomName = generateRandomName()
    name = `${body.modelName}-${randomName}`
  } else if (!name) {
    const randomName = generateRandomName()
    name = `llm-${randomName}`
  }

  // 检查是否是第一个LLM（如果是，自动设为默认）
  const existingCount = await db.select({ count: sql<number>`count(*)` })
    .from(schema.llmProviders)
    .execute()

  const isFirst = existingCount[0]?.count === 0
  const shouldBeDefault = isFirst || body.isDefault === true

  // 如果要设为默认，先取消其他LLM的默认状态
  if (shouldBeDefault) {
    await db.update(schema.llmProviders)
      .set({ isDefault: false })
      .execute()
  }

  // 创建LLM provider
  const newProvider = await db.insert(schema.llmProviders).values({
    name,
    baseUrl: body.baseUrl,
    apiKey: body.apiKey,
    modelName: body.modelName || null,
    availableModels: body.availableModels ? JSON.stringify(body.availableModels) : null,
    isDefault: shouldBeDefault,
    isEnabled: body.isEnabled !== false, // 默认启用
    metadata: body.metadata ? JSON.stringify(body.metadata) : null
  }).returning()

  return {
    success: true,
    data: newProvider[0]
  }
})
