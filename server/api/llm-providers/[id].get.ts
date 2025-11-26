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

  const provider = await db.query.llmProviders.findFirst({
    where: eq(schema.llmProviders.id, Number(id))
  })

  if (!provider) {
    throw createError({
      statusCode: 404,
      message: 'LLM provider不存在'
    })
  }

  return {
    success: true,
    data: provider
  }
})
