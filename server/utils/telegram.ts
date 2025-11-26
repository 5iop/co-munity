import TelegramBot from 'node-telegram-bot-api'
import { SocksProxyAgent } from 'socks-proxy-agent'
import { getDatabase, schema } from '../database/db'
import { eq } from 'drizzle-orm'
import type { InlineKeyboardButton } from 'node-telegram-bot-api'

/**
 * 获取告警配置
 */
export async function getAlertConfig() {
  const db = getDatabase()
  const config = await db.query.alertConfig.findFirst({
    where: eq(schema.alertConfig.id, 1)
  })
  return config
}

/**
 * 发送Telegram消息
 * @param message 消息内容
 * @param parseMode 消息解析模式（HTML, Markdown, MarkdownV2）
 */
export async function sendTelegramAlert(message: string, parseMode: 'HTML' | 'Markdown' | 'MarkdownV2' = 'HTML') {
  const config = await getAlertConfig()

  if (!config || !config.enabled) {
    console.log('[Telegram] Alert disabled, skipping message')
    return { success: false, message: 'Alert is not enabled' }
  }

  if (!config.telegramBotToken || !config.telegramChatId) {
    console.error('[Telegram] Missing bot token or chat ID')
    return { success: false, message: 'Missing bot token or chat ID' }
  }

  try {
    // 配置选项
    const botOptions: any = {
      polling: false // 不需要轮询
    }

    // 如果启用了SOCKS5代理
    if (config.socks5Enabled && config.socks5Host && config.socks5Port) {
      const proxyUrl = config.socks5Username && config.socks5Password
        ? `socks5://${config.socks5Username}:${config.socks5Password}@${config.socks5Host}:${config.socks5Port}`
        : `socks5://${config.socks5Host}:${config.socks5Port}`

      console.log(`[Telegram] Using SOCKS5 proxy: ${config.socks5Host}:${config.socks5Port}`)

      const agent = new SocksProxyAgent(proxyUrl)
      botOptions.request = {
        agent
      }
    }

    const bot = new TelegramBot(config.telegramBotToken, botOptions)

    await bot.sendMessage(config.telegramChatId, message, {
      parse_mode: parseMode
    })

    console.log('[Telegram] Alert sent successfully')
    return { success: true, message: 'Alert sent successfully' }
  } catch (error: any) {
    console.error('[Telegram] Failed to send alert:', error.message)
    return { success: false, message: error.message }
  }
}

/**
 * 根据活动级别发送告警
 * @param activity 活动记录
 */
export async function sendActivityAlert(activity: any) {
  const config = await getAlertConfig()

  if (!config || !config.enabled) {
    return
  }

  // 检查是否需要告警此级别
  let alertLevels: string[] = []
  try {
    alertLevels = JSON.parse(config.alertLevels)
  } catch (error) {
    console.error('[Telegram] Failed to parse alert levels:', error)
    return
  }

  if (!alertLevels.includes(activity.level)) {
    console.log(`[Telegram] Level ${activity.level} not in alert levels, skipping`)
    return
  }

  // 构造告警消息
  const levelEmoji = {
    WARNING: '⚠️',
    ERROR: '❌',
    CRITICAL: '🚨'
  }

  const emoji = levelEmoji[activity.level as keyof typeof levelEmoji] || '📢'

  let message = `${emoji}[co-munity]<b>${activity.level} Alert</b>\n`
  message += `<b>账户:</b> ${activity.account?.username || 'Unknown'}\n`
  message += `<b>操作:</b> ${activity.activityType}\n`
  message += `<b>状态:</b> ${activity.status}\n`

  if (activity.errorMessage) {
    message += `<b>错误:</b> ${activity.errorMessage}\n`
  }

  if (activity.targetUrl) {
    message += `<b>目标:</b> ${activity.targetUrl}\n`
  }

  message += `\n<b>时间:</b> ${new Date(activity.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`

  await sendTelegramAlert(message, 'HTML')
}

/**
 * 发送待确认消息（带批准/拒绝按钮）
 * @param confirmationId 确认ID
 * @param title 标题
 * @param content 内容
 */
export async function sendConfirmationRequest(confirmationId: number, title: string, content: string) {
  const config = await getAlertConfig()

  if (!config || !config.enabled) {
    return { success: false, message: 'Alert is not enabled' }
  }

  if (!config.telegramBotToken || !config.telegramChatId) {
    return { success: false, message: 'Missing bot token or chat ID' }
  }

  try {
    const botOptions: any = {
      polling: false
    }

    if (config.socks5Enabled && config.socks5Host && config.socks5Port) {
      const proxyUrl = config.socks5Username && config.socks5Password
        ? `socks5://${config.socks5Username}:${config.socks5Password}@${config.socks5Host}:${config.socks5Port}`
        : `socks5://${config.socks5Host}:${config.socks5Port}`

      const agent = new SocksProxyAgent(proxyUrl)
      botOptions.request = { agent }
    }

    const bot = new TelegramBot(config.telegramBotToken, botOptions)

    const message = `⚠️[co-munity] <b>${title}</b>\n\n${content}\n`

    const inlineKeyboard: InlineKeyboardButton[][] = [
      [
        { text: '✅ 批准', callback_data: `approve_${confirmationId}` },
        { text: '❌ 拒绝', callback_data: `reject_${confirmationId}` }
      ]
    ]

    const result = await bot.sendMessage(config.telegramChatId, message, {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: inlineKeyboard
      }
    })

    console.log('[Telegram] Confirmation request sent successfully')
    return { success: true, messageId: result.message_id }
  } catch (error: any) {
    console.error('[Telegram] Failed to send confirmation request:', error.message)
    return { success: false, message: error.message }
  }
}

/**
 * 获取Telegram Bot实例
 */
async function getTelegramBot() {
  const config = await getAlertConfig()

  if (!config || !config.enabled || !config.telegramBotToken) {
    return null
  }

  const botOptions: any = {
    polling: false
  }

  if (config.socks5Enabled && config.socks5Host && config.socks5Port) {
    const proxyUrl = config.socks5Username && config.socks5Password
      ? `socks5://${config.socks5Username}:${config.socks5Password}@${config.socks5Host}:${config.socks5Port}`
      : `socks5://${config.socks5Host}:${config.socks5Port}`

    const agent = new SocksProxyAgent(proxyUrl)
    botOptions.request = { agent }
  }

  return new TelegramBot(config.telegramBotToken, botOptions)
}

/**
 * 处理Telegram更新（长轮询）
 * 返回新的更新和最新的offset
 */
export async function processTelegramUpdates(offset: number = 0) {
  const bot = await getTelegramBot()
  if (!bot) {
    return { updates: [], newOffset: offset }
  }

  try {
    const updates = await bot.getUpdates({
      offset: offset,
      timeout: 30, // 30秒长轮询
      allowed_updates: ['callback_query']
    })

    let newOffset = offset
    if (updates.length > 0) {
      newOffset = updates[updates.length - 1].update_id + 1
    }

    return { updates, newOffset }
  } catch (error: any) {
    console.error('[Telegram] Failed to get updates:', error.message)
    return { updates: [], newOffset: offset }
  }
}

/**
 * 更新Telegram消息（移除按钮）
 */
export async function updateTelegramMessage(messageId: number, text: string) {
  const config = await getAlertConfig()

  if (!config || !config.enabled || !config.telegramBotToken || !config.telegramChatId) {
    return { success: false }
  }

  const bot = await getTelegramBot()
  if (!bot) {
    return { success: false }
  }

  try {
    await bot.editMessageText(text, {
      chat_id: config.telegramChatId,
      message_id: messageId,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [] } // 移除按钮
    })
    return { success: true }
  } catch (error: any) {
    console.error('[Telegram] Failed to update message:', error.message)
    return { success: false, message: error.message }
  }
}
