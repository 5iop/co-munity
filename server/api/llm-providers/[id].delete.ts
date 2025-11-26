import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = getRouterParam(event, 'id')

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

  // 删除LLM provider
  await db.delete(schema.llmProviders)
    .where(eq(schema.llmProviders.id, Number(id)))
    .execute()

  // 如果删除的是默认LLM，需要重新设置默认LLM
  if (existing.isDefault) {
    const firstEnabled = await db.query.llmProviders.findFirst({
      where: eq(schema.llmProviders.isEnabled, true),
      orderBy: (providers, { asc }) => [asc(providers.id)]
    })

    if (firstEnabled) {
      await db.update(schema.llmProviders)
        .set({ isDefault: true })
        .where(eq(schema.llmProviders.id, firstEnabled.id))
        .execute()
    }
  }

  return {
    success: true,
    message: 'LLM provider已删除'
  }
})
