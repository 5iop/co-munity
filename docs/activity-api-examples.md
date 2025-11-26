# 活动记录API使用示例

本文档提供活动记录API的实际使用示例。

## API端点

### 1. Agent回调API

**端点**: `POST /api/activities/callback`

用于agent在执行活动后记录结果。

### 2. 告警查询API

**端点**: `GET /api/activities/alerts`

查询WARNING、ERROR、CRITICAL级别的活动。

## 使用示例

### 示例1：记录正常的浏览活动

```typescript
const response = await fetch('/api/activities/callback', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'BROWSE',
    status: 'COMPLETED',
    success: true,
    targetUrl: 'https://co-facebook.com/feed'
  })
})

const result = await response.json()
// {
//   success: true,
//   data: {
//     activityId: 789,
//     status: 'COMPLETED',
//     level: 'INFO'
//   }
// }
```

### 示例2：记录点赞操作（UPVOTE）

```typescript
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'UPVOTE',
    status: 'COMPLETED',
    success: true,
    targetUrl: 'https://co-reddit.com/r/technology/post/12345',
    targetId: 'post_12345',
    metadata: {
      voteType: 'upvote',
      postTitle: 'Interesting tech discussion',
      subreddit: 'technology'
    }
  })
})
```

### 示例3：记录评论操作

```typescript
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'COMMENT',
    status: 'COMPLETED',
    success: true,
    targetUrl: 'https://co-twitter.com/post/67890',
    targetId: 'tweet_67890',
    content: 'Great point! I completely agree with this perspective.',
    metadata: {
      commentLength: 55,
      hasHashtags: false,
      hasMentions: false
    }
  })
})
```

### 示例4：记录封禁事件（CRITICAL级别）

```typescript
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'BAN',
    level: 'CRITICAL',
    status: 'COMPLETED',
    success: false,
    errorMessage: 'Account has been permanently banned',
    targetUrl: 'https://co-facebook.com/account/settings',
    metadata: {
      banType: 'permanent',
      banReason: 'Violation of community standards',
      appealAvailable: true,
      appealUrl: 'https://co-facebook.com/appeals',
      detectedAt: new Date().toISOString()
    }
  })
})
```

### 示例5：记录操作失败（ERROR级别）

```typescript
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'POST',
    level: 'ERROR',
    status: 'FAILED',
    success: false,
    errorMessage: 'API request timeout after 30 seconds',
    content: 'Failed post content...',
    metadata: {
      errorCode: 'TIMEOUT',
      retryable: true,
      attemptNumber: 2,
      maxAttempts: 3
    }
  })
})
```

### 示例6：记录频率限制警告（WARNING级别）

```typescript
await fetch('/api/activities/callback', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    sessionId: 123,
    accountId: 456,
    activityType: 'LIKE',
    level: 'WARNING',
    status: 'COMPLETED',
    success: true,
    targetUrl: 'https://co-twitter.com/post/11111',
    metadata: {
      rateLimitWarning: true,
      remainingQuota: 5,
      quotaResetAt: new Date(Date.now() + 3600000).toISOString(),
      message: 'Approaching rate limit'
    }
  })
})
```

### 示例7：查询所有告警

```typescript
const response = await fetch('/api/activities/alerts?page=1&limit=20')
const data = await response.json()

// {
//   success: true,
//   data: [
//     {
//       id: 1,
//       sessionId: 123,
//       accountId: 456,
//       activityType: 'BAN',
//       level: 'CRITICAL',
//       status: 'COMPLETED',
//       success: false,
//       errorMessage: '...',
//       executedAt: '2025-01-01T10:00:00Z',
//       account: { id: 456, username: 'user123', ... },
//       session: { id: 123, ... }
//     },
//     // ... more activities
//   ],
//   pagination: {
//     page: 1,
//     limit: 20,
//     total: 45
//   },
//   stats: {
//     WARNING: 15,
//     ERROR: 25,
//     CRITICAL: 5
//   }
// }
```

### 示例8：查询特定账号的CRITICAL告警

```typescript
const response = await fetch('/api/activities/alerts?level=CRITICAL&accountId=456')
const data = await response.json()

// 返回该账号的所有严重告警
```

## 集成到Worker

在worker中集成活动记录：

```typescript
// server/workers/job-worker.js

async function executeActivity(activity) {
  try {
    // 执行实际操作
    const result = await callPlatformAPI(activity)

    // 判断告警级别
    let level = 'INFO'
    let errorMessage = null

    if (result.banned) {
      level = 'CRITICAL'
      errorMessage = 'Account has been banned'
    } else if (result.error) {
      if (result.error.code === 'RATE_LIMIT') {
        level = 'WARNING'
        errorMessage = 'Rate limit warning'
      } else {
        level = 'ERROR'
        errorMessage = result.error.message
      }
    }

    // 调用回调API记录结果
    await fetch('http://localhost:3000/api/activities/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: activity.sessionId,
        accountId: activity.accountId,
        activityType: activity.activityType,
        level,
        status: result.success ? 'COMPLETED' : 'FAILED',
        success: result.success,
        errorMessage,
        targetUrl: activity.targetUrl,
        targetId: result.targetId,
        content: activity.content,
        responseData: result.data,
        metadata: {
          executionTime: result.executionTime,
          ...result.metadata
        }
      })
    })

    return result
  } catch (error) {
    // 处理异常
    await fetch('http://localhost:3000/api/activities/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: activity.sessionId,
        accountId: activity.accountId,
        activityType: activity.activityType,
        level: 'ERROR',
        status: 'FAILED',
        success: false,
        errorMessage: error.message,
        metadata: {
          errorType: error.name,
          errorStack: error.stack
        }
      })
    })

    throw error
  }
}
```

## 测试脚本

创建测试脚本测试API：

```bash
# 创建 scripts/test-activity-api.js
```

```javascript
// scripts/test-activity-api.js
const BASE_URL = 'http://localhost:3000'

async function testActivityCallback() {
  console.log('Testing activity callback API...')

  const response = await fetch(`${BASE_URL}/api/activities/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: 1,
      accountId: 1,
      activityType: 'BROWSE',
      status: 'COMPLETED',
      success: true,
      targetUrl: 'https://co-facebook.com/feed'
    })
  })

  const result = await response.json()
  console.log('Result:', result)
}

async function testAlertsQuery() {
  console.log('Testing alerts query API...')

  const response = await fetch(`${BASE_URL}/api/activities/alerts`)
  const result = await response.json()
  console.log('Alerts:', result)
}

async function main() {
  await testActivityCallback()
  await testAlertsQuery()
}

main()
```

运行测试：
```bash
node scripts/test-activity-api.js
```

## 注意事项

1. **认证**：生产环境中应该为回调API添加认证机制
2. **幂等性**：同一个活动多次调用应该考虑幂等性
3. **批量操作**：大量活动记录可以考虑批量API
4. **监控**：CRITICAL级别的活动应该及时处理
5. **清理**：定期清理过期的活动记录
