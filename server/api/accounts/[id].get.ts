import { getDatabase, schema } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = getRouterParam(event, 'id')

  const account = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, Number(id))
  })

  if (!account) {
    throw createError({
      statusCode: 404,
      message: 'Account not found'
    })
  }

  return {
    data: account
  }
})
