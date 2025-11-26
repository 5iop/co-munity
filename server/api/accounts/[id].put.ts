import { getDatabase, schema, logSystem } from '~/server/database/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  // 检查账号是否存在
  const existing = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, Number(id))
  })

  if (!existing) {
    throw createError({
      statusCode: 404,
      message: 'Account not found'
    })
  }

  // 构建更新数据
  const updateData: any = { updatedAt: new Date() }

  const allowedFields = ['username', 'password', 'avatarUrl', 'bio', 'email', 'emailPassword', 'secondaryEmail', 'phoneNumber', 'gender', 'language', 'country', 'city', 'activityType', 'otpSecret', 'notes', 'plannedUntil', 'llmId', 'permissionLevel', 'isActive', 'aiAgentId', 'metadata']
  const fieldMap: Record<string, string> = {
    avatar_url: 'avatarUrl',
    email_password: 'emailPassword',
    secondary_email: 'secondaryEmail',
    phone_number: 'phoneNumber',
    activity_type: 'activityType',
    otp_secret: 'otpSecret',
    planned_until: 'plannedUntil',
    llm_id: 'llmId',
    permission_level: 'permissionLevel',
    is_active: 'isActive',
    ai_agent_id: 'aiAgentId'
  }

  Object.keys(body).forEach((key) => {
    const mappedKey = fieldMap[key] || key
    if (allowedFields.includes(mappedKey)) {
      if (mappedKey === 'metadata') {
        updateData[mappedKey] = typeof body[key] === 'string' ? body[key] : JSON.stringify(body[key])
      } else {
        updateData[mappedKey] = body[key]
      }
    }
  })

  if (Object.keys(updateData).length === 1) {
    throw createError({
      statusCode: 400,
      message: 'No fields to update'
    })
  }

  await db.update(schema.socialAccounts)
    .set(updateData)
    .where(eq(schema.socialAccounts.id, Number(id)))

  const updated = await db.query.socialAccounts.findFirst({
    where: eq(schema.socialAccounts.id, Number(id))
  })

  await logSystem('INFO', 'API', `Account updated: ${id}`, { changes: body })

  return {
    success: true,
    data: updated
  }
})
