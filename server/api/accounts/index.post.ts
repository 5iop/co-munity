import { getDatabase, schema, logSystem } from '~/server/database/db'

export default defineEventHandler(async (event) => {
  const db = getDatabase()
  const body = await readBody(event)

  // 验证必填字段
  if (!body.platform || !body.account_id || !body.username) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields: platform, account_id, username'
    })
  }

  try {
    const [account] = await db.insert(schema.socialAccounts).values({
      platform: body.platform,
      accountId: body.account_id,
      username: body.username,
      password: body.password || null,
      avatarUrl: body.avatar_url || null,
      bio: body.bio || null,
      email: body.email || null,
      emailPassword: body.email_password || null,
      secondaryEmail: body.secondary_email || null,
      phoneNumber: body.phone_number || null,
      gender: body.gender || null,
      language: body.language || null,
      country: body.country || null,
      city: body.city || null,
      activityType: body.activity_type || null,
      otpauthUrl: body.otpauth_url || null,
      notes: body.notes || null,
      llmId: body.llm_id || null,
      permissionLevel: body.permission_level !== undefined ? body.permission_level : 0,
      isActive: body.is_active !== undefined ? body.is_active : true,
      aiAgentId: body.ai_agent_id || null,
      metadata: body.metadata ? JSON.stringify(body.metadata) : null,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning()

    await logSystem('INFO', 'API', `Account created: ${body.platform}/${body.username}`, { account_id: account.id })

    return {
      success: true,
      data: account
    }
  } catch (error: any) {
    if (error.message?.includes('UNIQUE constraint failed')) {
      throw createError({
        statusCode: 409,
        message: 'Account already exists on this platform'
      })
    }
    throw error
  }
})
