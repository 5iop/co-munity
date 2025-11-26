import { db } from '~/server/database/db'
import * as schema from '~/server/database/schema'
import { eq, and, sql } from 'drizzle-orm'

/**
 * 获取默认的LLM提供商
 */
export async function getDefaultLlm() {
  // 先查找标记为默认的LLM
  const defaultLlm = await db.query.llmProviders.findFirst({
    where: and(
      eq(schema.llmProviders.isDefault, true),
      eq(schema.llmProviders.isEnabled, true)
    )
  })

  if (defaultLlm) {
    return defaultLlm
  }

  // 如果没有默认LLM，返回第一个启用的LLM
  const firstEnabledLlm = await db.query.llmProviders.findFirst({
    where: eq(schema.llmProviders.isEnabled, true),
    orderBy: (llmProviders, { asc }) => [asc(llmProviders.id)]
  })

  return firstEnabledLlm || null
}

/**
 * 获取用户的LLM提供商
 * 如果用户指定的LLM不存在或未启用，则返回默认LLM
 */
export async function getUserLlm(userId: number) {
  // 查找用户信息
  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, userId)
  })

  if (!user) {
    return null
  }

  // 如果用户有指定LLM，查询该LLM
  if (user.llmId) {
    const userLlm = await db.query.llmProviders.findFirst({
      where: and(
        eq(schema.llmProviders.id, user.llmId),
        eq(schema.llmProviders.isEnabled, true)
      )
    })

    if (userLlm) {
      return userLlm
    }
  }

  // 否则返回默认LLM
  return await getDefaultLlm()
}

/**
 * 获取LLM提供商（通过ID）
 */
export async function getLlmById(llmId: number) {
  return await db.query.llmProviders.findFirst({
    where: eq(schema.llmProviders.id, llmId)
  })
}

/**
 * 设置默认LLM
 * 确保只有一个LLM被设置为默认
 */
export async function setDefaultLlm(llmId: number) {
  // 先取消所有LLM的默认状态
  await db.update(schema.llmProviders)
    .set({ isDefault: false })
    .execute()

  // 设置指定LLM为默认
  await db.update(schema.llmProviders)
    .set({ isDefault: true, updatedAt: new Date() })
    .where(eq(schema.llmProviders.id, llmId))
    .execute()
}

/**
 * 检查是否是第一个LLM（自动设为默认）
 */
export async function isFirstLlm() {
  const count = await db.select({ count: sql`count(*)` })
    .from(schema.llmProviders)
    .execute()

  return count[0]?.count === 0
}
