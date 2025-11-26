import { getDatabase, schema } from '~/server/database/db'
import { eq, sql, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  // 构建查询条件
  const conditions = []

  if (query.isEnabled !== undefined) {
    conditions.push(eq(schema.llmProviders.isEnabled, query.isEnabled === 'true'))
  }

  if (query.isDefault !== undefined) {
    conditions.push(eq(schema.llmProviders.isDefault, query.isDefault === 'true'))
  }

  // 分页参数
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 20
  const offset = (page - 1) * limit

  // 查询数据
  const providersQuery = conditions.length > 0
    ? db.query.llmProviders.findMany({
        where: and(...conditions),
        limit,
        offset,
        orderBy: (providers, { desc }) => [desc(providers.createdAt)]
      })
    : db.query.llmProviders.findMany({
        limit,
        offset,
        orderBy: (providers, { desc }) => [desc(providers.createdAt)]
      })

  const providers = await providersQuery

  // 获取总数
  const countQuery = db.select({ count: sql<number>`count(*)` })
    .from(schema.llmProviders)

  if (conditions.length > 0) {
    countQuery.where(and(...conditions))
  }

  const [{ count: total }] = await countQuery

  return {
    data: providers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  }
})
