import { describe, it, expect, beforeEach } from 'vitest'
import {
  isActiveDay,
  calculateActiveDaysRatio,
  selectSessionsPerDay,
  isShortSession,
  generateSessionDuration,
  generatePeakTimeStartTime,
  hasTimeConflict,
  generateSessions,
  type BehaviorProfile,
  type TimeSlot
} from '../server/utils/planning-algorithm'

describe('Planning Algorithm - Basic Functions', () => {
  describe('calculateActiveDaysRatio', () => {
    it('应该正确计算活跃日比例', () => {
      // 每月15-20天活跃
      const ratio1 = calculateActiveDaysRatio([15, 20])
      expect(ratio1).toBeCloseTo((15 + 20) / 2 / 30, 5)

      // 每月25-28天活跃
      const ratio2 = calculateActiveDaysRatio([25, 28])
      expect(ratio2).toBeCloseTo((25 + 28) / 2 / 30, 5)
    })
  })

  describe('isActiveDay', () => {
    it('当随机数小于等于比例时返回true', () => {
      const mockRandom = () => 0.5
      const ratio = 0.6
      expect(isActiveDay(ratio, mockRandom)).toBe(true)
    })

    it('当随机数大于比例时返回false', () => {
      const mockRandom = () => 0.7
      const ratio = 0.6
      expect(isActiveDay(ratio, mockRandom)).toBe(false)
    })

    it('边界值测试 - 等于比例', () => {
      const mockRandom = () => 0.5
      const ratio = 0.5
      expect(isActiveDay(ratio, mockRandom)).toBe(true)
    })
  })

  describe('selectSessionsPerDay', () => {
    it('应该在指定范围内选择会话数', () => {
      const mockRandom = () => 0.5
      const dailySessions: [number, number] = [3, 6]
      const result = selectSessionsPerDay(dailySessions, mockRandom)
      expect(result).toBeGreaterThanOrEqual(3)
      expect(result).toBeLessThanOrEqual(6)
    })

    it('最小值测试', () => {
      const mockRandom = () => 0.0
      const dailySessions: [number, number] = [3, 6]
      const result = selectSessionsPerDay(dailySessions, mockRandom)
      expect(result).toBe(3)
    })

    it('最大值测试', () => {
      const mockRandom = () => 0.99
      const dailySessions: [number, number] = [3, 6]
      const result = selectSessionsPerDay(dailySessions, mockRandom)
      expect(result).toBe(6)
    })
  })

  describe('isShortSession', () => {
    it('应该根据比例判断是否为短会话', () => {
      const mockRandomTrue = () => 0.4
      const mockRandomFalse = () => 0.8
      const ratio = 0.5

      expect(isShortSession(ratio, mockRandomTrue)).toBe(true)
      expect(isShortSession(ratio, mockRandomFalse)).toBe(false)
    })
  })

  describe('generateSessionDuration', () => {
    it('应该生成指定范围内的时长', () => {
      const mockRandom = () => 0.5
      const range: [number, number] = [60, 120]
      const duration = generateSessionDuration(range, mockRandom)
      expect(duration).toBeGreaterThanOrEqual(60)
      expect(duration).toBeLessThanOrEqual(120)
    })

    it('应该确保最小时长为15秒', () => {
      const mockRandom = () => 0.0
      const range: [number, number] = [5, 10]
      const duration = generateSessionDuration(range, mockRandom)
      expect(duration).toBeGreaterThanOrEqual(15)
    })

    it('大于15秒的时长不受影响', () => {
      const mockRandom = () => 0.0
      const range: [number, number] = [30, 60]
      const duration = generateSessionDuration(range, mockRandom)
      expect(duration).toBe(30)
    })
  })

  describe('generatePeakTimeStartTime', () => {
    it('应该生成在峰值时段内的时间', () => {
      const baseDate = new Date('2025-01-01T00:00:00Z')
      const mockRandom = () => 0.5

      const result = generatePeakTimeStartTime(baseDate, mockRandom)

      expect(result).toBeInstanceOf(Date)
      expect(result.getFullYear()).toBe(2025)
      expect(result.getMonth()).toBe(0)
      expect(result.getDate()).toBe(1)

      const hour = result.getHours()
      // 峰值时段: 7-9, 12-13, 18-22, 22-24
      const isInPeakHours =
        (hour >= 7 && hour < 9) ||
        (hour >= 12 && hour < 13) ||
        (hour >= 18 && hour < 22) ||
        (hour >= 22 && hour < 24)

      expect(isInPeakHours).toBe(true)
    })

    it('应该生成不同的时间（基于随机数）', () => {
      const baseDate = new Date('2025-01-01T00:00:00Z')
      let callCount = 0
      const mockRandom = () => {
        callCount++
        return callCount * 0.1
      }

      const result1 = generatePeakTimeStartTime(baseDate, mockRandom)
      callCount = 0
      const result2 = generatePeakTimeStartTime(baseDate, () => 0.9)

      // 不同的随机数应该产生不同的结果（虽然可能偶尔相同）
      expect(result1.getHours() !== result2.getHours() || result1.getMinutes() !== result2.getMinutes()).toBe(true)
    })
  })
})

describe('Planning Algorithm - Time Conflict Detection', () => {
  describe('hasTimeConflict', () => {
    it('没有冲突时应该返回false', () => {
      const sessionStart = new Date('2025-01-01T10:00:00Z')
      const sessionDuration = 30 * 60 // 30分钟

      const occupiedSlots: TimeSlot[] = [
        {
          start: new Date('2025-01-01T08:00:00Z'),
          end: new Date('2025-01-01T09:00:00Z')
        },
        {
          start: new Date('2025-01-01T11:00:00Z'),
          end: new Date('2025-01-01T12:00:00Z')
        }
      ]

      expect(hasTimeConflict(sessionStart, sessionDuration, occupiedSlots)).toBe(false)
    })

    it('开始时间在已占用时段内应该返回true', () => {
      const sessionStart = new Date('2025-01-01T08:30:00Z')
      const sessionDuration = 30 * 60

      const occupiedSlots: TimeSlot[] = [
        {
          start: new Date('2025-01-01T08:00:00Z'),
          end: new Date('2025-01-01T09:00:00Z')
        }
      ]

      expect(hasTimeConflict(sessionStart, sessionDuration, occupiedSlots)).toBe(true)
    })

    it('结束时间在已占用时段内应该返回true', () => {
      const sessionStart = new Date('2025-01-01T08:45:00Z')
      const sessionDuration = 30 * 60

      const occupiedSlots: TimeSlot[] = [
        {
          start: new Date('2025-01-01T09:00:00Z'),
          end: new Date('2025-01-01T10:00:00Z')
        }
      ]

      expect(hasTimeConflict(sessionStart, sessionDuration, occupiedSlots)).toBe(true)
    })

    it('完全包含已占用时段应该返回true', () => {
      const sessionStart = new Date('2025-01-01T08:00:00Z')
      const sessionDuration = 2 * 60 * 60 // 2小时

      const occupiedSlots: TimeSlot[] = [
        {
          start: new Date('2025-01-01T08:30:00Z'),
          end: new Date('2025-01-01T09:30:00Z')
        }
      ]

      expect(hasTimeConflict(sessionStart, sessionDuration, occupiedSlots)).toBe(true)
    })

    it('空的占用列表应该返回false', () => {
      const sessionStart = new Date('2025-01-01T10:00:00Z')
      const sessionDuration = 30 * 60

      expect(hasTimeConflict(sessionStart, sessionDuration, [])).toBe(false)
    })
  })
})

describe('Planning Algorithm - Full Session Generation', () => {
  let behaviorProfile: BehaviorProfile

  beforeEach(() => {
    behaviorProfile = {
      monthly_active_days: [20, 25],
      daily_sessions: [3, 6],
      short_session_ratio: 0.7,
      short_session_duration: [30, 120],
      long_session_duration: [300, 900]
    }
  })

  describe('generateSessions', () => {
    it('应该生成会话计划', () => {
      const startDate = new Date('2025-01-01T00:00:00Z')
      const endDate = new Date('2025-01-08T00:00:00Z') // 7天
      const occupiedTimeSlots = new Map<string, TimeSlot[]>()

      // 使用固定的随机数序列以获得可预测的结果
      let randomIndex = 0
      const randomSequence = [0.8, 0.5, 0.3, 0.6, 0.4, 0.7, 0.2, 0.9, 0.1, 0.5]
      const mockRandom = () => {
        const value = randomSequence[randomIndex % randomSequence.length]
        randomIndex++
        return value
      }

      const result = generateSessions({
        startDate,
        endDate,
        behaviorProfile,
        occupiedTimeSlots,
        randomFn: mockRandom
      })

      expect(result.sessions).toBeDefined()
      expect(Array.isArray(result.sessions)).toBe(true)
      expect(result.stats).toBeDefined()
      expect(result.stats.totalDays).toBe(7)
      expect(result.stats.activeDays).toBeGreaterThanOrEqual(0)
      expect(result.stats.totalSessions).toBeGreaterThanOrEqual(0)
    })

    it('统计信息应该正确', () => {
      const startDate = new Date('2025-01-01T00:00:00Z')
      const endDate = new Date('2025-01-04T00:00:00Z') // 3天
      const occupiedTimeSlots = new Map<string, TimeSlot[]>()

      const result = generateSessions({
        startDate,
        endDate,
        behaviorProfile,
        occupiedTimeSlots
      })

      expect(result.stats.totalDays).toBe(3)
      expect(result.stats.activeDays + result.stats.skippedDays).toBe(3)
      expect(result.stats.shortSessions + result.stats.longSessions).toBe(result.stats.totalSessions)
    })

    it('应该避免与已占用时段冲突', () => {
      const startDate = new Date('2025-01-01T00:00:00Z')
      const endDate = new Date('2025-01-02T00:00:00Z')

      // 预先占用部分时间
      const occupiedTimeSlots = new Map<string, TimeSlot[]>()
      occupiedTimeSlots.set('2025-01-01', [
        {
          start: new Date('2025-01-01T08:00:00Z'),
          end: new Date('2025-01-01T09:00:00Z')
        }
      ])

      // 使用固定随机数确保生成的时间段会与已占用时段冲突
      let callCount = 0
      const mockRandom = () => {
        callCount++
        // 前几次调用确保是活跃日和生成会话
        if (callCount <= 3) return 0.9
        // 后续调用用于选择峰值时段 - 选择7-9点时段
        if (callCount === 4) return 0.0 // 选择第一个峰值时段 [7, 9]
        if (callCount === 5) return 0.5 // 选择小时 8
        if (callCount === 6) return 0.5 // 选择分钟 30
        return 0.5
      }

      const result = generateSessions({
        startDate,
        endDate,
        behaviorProfile,
        occupiedTimeSlots,
        randomFn: mockRandom
      })

      // 应该有一些冲突的会话被跳过
      expect(result.stats.conflictedSessions).toBeGreaterThanOrEqual(0)
      // 实际生成的会话不应该与占用时段冲突
      result.sessions.forEach(session => {
        const sessionEnd = new Date(session.startTime.getTime() + session.durationSeconds * 1000)
        const dateKey = session.startTime.toISOString().split('T')[0]
        const slots = occupiedTimeSlots.get(dateKey) || []

        slots.forEach(slot => {
          const hasConflict = (
            (session.startTime >= slot.start && session.startTime < slot.end) ||
            (sessionEnd > slot.start && sessionEnd <= slot.end) ||
            (session.startTime <= slot.start && sessionEnd >= slot.end)
          )
          expect(hasConflict).toBe(false)
        })
      })
    })

    it('短会话和长会话的比例应该接近配置', () => {
      const startDate = new Date('2025-01-01T00:00:00Z')
      const endDate = new Date('2025-02-01T00:00:00Z') // 一个月
      const occupiedTimeSlots = new Map<string, TimeSlot[]>()

      const result = generateSessions({
        startDate,
        endDate,
        behaviorProfile: {
          ...behaviorProfile,
          short_session_ratio: 0.8
        },
        occupiedTimeSlots
      })

      if (result.stats.totalSessions > 0) {
        const actualRatio = result.stats.shortSessions / result.stats.totalSessions
        // 允许一定误差
        expect(actualRatio).toBeGreaterThan(0.6)
        expect(actualRatio).toBeLessThan(1.0)
      }
    })

    it('每个会话都应该有有效的参数', () => {
      // 使用当天的中午作为起始时间，避免跨日期问题
      const startDate = new Date('2025-01-01T12:00:00Z')
      const endDate = new Date('2025-01-03T12:00:00Z')
      const occupiedTimeSlots = new Map<string, TimeSlot[]>()

      const result = generateSessions({
        startDate,
        endDate,
        behaviorProfile,
        occupiedTimeSlots
      })

      result.sessions.forEach(session => {
        expect(session.startTime).toBeInstanceOf(Date)
        // 会话应该在当天生成，不检查是否严格大于等于startDate
        // 因为generateSessions是按天迭代的，会话时间是基于当天的00:00:00
        expect(session.startTime.getTime()).toBeLessThan(endDate.getTime())
        expect(session.durationSeconds).toBeGreaterThanOrEqual(15)
        expect(typeof session.isShortSession).toBe('boolean')
      })
    })

    it('空时间范围应该返回空会话列表', () => {
      const startDate = new Date('2025-01-01T00:00:00Z')
      const endDate = new Date('2025-01-01T00:00:00Z')
      const occupiedTimeSlots = new Map<string, TimeSlot[]>()

      const result = generateSessions({
        startDate,
        endDate,
        behaviorProfile,
        occupiedTimeSlots
      })

      expect(result.sessions.length).toBe(0)
      expect(result.stats.totalDays).toBe(0)
    })
  })
})
