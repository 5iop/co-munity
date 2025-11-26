import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!id) {
    throw createError({
      statusCode: 400,
      message: '缺少LLM provider ID'
    })
  }

  // 检查LLM provider是否存在
  const existing = await db.query.llmProviders.findFirst({
    where: eq(schema.llmProviders.id, Number(id))
  })

  if (!existing) {
    throw createError({
      statusCode: 404,
      message: 'LLM provider不存在'
    })
  }

  // 如果要设为默认，先取消其他LLM的默认状态
  if (body.isDefault === true && !existing.isDefault) {
    await db.update(schema.llmProviders)
      .set({ isDefault: false })
      .execute()
  }

  // 构建更新数据
  const updateData: any = {
    updatedAt: new Date()
  }

  if (body.name !== undefined) updateData.name = body.name
  if (body.baseUrl !== undefined) updateData.baseUrl = body.baseUrl
  if (body.apiKey !== undefined) updateData.apiKey = body.apiKey
  if (body.modelName !== undefined) updateData.modelName = body.modelName
  if (body.availableModels !== undefined) {
    updateData.availableModels = body.availableModels ? JSON.stringify(body.availableModels) : null
  }
  if (body.isDefault !== undefined) updateData.isDefault = body.isDefault
  if (body.isEnabled !== undefined) updateData.isEnabled = body.isEnabled
  if (body.metadata !== undefined) {
    updateData.metadata = body.metadata ? JSON.stringify(body.metadata) : null
  }

  // 更新LLM provider
  const updated = await db.update(schema.llmProviders)
    .set(updateData)
    .where(eq(schema.llmProviders.id, Number(id)))
    .returning()

  return {
    success: true,
    data: updated[0]
  }
})
