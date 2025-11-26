import { getDatabase, schema } from '~/server/database/db'
import { eq, sql, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const query = getQuery(event)

  // 构建查询条件
  const conditions = []

  if (query.platform) {
    conditions.push(eq(schema.socialAccounts.platform, query.platform as string))
  }

  if (query.isActive !== undefined) {
    conditions.push(eq(schema.socialAccounts.isActive, query.isActive === 'true' || query.isActive === true))
  }

  // 分页参数
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 20
  const offset = (page - 1) * limit

  // 查询数据
  const accountsQuery = conditions.length > 0
    ? db.query.socialAccounts.findMany({
        where: and(...conditions),
        limit,
        offset,
        orderBy: (accounts, { desc }) => [desc(accounts.createdAt)]
      })
    : db.query.socialAccounts.findMany({
        limit,
        offset,
        orderBy: (accounts, { desc }) => [desc(accounts.createdAt)]
      })

  const accounts = await accountsQuery

  // 获取总数
  const countQuery = db.select({ count: sql<number>`count(*)` })
    .from(schema.socialAccounts)

  if (conditions.length > 0) {
    countQuery.where(and(...conditions))
  }

  const [{ count: total }] = await countQuery

  return {
    data: accounts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  }
})
