import { getDatabase, schema, logSystem } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = getRouterParam(event, 'id')

  // 检查账号是否存在
  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, Number(id))
  })

  if (!account) {
    throw createError({
      statusCode: 404,
      message: 'Account not found'
    })
  }

  // 删除账号（级联删除关联的消息和任务）
  await db.delete(schema.socialAccounts)
    .where(eq(schema.socialAccounts.id, Number(id)))

  await logSystem('WARN', 'API', `Account deleted: ${id}`, account)

  return {
    success: true,
    message: 'Account deleted successfully'
  }
})
