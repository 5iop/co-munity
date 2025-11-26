import OpenAI from 'openai'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  // 验证必填字段
  if (!body.baseUrl || !body.apiKey) {
    throw createError({
      statusCode: 400,
      message: '缺少必填字段: baseUrl 和 apiKey'
    })
  }

  try {
    // 创建OpenAI客户端
    const client = new OpenAI({
      baseURL: body.baseUrl,
      apiKey: body.apiKey
    })

    // 获取可用的模型列表
    const models = await client.models.list()

    // 提取模型ID列表
    const modelIds = models.data.map((model: any) => ({
      id: model.id,
      created: model.created,
      ownedBy: model.owned_by || model.owned_by
    }))

    return {
      success: true,
      data: modelIds
    }
  } catch (error: any) {
    throw createError({
      statusCode: 500,
      message: `获取模型列表失败: ${error.message || '未知错误'}`
    })
  }
})
