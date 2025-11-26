<template>
  <div class="system-logs-container">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <h2>系统日志</h2>
          <div class="filter-controls">
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              @change="handleDateRangeChange"
            />
            <el-select
              v-model="selectedLevel"
              placeholder="日志级别"
              clearable
              @change="handleFilterChange"
              style="width: 120px; margin-left: 10px"
            >
              <el-option label="INFO" value="INFO" />
              <el-option label="WARN" value="WARN" />
              <el-option label="ERROR" value="ERROR" />
            </el-select>
            <el-select
              v-model="selectedCategory"
              placeholder="日志分类"
              clearable
              @change="handleFilterChange"
              style="width: 120px; margin-left: 10px"
            >
              <el-option label="JOB" value="JOB" />
              <el-option label="API" value="API" />
              <el-option label="WORKER" value="WORKER" />
              <el-option label="SYSTEM" value="SYSTEM" />
            </el-select>
            <el-button
              type="primary"
              @click="handleRefresh"
              :icon="Refresh"
              style="margin-left: 10px"
            >
              刷新
            </el-button>
          </div>
        </div>
      </template>

      <el-scrollbar height="calc(100vh - 250px)" @scroll="handleScroll">
        <div v-if="loading && logs.length === 0" class="loading-container">
          <el-icon class="is-loading" :size="40"><Loading /></el-icon>
          <p>加载中...</p>
        </div>

        <div v-else-if="logs.length === 0" class="empty-container">
          <el-empty description="暂无日志数据" />
        </div>

        <div v-else class="logs-list">
          <div
            v-for="log in logs"
            :key="log.id"
            class="log-item"
            :class="`log-${log.level.toLowerCase()}`"
          >
            <div class="log-content">
              <div class="log-main">
                <el-tag size="small" effect="plain" class="log-time-badge">
                  {{ formatDateTime(log.createdAt) }}
                </el-tag>
                <el-tag
                  :type="getLevelTagType(log.level)"
                  size="small"
                  effect="dark"
                >
                  {{ log.level }}
                </el-tag>
                <el-tag size="small" effect="plain">
                  {{ log.category }}
                </el-tag>
                <span class="log-message">{{ log.message }}</span>
              </div>
              <el-popover
                v-if="log.details"
                placement="left"
                :width="600"
                trigger="click"
              >
                <template #reference>
                  <el-button size="small" text type="primary" class="details-btn">
                    详细信息
                  </el-button>
                </template>
                <div class="details-content">
                  <pre>{{ formatDetails(log.details) }}</pre>
                </div>
              </el-popover>
            </div>
          </div>

          <div v-if="loadingMore" class="loading-more">
            <el-icon class="is-loading"><Loading /></el-icon>
            <span>加载更多...</span>
          </div>

          <div v-if="!hasMore && logs.length > 0" class="no-more">
            - 没有更多日志了 -
          </div>
        </div>
      </el-scrollbar>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, Loading } from '@element-plus/icons-vue'

interface SystemLog {
  id: number
  level: string
  category: string
  message: string
  details: string | null
  createdAt: string
}

const logs = ref<SystemLog[]>([])
const loading = ref(false)
const loadingMore = ref(false)
const hasMore = ref(true)
const offset = ref(0)
const limit = 50

const dateRange = ref<[string, string] | null>(null)
const selectedLevel = ref<string>('')
const selectedCategory = ref<string>('')

// 获取日志
const fetchLogs = async (isLoadMore = false) => {
  if (isLoadMore) {
    loadingMore.value = true
  } else {
    loading.value = true
    offset.value = 0
    logs.value = []
  }

  try {
    const params: any = {
      limit,
      offset: offset.value
    }

    if (dateRange.value && dateRange.value.length === 2) {
      params.startDate = dateRange.value[0]
      params.endDate = dateRange.value[1]
    }

    if (selectedLevel.value) {
      params.level = selectedLevel.value
    }

    if (selectedCategory.value) {
      params.category = selectedCategory.value
    }

    const response = await $fetch('/api/system-logs', {
      method: 'GET',
      params
    })

    if (response.success) {
      if (isLoadMore) {
        logs.value = [...logs.value, ...response.data]
      } else {
        logs.value = response.data
      }

      hasMore.value = response.pagination.hasMore
      offset.value += response.data.length
    }
  } catch (error: any) {
    ElMessage.error(error.data?.message || '获取日志失败')
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

// 处理滚动事件
const handleScroll = (scrollInfo: { scrollTop: number; scrollLeft: number }) => {
  const scrollbar = document.querySelector('.el-scrollbar__wrap')
  if (!scrollbar) return

  const scrollHeight = scrollbar.scrollHeight
  const clientHeight = scrollbar.clientHeight
  const scrollTop = scrollInfo.scrollTop

  // 当滚动到底部附近（距离底部100px）时加载更多
  if (scrollHeight - scrollTop - clientHeight < 100) {
    if (hasMore.value && !loadingMore.value && !loading.value) {
      fetchLogs(true)
    }
  }
}

// 处理日期范围变化
const handleDateRangeChange = () => {
  fetchLogs()
}

// 处理过滤条件变化
const handleFilterChange = () => {
  fetchLogs()
}

// 刷新
const handleRefresh = () => {
  fetchLogs()
}

// 获取级别标签类型
const getLevelTagType = (level: string) => {
  switch (level) {
    case 'INFO':
      return 'info'
    case 'WARN':
      return 'warning'
    case 'ERROR':
      return 'danger'
    default:
      return 'info'
  }
}

// 格式化日期时间
const formatDateTime = (date: string) => {
  return new Date(date).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

// 格式化详细信息
const formatDetails = (details: string) => {
  try {
    return JSON.stringify(JSON.parse(details), null, 2)
  } catch {
    return details
  }
}

onMounted(() => {
  fetchLogs()
})
</script>

<style scoped>
.system-logs-container {
  padding: 16px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.filter-controls {
  display: flex;
  align-items: center;
}

.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  color: #909399;
}

.loading-container p {
  margin-top: 16px;
  font-size: 14px;
}

.empty-container {
  padding: 40px 0;
}

.logs-list {
  padding: 4px 0;
}

.log-item {
  padding: 6px 10px;
  margin-bottom: 4px;
  border-radius: 4px;
  border: 1px solid #e4e7ed;
  background: #fff;
  transition: all 0.3s;
}

.log-item:hover {
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.log-item.log-info {
  border-left: 3px solid #909399;
}

.log-item.log-warn {
  border-left: 3px solid #e6a23c;
}

.log-item.log-error {
  border-left: 3px solid #f56c6c;
}

.log-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.log-main {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.log-time-badge {
  flex-shrink: 0;
  font-size: 11px;
  font-family: 'Courier New', monospace;
}

.log-message {
  font-size: 13px;
  color: #303133;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
  margin-left: 8px;
}

.details-btn {
  flex-shrink: 0;
  font-size: 12px;
  padding: 0 8px;
}

.details-content {
  max-height: 500px;
  overflow: auto;
}

.details-content pre {
  margin: 0;
  padding: 12px;
  background: #f5f7fa;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: #606266;
}

.loading-more {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  color: #909399;
  font-size: 14px;
}

.loading-more .el-icon {
  margin-right: 8px;
}

.no-more {
  text-align: center;
  padding: 20px;
  color: #c0c4cc;
  font-size: 13px;
}
</style>
