import { sendTelegramAlert } from '~/server/utils/telegram'

/**
 * 测试发送Telegram告警
 */
export default defineEventHandler(async (event) => {
  try {
    const message = `🧪[co-munity]<b>Test Alert</b>

This is a test message from Co-munity Alert System.
<b>Time:</b> ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}
If you receive this message, your alert configuration is working correctly! ✅
<i>📡 From Co-munity Alert System</i>`

    const result = await sendTelegramAlert(message, 'HTML')

    if (result.success) {
      return {
        success: true,
        message: 'Test alert sent successfully'
      }
    } else {
      throw createError({
        statusCode: 500,
        message: result.message || 'Failed to send test alert'
      })
    }
  } catch (error: any) {
    console.error('Test alert error:', error)
    throw createError({
      statusCode: 500,
      message: error.message || 'Failed to send test alert'
    })
  }
})
