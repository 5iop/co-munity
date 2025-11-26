<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">上线时间</h2>
        <p class="page-subtitle">查看账号上线时间和活动记录</p>
      </div>
      <el-button @click="loadSessions" :loading="loading" size="large">
        刷新
      </el-button>
    </div>

    <el-card class="filter-card" shadow="never">
      <div class="filter-form">
        <div class="filter-item">
          <span class="filter-label">账号</span>
          <el-select v-model="filters.account_id" @change="loadSessions">
            <el-option label="全部" value="all" />
            <el-option
              v-for="account in accountsList"
              :key="account.id"
              :label="`${getPlatformLabel(account.platform)}/${account.username}`"
              :value="account.id"
            />
          </el-select>
        </div>
        <div class="filter-item">
          <span class="filter-label">状态</span>
          <el-select v-model="filters.status" @change="loadSessions">
            <el-option label="全部" value="all" />
            <el-option label="待执行" value="PENDING" />
            <el-option label="进行中" value="ACTIVE" />
            <el-option label="已完成" value="COMPLETED" />
            <el-option label="失败" value="FAILED" />
          </el-select>
        </div>
        <div class="filter-item">
          <span class="filter-label">平台</span>
          <el-select v-model="filters.platform" @change="loadSessions">
            <el-option label="全部" value="all" />
            <el-option
              v-for="platform in platformsList"
              :key="platform.value"
              :label="platform.label"
              :value="platform.value"
            />
          </el-select>
        </div>
      </div>
    </el-card>

    <el-card class="table-card" shadow="never">
      <el-table
        :data="sessions"
        v-loading="loading"
        stripe
        class="sessions-table"
        row-key="id"
        :expand-row-keys="expandedRows"
        @expand-change="handleExpandChange"
      >
        <el-table-column type="expand">
          <template #default="{ row }">
            <div class="expand-content">
              <h4 class="expand-title">活动记录</h4>
              <el-table :data="row.activities" stripe>
                <el-table-column prop="activityType" label="活动类型" width="130">
                  <template #default="{ row: activity }">
                    <el-tag :type="getActivityTypeTag(activity.activityType)" size="small">
                      {{ getActivityTypeName(activity.activityType) }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="level" label="告警级别" width="100">
                  <template #default="{ row: activity }">
                    <el-tag
                      v-if="activity.level && activity.level !== 'INFO'"
                      :type="getAlertLevelTag(activity.level)"
                      size="small"
                      :class="{ 'alert-critical': activity.level === 'CRITICAL' }"
                    >
                      {{ getAlertLevelName(activity.level) }}
                    </el-tag>
                    <span v-else class="text-muted">-</span>
                  </template>
                </el-table-column>
                <el-table-column prop="targetUrl" label="目标链接" min-width="180" show-overflow-tooltip />
                <el-table-column prop="content" label="内容" min-width="130" show-overflow-tooltip />
                <el-table-column prop="success" label="状态" width="90">
                  <template #default="{ row: activity }">
                    <el-tag :type="activity.success ? 'success' : 'danger'" size="small">
                      {{ activity.success ? '成功' : '失败' }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="executedAt" label="执行时间" width="160">
                  <template #default="{ row: activity }">
                    {{ activity.executedAt ? formatTimestamp(activity.executedAt) : '未执行' }}
                  </template>
                </el-table-column>
              </el-table>
              <div v-if="!row.activities || row.activities.length === 0" class="no-activities">
                暂无活动记录
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="platform" label="平台" width="150">
          <template #default="{ row }">
            {{ getPlatformLabel(row.platform) }}
          </template>
        </el-table-column>
        <el-table-column prop="username" label="账号" />
        <el-table-column prop="status" label="状态" width="120">
          <template #default="{ row }">
            <span v-if="isSessionExpired(row)" class="status-badge status-expired">
              已过期
            </span>
            <span v-else :class="`status-badge status-${row.status.toLowerCase()}`">
              {{ getStatusName(row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="startTime" label="开始时间" width="180">
          <template #default="{ row }">
            {{ formatTimestamp(row.startTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="endTime" label="结束时间" width="180">
          <template #default="{ row }">
            {{ row.endTime ? formatTimestamp(row.endTime) : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="plannedDuration" label="计划时长" width="100">
          <template #default="{ row }">
            {{ row.plannedDuration }} 分钟
          </template>
        </el-table-column>
        <el-table-column prop="actualDuration" label="实际时长" width="100">
          <template #default="{ row }">
            {{ row.actualDuration ? `${row.actualDuration} 分钟` : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <div v-if="row.status === 'PENDING'">
              <el-button size="small" @click="openEditDialog(row)">编辑</el-button>
              <el-button size="small" type="danger" @click="deleteSession(row)">删除</el-button>
            </div>
            <span v-else class="no-action">-</span>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="pagination.page"
          :page-size="pagination.limit"
          :total="pagination.total"
          layout="total, prev, pager, next"
          @current-change="loadSessions"
        />
      </div>
    </el-card>

    <!-- 编辑对话框 -->
    <el-dialog
      v-model="showEditDialog"
      title="编辑上线时间"
      width="500px"
    >
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="开始时间">
          <el-date-picker
            v-model="editForm.startTime"
            type="datetime"
            placeholder="选择开始时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="计划时长">
          <el-input-number
            v-model="editForm.plannedDuration"
            :min="1"
            :max="180"
            placeholder="分钟"
            style="width: 100%"
          />
          <span style="margin-left: 10px; color: #909399;">分钟</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showEditDialog = false">取消</el-button>
        <el-button type="primary" @click="saveEdit" :loading="saving">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const { platforms: platformsList, loadPlatforms, getPlatformLabel } = usePlatforms()

const loading = ref(false)
const saving = ref(false)
const sessions = ref<any[]>([])
const accountsList = ref<any[]>([])
const expandedRows = ref<number[]>([])

// 编辑相关
const showEditDialog = ref(false)
const editingSessionId = ref<number | null>(null)
const editForm = reactive({
  startTime: '',
  plannedDuration: 30
})

const pagination = reactive({
  page: 1,
  limit: 20,
  total: 0
})

const filters = reactive({
  account_id: 'all',
  status: 'all',
  platform: 'all'
})

async function loadAccounts() {
  try {
    const res = await $fetch('/api/accounts?limit=100') as any
    accountsList.value = res.data
  } catch (error) {
    console.error('Failed to load accounts:', error)
  }
}

async function loadSessions() {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: pagination.page.toString(),
      limit: pagination.limit.toString()
    })
    if (filters.account_id && filters.account_id !== 'all') params.append('account_id', filters.account_id.toString())
    if (filters.status && filters.status !== 'all') params.append('status', filters.status)
    if (filters.platform && filters.platform !== 'all') params.append('platform', filters.platform)

    const res = await $fetch(`/api/sessions?${params}`) as any
    sessions.value = res.data.map((session: any) => ({
      ...session,
      activities: []
    }))
    pagination.total = res.pagination.total
  } catch (error) {
    ElMessage.error('加载上线时间失败')
  } finally {
    loading.value = false
  }
}

async function handleExpandChange(row: any, expandedRowsList: any[]) {
  if (expandedRowsList.find((r: any) => r.id === row.id)) {
    // 展开，加载活动记录
    try {
      const res = await $fetch(`/api/sessions/${row.id}/activities`) as any
      const sessionIndex = sessions.value.findIndex(s => s.id === row.id)
      if (sessionIndex !== -1) {
        sessions.value[sessionIndex].activities = res.data
      }
    } catch (error) {
      ElMessage.error('加载活动记录失败')
    }
  }
}

function getStatusName(status: string) {
  const statusMap: Record<string, string> = {
    'PENDING': '待执行',
    'ACTIVE': '进行中',
    'COMPLETED': '已完成',
    'FAILED': '失败'
  }
  return statusMap[status] || status
}

function getActivityTypeName(type: string) {
  const typeMap: Record<string, string> = {
    'BROWSE': '浏览',
    'LIKE': '点赞',
    'UPVOTE': '👍向上',
    'DOWNVOTE': '👎向下',
    'COMMENT': '评论',
    'POST': '发帖',
    'SHARE': '分享',
    'FOLLOW': '关注',
    'UNFOLLOW': '取消关注',
    'UNLIKE': '取消点赞',
    'BAN': '封禁',
    'UNBAN': '解封',
    'REPORT': '举报'
  }
  return typeMap[type] || type
}

function getActivityTypeTag(type: string) {
  const tagMap: Record<string, string> = {
    'BROWSE': 'info',
    'LIKE': 'success',
    'UPVOTE': 'success',
    'DOWNVOTE': 'warning',
    'COMMENT': 'primary',
    'POST': 'warning',
    'SHARE': 'primary',
    'FOLLOW': 'success',
    'UNFOLLOW': 'info',
    'UNLIKE': 'info',
    'BAN': 'danger',
    'UNBAN': 'success',
    'REPORT': 'warning'
  }
  return tagMap[type] || 'info'
}

function getAlertLevelName(level: string) {
  const levelMap: Record<string, string> = {
    'INFO': '-',
    'WARNING': '⚠️ 警告',
    'ERROR': '❌ 错误',
    'CRITICAL': '🚨 严重'
  }
  return levelMap[level] || level
}

function getAlertLevelTag(level: string) {
  const tagMap: Record<string, string> = {
    'INFO': 'info',
    'WARNING': 'warning',
    'ERROR': 'danger',
    'CRITICAL': 'danger'
  }
  return tagMap[level] || 'info'
}

function formatTimestamp(ts: any) {
  if (!ts) return '-'
  return dayjs(ts).format('YYYY-MM-DD HH:mm:ss')
}

// 判断session是否过期（开始时间早于当前时间30分钟）
function isSessionExpired(session: any): boolean {
  if (session.status !== 'PENDING') return false
  const startTime = new Date(session.startTime).getTime()
  const now = Date.now()
  const thirtyMinutesAgo = now - 30 * 60 * 1000
  return startTime < thirtyMinutesAgo
}

// 打开编辑对话框
function openEditDialog(session: any) {
  editingSessionId.value = session.id
  editForm.startTime = dayjs(session.startTime).format('YYYY-MM-DD HH:mm:ss')
  editForm.plannedDuration = session.plannedDuration
  showEditDialog.value = true
}

// 保存编辑
async function saveEdit() {
  if (!editingSessionId.value) return

  saving.value = true
  try {
    await $fetch(`/api/sessions/${editingSessionId.value}`, {
      method: 'PUT',
      body: {
        start_time: editForm.startTime,
        planned_duration: editForm.plannedDuration
      }
    })
    ElMessage.success('上线时间已更新')
    showEditDialog.value = false
    loadSessions()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '更新失败')
  } finally {
    saving.value = false
  }
}

// 删除session
async function deleteSession(session: any) {
  try {
    await ElMessageBox.confirm(
      `确定要删除此上线时间吗？该操作将同时删除所有关联的活动记录。`,
      '删除确认',
      {
        confirmButtonText: '确定删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    await $fetch(`/api/sessions/${session.id}`, {
      method: 'DELETE'
    })
    ElMessage.success('上线时间已删除')
    loadSessions()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error(error.data?.message || '删除失败')
    }
  }
}

onMounted(() => {
  loadPlatforms()
  loadAccounts()
  loadSessions()
  // 自动刷新
  setInterval(loadSessions, 10000)
})
</script>

<style scoped>
.page-container {
  width: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
}

.page-title {
  font-size: 28px;
  font-weight: 700;
  color: #2c3e50;
  margin: 0 0 4px 0;
  background: none;
}

.page-subtitle {
  font-size: 14px;
  color: #909399;
  margin: 0;
}

.filter-card {
  margin-bottom: 20px;
  border-radius: 0;
  border: 1px solid #bdc3c7;
}

.filter-card :deep(.el-card__body) {
  padding: 20px;
}

.filter-form {
  display: flex;
  gap: 20px;
  align-items: center;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.filter-label {
  font-size: 14px;
  color: #606266;
  white-space: nowrap;
}

.filter-item .el-select {
  min-width: 150px;
}

.table-card {
  border-radius: 0;
  border: 1px solid #bdc3c7;
}

.table-card :deep(.el-card__body) {
  padding: 0;
}

.sessions-table {
  border-radius: 0;
}

.sessions-table :deep(th) {
  background: #ecf0f1 !important;
  font-weight: 600;
  color: #606266;
}

.sessions-table :deep(.el-table__row:hover) {
  background: #f8f9fa;
}

.expand-content {
  padding: 20px;
  background: #f8f9fa;
}

.expand-title {
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
  margin: 0 0 16px 0;
  padding-left: 12px;
  border-left: 3px solid #3498db;
}

.no-activities {
  padding: 40px;
  text-align: center;
  color: #909399;
  font-size: 14px;
}

.pagination-wrapper {
  padding: 20px;
  display: flex;
  justify-content: center;
  background: #ecf0f1;
  border-top: 1px solid #bdc3c7;
}

/* 分页器扁平化样式 */
.pagination-wrapper :deep(.el-pagination) {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pagination-wrapper :deep(.el-pagination .btn-prev),
.pagination-wrapper :deep(.el-pagination .btn-next) {
  border-radius: 0;
  border: 1px solid #dcdfe6;
  background-color: #ffffff;
  padding: 0 8px;
  min-width: 32px;
  height: 32px;
}

.pagination-wrapper :deep(.el-pagination .btn-prev:hover),
.pagination-wrapper :deep(.el-pagination .btn-next:hover) {
  background-color: #f5f7fa;
  border-color: #c0c4cc;
}

.pagination-wrapper :deep(.el-pagination .btn-prev:disabled),
.pagination-wrapper :deep(.el-pagination .btn-next:disabled) {
  background-color: #f5f7fa;
  color: #c0c4cc;
  cursor: not-allowed;
}

.pagination-wrapper :deep(.el-pager li) {
  border-radius: 0;
  border: 1px solid #dcdfe6;
  background-color: #ffffff;
  min-width: 32px;
  height: 32px;
  line-height: 30px;
  margin: 0 4px;
}

.pagination-wrapper :deep(.el-pager li:hover) {
  background-color: #f5f7fa;
  border-color: #c0c4cc;
}

.pagination-wrapper :deep(.el-pager li.is-active) {
  background-color: #409eff;
  border-color: #409eff;
  color: #ffffff;
}

.pagination-wrapper :deep(.el-pager li.is-active:hover) {
  background-color: #66b1ff;
  border-color: #66b1ff;
}

.pagination-wrapper :deep(.el-pagination__total) {
  font-size: 14px;
  color: #606266;
  margin-right: 16px;
}

.no-action {
  color: #909399;
  font-size: 14px;
}

/* 状态徽章样式 */
.status-badge {
  display: inline-block;
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 2px;
  white-space: nowrap;
}

.status-pending {
  background: #e8f4ff;
  color: #409eff;
  border: 1px solid #b3d8ff;
}

.status-expired {
  background: #fef0f0;
  color: #f56c6c;
  border: 1px solid #fbc4c4;
}

.status-active {
  background: #e1f3d8;
  color: #67c23a;
  border: 1px solid #b3e19d;
}

.status-completed {
  background: #f0f9ff;
  color: #909399;
  border: 1px solid #d3d4d6;
}

.status-failed {
  background: #fef0f0;
  color: #f56c6c;
  border: 1px solid #fbc4c4;
}

/* 告警级别样式 */
.text-muted {
  color: #909399;
  font-size: 13px;
}

.alert-critical {
  animation: blink 1.5s ease-in-out infinite;
  font-weight: 600;
}

@keyframes blink {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}
</style>
