# Co-munity 单元测试

本目录包含 Co-munity 项目的单元测试。

## 测试框架

- **测试框架**: Vitest 4.x
- **测试环境**: Node.js
- **覆盖率工具**: V8

## 运行测试

```bash
# 运行所有测试
npm test

# 运行测试并生成覆盖率报告
npm run test:coverage

# 以UI模式运行测试（带可视化界面）
npm run test:ui
```

## 测试文件

### planning-algorithm.test.ts

测试账号规划核心算法（`server/utils/planning-algorithm.ts`）。

#### 测试覆盖的功能模块：

**1. 基础函数测试**
- `calculateActiveDaysRatio` - 计算活跃日比例
- `isActiveDay` - 判断某天是否为活跃日
- `selectSessionsPerDay` - 选择每天的会话数量
- `isShortSession` - 判断是否为短会话
- `generateSessionDuration` - 生成会话时长
- `generatePeakTimeStartTime` - 在峰值时段生成开始时间

**2. 时间冲突检测测试**
- `hasTimeConflict` - 检测会话时间是否与已占用时间段冲突
  - 测试无冲突情况
  - 测试开始时间冲突
  - 测试结束时间冲突
  - 测试完全包含的冲突
  - 测试空占用列表

**3. 完整会话生成测试**
- `generateSessions` - 生成完整的会话计划
  - 基本会话生成
  - 统计信息准确性
  - 时间冲突避免
  - 短/长会话比例
  - 会话参数有效性
  - 边界条件（空时间范围）

#### 测试特点：

1. **依赖注入**: 所有使用随机数的函数都支持注入自定义随机数生成器，便于测试确定性结果
2. **纯函数**: 核心算法不涉及数据库操作，完全可测试
3. **完整覆盖**: 覆盖正常情况、边界情况和异常情况
4. **可读性强**: 使用清晰的测试描述和断言

## 架构设计

### 算法分离

账号规划功能被分为两层：

1. **核心算法层** (`server/utils/planning-algorithm.ts`)
   - 纯函数实现
   - 不依赖数据库
   - 易于测试
   - 可复用

2. **数据访问层** (`server/utils/planning.ts`)
   - 调用核心算法
   - 处理数据库读写
   - 加载配置文件
   - 业务流程编排

这种分离带来以下好处：
- ✅ 核心算法可独立测试
- ✅ 算法逻辑清晰可维护
- ✅ 测试不需要数据库
- ✅ 算法可在其他场景复用

## 测试用例说明

### 活跃日判断

```typescript
isActiveDay(activeDaysRatio, randomFn)
```

测试验证：
- 当随机数 ≤ 比例时，返回true（活跃日）
- 当随机数 > 比例时，返回false（非活跃日）
- 边界值正确处理

### 会话时长生成

```typescript
generateSessionDuration(durationRange, randomFn)
```

测试验证：
- 生成的时长在指定范围内
- 最小时长保证为15秒
- 随机性和分布均匀

### 时间冲突检测

```typescript
hasTimeConflict(sessionStart, sessionDuration, occupiedSlots)
```

测试验证：
- 正确识别时间段重叠
- 处理边界情况（刚好相邻）
- 空占用列表返回false

### 完整规划生成

```typescript
generateSessions(options)
```

测试验证：
- 生成合理数量的会话
- 统计信息准确（活跃天数、会话数、冲突数）
- 避免时间冲突
- 短/长会话比例符合配置
- 会话参数有效性

## 添加新测试

当添加新的规划算法功能时：

1. 在 `planning-algorithm.ts` 中实现纯函数
2. 在 `planning-algorithm.test.ts` 中添加对应测试
3. 确保测试覆盖正常、边界和异常情况
4. 使用依赖注入让测试结果可预测

示例：

```typescript
describe('新功能', () => {
  it('应该正确处理正常情况', () => {
    const result = myNewFunction(normalInput)
    expect(result).toBe(expectedOutput)
  })

  it('应该处理边界情况', () => {
    const result = myNewFunction(edgeCaseInput)
    expect(result).toBe(expectedEdgeCaseOutput)
  })

  it('应该处理异常情况', () => {
    expect(() => myNewFunction(invalidInput)).toThrow()
  })
})
```

## 持续集成

测试应该在以下时机运行：

- 提交代码前
- Pull Request 时
- 部署前
- 定期自动化运行

建议配置 Git pre-commit hook 自动运行测试。
