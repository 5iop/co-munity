import { authenticator } from 'otplib'

// 验证Base32格式
function isValidBase32(secret: string): boolean {
  // Base32字符集: A-Z (26个字母) 和 2-7 (6个数字)
  const base32Regex = /^[A-Z2-7]+$/
  return base32Regex.test(secret)
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  if (!body.secret) {
    throw createError({
      statusCode: 400,
      message: '缺少密钥参数'
    })
  }

  // 清理密钥（移除空格）
  const cleanSecret = body.secret.replace(/\s/g, '').toUpperCase()

  // 验证Base32格式
  if (!isValidBase32(cleanSecret)) {
    throw createError({
      statusCode: 400,
      message: '无效的Base32密钥格式'
    })
  }

  try {
    // 生成OTP代码
    const token = authenticator.generate(cleanSecret)

    // 获取剩余时间
    const timeRemaining = authenticator.timeRemaining()

    return {
      success: true,
      data: {
        token,
        timeRemaining
      }
    }
  } catch (error: any) {
    throw createError({
      statusCode: 400,
      message: '生成OTP失败: ' + error.message
    })
  }
})
