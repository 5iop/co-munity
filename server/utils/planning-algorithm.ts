/**
 * 账号规划核心算法
 *
 * 这个模块包含所有规划相关的纯函数，不涉及数据库访问，便于单元测试。
 */

/**
 * 行为配置接口
 */
export interface BehaviorProfile {
  monthly_active_days: [number, number]  // [最小活跃天数, 最大活跃天数]
  daily_sessions: [number, number]       // [最小会话数, 最大会话数]
  short_session_ratio: number            // 短会话比例 (0-1)
  short_session_duration: [number, number] // 短会话时长范围（秒）
  long_session_duration: [number, number]  // 长会话时长范围（秒）
}

/**
 * 时间段接口
 */
export interface TimeSlot {
  start: Date
  end: Date
}

/**
 * 会话参数接口
 */
export interface SessionParams {
  startTime: Date
  durationSeconds: number
  isShortSession: boolean
}

/**
 * 规划结果接口
 */
export interface PlanningResult {
  sessions: SessionParams[]
  stats: {
    totalDays: number
    activeDays: number
    skippedDays: number
    totalSessions: number
    shortSessions: number
    longSessions: number
    conflictedSessions: number
  }
}

/**
 * 判断某一天是否应该是活跃日
 *
 * @param activeDaysRatio 活跃日比例 (0-1)
 * @param randomFn 随机数生成函数（用于测试时注入）
 * @returns 是否是活跃日
 */
export function isActiveDay(activeDaysRatio: number, randomFn: () => number = Math.random): boolean {
  return randomFn() <= activeDaysRatio
}

/**
 * 计算活跃日比例
 *
 * @param monthlyActiveDays [最小活跃天数, 最大活跃天数]
 * @returns 活跃日比例
 */
export function calculateActiveDaysRatio(monthlyActiveDays: [number, number]): number {
  const [minActiveDays, maxActiveDays] = monthlyActiveDays
  return (minActiveDays + maxActiveDays) / 2 / 30
}

/**
 * 随机选择当天的会话数量
 *
 * @param dailySessions [最小会话数, 最大会话数]
 * @param randomFn 随机数生成函数
 * @returns 会话数量
 */
export function selectSessionsPerDay(
  dailySessions: [number, number],
  randomFn: () => number = Math.random
): number {
  const [minSessions, maxSessions] = dailySessions
  return Math.floor(randomFn() * (maxSessions - minSessions + 1)) + minSessions
}

/**
 * 判断是否为短会话
 *
 * @param shortSessionRatio 短会话比例 (0-1)
 * @param randomFn 随机数生成函数
 * @returns 是否为短会话
 */
export function isShortSession(
  shortSessionRatio: number,
  randomFn: () => number = Math.random
): boolean {
  return randomFn() < shortSessionRatio
}

/**
 * 生成会话时长（秒）
 *
 * @param durationRange [最小时长, 最大时长]（秒）
 * @param randomFn 随机数生成函数
 * @returns 会话时长（秒），最小15秒
 */
export function generateSessionDuration(
  durationRange: [number, number],
  randomFn: () => number = Math.random
): number {
  const [minDur, maxDur] = durationRange
  const duration = Math.floor(randomFn() * (maxDur - minDur + 1)) + minDur
  return Math.max(15, duration) // 最小15秒
}

/**
 * 在峰值时段内随机选择开始时间
 *
 * 峰值时段: 7-9 AM, 12-1 PM, 6-10 PM, 10 PM-12 AM
 *
 * @param baseDate 基准日期
 * @param randomFn 随机数生成函数
 * @returns 会话开始时间
 */
export function generatePeakTimeStartTime(
  baseDate: Date,
  randomFn: () => number = Math.random
): Date {
  const peakHours = [
    [7, 9], [12, 13], [18, 22], [22, 24]
  ]

  const selectedPeak = peakHours[Math.floor(randomFn() * peakHours.length)]
  const startHour = Math.floor(randomFn() * (selectedPeak[1] - selectedPeak[0])) + selectedPeak[0]
  const startMinute = Math.floor(randomFn() * 60)

  const sessionStart = new Date(baseDate)
  sessionStart.setHours(startHour, startMinute, 0, 0)

  return sessionStart
}

/**
 * 检查会话是否与现有时间段冲突
 *
 * @param sessionStart 会话开始时间
 * @param sessionDurationSeconds 会话时长（秒）
 * @param occupiedSlots 已占用的时间段列表
 * @returns 是否有冲突
 */
export function hasTimeConflict(
  sessionStart: Date,
  sessionDurationSeconds: number,
  occupiedSlots: TimeSlot[]
): boolean {
  const sessionEnd = new Date(sessionStart.getTime() + sessionDurationSeconds * 1000)

  return occupiedSlots.some(slot => {
    return (
      (sessionStart >= slot.start && sessionStart < slot.end) ||
      (sessionEnd > slot.start && sessionEnd <= slot.end) ||
      (sessionStart <= slot.start && sessionEnd >= slot.end)
    )
  })
}

/**
 * 为指定日期范围生成会话计划
 *
 * @param options 规划选项
 * @returns 规划结果
 */
export interface GenerateSessionsOptions {
  startDate: Date
  endDate: Date
  behaviorProfile: BehaviorProfile
  occupiedTimeSlots: Map<string, TimeSlot[]>  // 按日期组织的已占用时间段
  randomFn?: () => number
}

export function generateSessions(options: GenerateSessionsOptions): PlanningResult {
  const {
    startDate,
    endDate,
    behaviorProfile,
    occupiedTimeSlots,
    randomFn = Math.random
  } = options

  const sessions: SessionParams[] = []

  // 统计信息
  const stats = {
    totalDays: 0,
    activeDays: 0,
    skippedDays: 0,
    totalSessions: 0,
    shortSessions: 0,
    longSessions: 0,
    conflictedSessions: 0
  }

  // 计算活跃日比例
  const activeDaysRatio = calculateActiveDaysRatio(behaviorProfile.monthly_active_days)

  let currentDate = new Date(startDate)

  while (currentDate < endDate) {
    stats.totalDays++
    const dateKey = currentDate.toISOString().split('T')[0]

    // 随机决定这一天是否活跃
    if (!isActiveDay(activeDaysRatio, randomFn)) {
      stats.skippedDays++
      currentDate.setDate(currentDate.getDate() + 1)
      continue
    }

    stats.activeDays++

    // 随机选择这一天的会话数
    const sessionsPerDay = selectSessionsPerDay(behaviorProfile.daily_sessions, randomFn)

    for (let sessionIdx = 0; sessionIdx < sessionsPerDay; sessionIdx++) {
      // 决定是短会话还是长会话
      const isShort = isShortSession(behaviorProfile.short_session_ratio, randomFn)

      // 生成会话时长
      const durationRange = isShort
        ? behaviorProfile.short_session_duration
        : behaviorProfile.long_session_duration
      const durationSeconds = generateSessionDuration(durationRange, randomFn)

      // 在峰值时段内随机选择开始时间
      const startTime = generatePeakTimeStartTime(currentDate, randomFn)

      if (startTime >= endDate) break

      // 检查是否与现有会话冲突
      const daySlots = occupiedTimeSlots.get(dateKey) || []
      if (hasTimeConflict(startTime, durationSeconds, daySlots)) {
        stats.conflictedSessions++
        continue
      }

      // 添加到计划列表
      sessions.push({
        startTime,
        durationSeconds,
        isShortSession: isShort
      })

      stats.totalSessions++
      if (isShort) {
        stats.shortSessions++
      } else {
        stats.longSessions++
      }

      // 将新会话添加到占用时间段，避免后续冲突
      const sessionEnd = new Date(startTime.getTime() + durationSeconds * 1000)
      daySlots.push({ start: startTime, end: sessionEnd })
      occupiedTimeSlots.set(dateKey, daySlots)
    }

    currentDate.setDate(currentDate.getDate() + 1)
  }

  return { sessions, stats }
}
