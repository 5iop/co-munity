<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">上线规划</h2>
        <p class="page-subtitle">自动规划账号上线时间和活动安排</p>
      </div>
      <div class="header-actions">
        <el-button @click="loadPlanning" :loading="loading" size="large">
          刷新
        </el-button>
        <el-button type="primary" @click="runPlanning" :loading="planning" size="large">
          执行规划
        </el-button>
      </div>
    </div>

    <!-- 单独规划对话框 -->
    <el-dialog
      v-model="planningDialogVisible"
      title="单独规划"
      width="800px"
      :close-on-click-modal="false"
    >
      <el-form :model="planningForm" label-width="150px">
        <el-form-item label="账号">
          <el-input v-model="selectedAccountName" disabled />
        </el-form-item>

        <el-form-item label="规划时间范围">
          <el-date-picker
            v-model="planningForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            :disabled-date="disabledDate"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="活动类型">
          <el-input v-model="activityTypeLabel" disabled />
        </el-form-item>

        <el-divider />

        <el-form-item label="预览" v-if="planningPreview">
          <div class="preview-box">
            <div class="preview-item">
              <span class="preview-label">将创建会话数:</span>
              <span class="preview-value">{{ planningPreview.sessionCount }} 个</span>
            </div>
            <div class="preview-item">
              <span class="preview-label">时间范围:</span>
              <span class="preview-value">{{ planningPreview.timeRange }}</span>
            </div>
            <div class="preview-item">
              <span class="preview-label">现有会话数:</span>
              <span class="preview-value">{{ planningPreview.existingCount }} 个</span>
            </div>
          </div>

          <!-- 会话列表 -->
          <div class="sessions-list" v-if="planningPreview.sessions && planningPreview.sessions.length > 0">
            <div class="sessions-header">会话列表（共 {{ planningPreview.sessions.length }} 个会话）</div>
            <div class="sessions-table-wrapper">
              <el-table :data="planningPreview.sessions" stripe size="small" max-height="350">
                <el-table-column prop="startTime" label="开始时间" min-width="150">
                  <template #default="{ row }">
                    {{ formatSessionTime(row.startTime) }}
                  </template>
                </el-table-column>
                <el-table-column prop="duration" label="时长" min-width="100" align="center">
                  <template #default="{ row }">
                    {{ formatDuration(row.durationSeconds) }}
                  </template>
                </el-table-column>
                <el-table-column prop="type" label="会话类型" min-width="100" align="center">
                  <template #default="{ row }">
                    <el-tag v-if="row.type === 'short'" type="info" size="small">短会话</el-tag>
                    <el-tag v-else type="success" size="small">长会话</el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="activityType" label="活动类型" min-width="100" align="center">
                  <template #default="{ row }">
                    <span v-if="row.activityType === 'heavy_use'">重度</span>
                    <span v-else-if="row.activityType === 'moderate_use'">中度</span>
                    <span v-else>轻度</span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="planningDialogVisible = false">取消</el-button>
        <el-button type="info" @click="previewPlanning" :loading="previewing">
          <el-icon><View /></el-icon>
          预览
        </el-button>
        <el-button type="primary" @click="confirmPlanning" :loading="planning" :disabled="!planningPreview">
          <el-icon><Check /></el-icon>
          确认规划
        </el-button>
      </template>
    </el-dialog>

    <el-row :gutter="20">
      <!-- 左侧：规划配置 + 使用说明 (4份) -->
      <el-col :xs="24" :md="10">
        <PlanningConfig
          :config="config"
          :current-time="currentTime"
          :window-end-time="windowEndTime"
          @update="updateConfig"
        />

        <YamlViewer
          title="平台行为配置"
          api-url="/api/config/platforms-yaml"
        />
      </el-col>

      <!-- 右侧：账号规划状态 (6份) -->
      <el-col :xs="24" :md="14">
        <el-card class="accounts-card" shadow="hover">
          <template #header>
            <div class="card-header">
              <span class="card-title">账号规划状态</span>
              <el-icon><User /></el-icon>
            </div>
          </template>

          <el-table :data="accounts" stripe class="planning-table">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="username" label="用户名" />
            <el-table-column prop="activityType" label="活动类型" width="120">
              <template #default="{ row }">
                <el-tag v-if="row.activityType === 'heavy_use'" type="danger" size="small">重度使用</el-tag>
                <el-tag v-else-if="row.activityType === 'moderate_use'" type="success" size="small">中度使用</el-tag>
                <el-tag v-else-if="row.activityType === 'light_use'" type="info" size="small">轻度使用</el-tag>
                <el-tag v-else type="info" size="small">未设置</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="planned_days" label="已规划天数" width="120">
              <template #default="{ row }">
                <span :class="row.needs_planning ? 'text-warning' : 'text-success'">
                  {{ row.planned_days }} 天
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="planned_until_formatted" label="规划截止时间" width="200">
              <template #default="{ row }">
                {{ row.planned_until_formatted ? formatTime(row.planned_until_formatted) : '未规划' }}
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <span v-if="row.needs_planning" class="status-badge status-pending">需要规划</span>
                <span v-else class="status-badge status-active">充足</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200">
              <template #default="{ row }">
                <div style="display: flex; gap: 8px;">
                  <el-button size="small" type="primary" @click="planForAccount(row.id)">单独规划</el-button>
                  <el-button size="small" type="danger" @click="cancelPlanning(row)">撤销规划</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Calendar, User, View, Check } from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const loading = ref(false)
const planning = ref(false)
const previewing = ref(false)
const planningData = ref<any>({})
const accounts = ref<any[]>([])

// 实时时钟
const currentTime = ref<Date>(new Date())
let clockInterval: any = null

// 单独规划对话框状态
const planningDialogVisible = ref(false)
const selectedAccountId = ref<number | null>(null)
const selectedAccountName = ref('')
const selectedAccountActivityType = ref('')
const planningForm = ref({
  dateRange: [] as string[]
})
const planningPreview = ref<any>(null)

const activityTypeLabel = computed(() => {
  const typeMap: Record<string, string> = {
    'heavy_use': '重度使用',
    'moderate_use': '中度使用',
    'light_use': '轻度使用'
  }
  return typeMap[selectedAccountActivityType.value] || '未设置'
})

const config = computed(() => planningData.value.config || {})

// 根据当前时间和窗口天数计算窗口结束时间（实时更新）
const windowEndTime = computed(() => {
  const windowDays = config.value.planning_window_days || 7
  return dayjs(currentTime.value).add(windowDays, 'day').toDate()
})

function formatTime(timeStr: string) {
  return dayjs(timeStr).format('YYYY-MM-DD HH:mm:ss')
}

function formatSessionTime(time: any) {
  return dayjs(time).format('MM-DD HH:mm')
}

function formatDuration(seconds: number) {
  if (!seconds || seconds < 15) {
    return '15秒' // 最小15秒
  }

  if (seconds < 180) {
    // 小于3分钟，显示秒数
    return `${Math.round(seconds)}秒`
  } else {
    // 3分钟及以上，显示分钟
    const minutes = Math.round(seconds / 60)
    return `${minutes}分钟`
  }
}

// 日期选择器禁用函数 - 禁用今天之前的日期
function disabledDate(date: Date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0) // 设置为今天的0点
  return date.getTime() < today.getTime()
}

async function loadPlanning() {
  loading.value = true
  try {
    const res = await $fetch('/api/planning') as any
    planningData.value = res.data
    accounts.value = res.data.accounts || []

    // 同步服务器时间到本地时钟
    if (res.data.current_time) {
      currentTime.value = new Date(res.data.current_time)
    }
  } catch (error) {
    ElMessage.error('加载规划配置失败')
  } finally {
    loading.value = false
  }
}

// 启动时钟
function startClock() {
  stopClock()
  clockInterval = setInterval(() => {
    currentTime.value = new Date(currentTime.value.getTime() + 1000)
  }, 1000)
}

// 停止时钟
function stopClock() {
  if (clockInterval) {
    clearInterval(clockInterval)
    clockInterval = null
  }
}

async function updateConfig(updatedConfig: any) {
  try {
    await $fetch('/api/planning', {
      method: 'PUT',
      body: {
        planning_window_days: updatedConfig.planning_window_days,
        planning_interval_hours: updatedConfig.planning_interval_hours,
        auto_planning: updatedConfig.auto_planning
      }
    })
    ElMessage.success('配置已更新')
    await loadPlanning()
  } catch (error: any) {
    console.error('Update config error:', error)
    ElMessage.error(error.data?.message || '更新失败')
  }
}

async function runPlanning() {
  try {
    // 先获取最新的规划状态
    const latestPlanningData = await $fetch('/api/planning') as any
    const windowEndTime = latestPlanningData.data.window_end_time
    const needsPlanningCount = latestPlanningData.data.accounts.filter((a: any) => a.needs_planning).length

    // 使用实时时钟的当前时间
    const currentTimeStr = dayjs(currentTime.value).format('YYYY-MM-DD HH:mm:ss')
    const windowEndTimeFormatted = formatTime(windowEndTime)

    // 显示确认对话框
    await ElMessageBox.confirm(
      `当前服务器时间：${currentTimeStr}\n` +
      `规划窗口截止时间：${windowEndTimeFormatted}\n` +
      `需要规划的账号数量：${needsPlanningCount} 个\n\n` +
      `确定要执行全部账号规划吗？`,
      '执行规划确认',
      {
        confirmButtonText: '确定执行',
        cancelButtonText: '取消',
        type: 'warning',
        distinguishCancelAndClose: true
      }
    )

    // 确认后执行规划
    planning.value = true
    const res = await $fetch('/api/planning/run', {
      method: 'POST',
      body: {}
    }) as any
    ElMessage.success(`规划完成，已创建 ${res.data.planned_messages} 条消息`)
    await loadPlanning()
    startClock() // 重新同步时钟
  } catch (error: any) {
    // 用户取消不显示错误
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error.data?.message || '规划失败')
    }
  } finally {
    planning.value = false
  }
}

function planForAccount(accountId: number) {
  // 找到对应的账号
  const account = accounts.value.find(acc => acc.id === accountId)
  if (!account) {
    ElMessage.error('账号不存在')
    return
  }

  // 设置对话框数据
  selectedAccountId.value = accountId
  selectedAccountName.value = account.username
  selectedAccountActivityType.value = account.activityType || 'moderate_use'

  // 设置默认时间范围
  // 如果账号已有规划，从规划截止时间后2天开始；否则从后天开始
  const today = new Date()
  const dayAfterTomorrow = new Date(today)
  dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2)

  let startDate: Date
  if (account.plannedUntil) {
    // 从已规划截止时间的后2天开始
    startDate = new Date(account.plannedUntil)
    startDate.setDate(startDate.getDate() + 2)

    // 如果规划截止时间在过去，则从后天开始
    if (startDate < dayAfterTomorrow) {
      startDate = dayAfterTomorrow
    }
  } else {
    // 没有规划，从后天开始
    startDate = dayAfterTomorrow
  }

  const endDate = new Date(startDate)
  endDate.setDate(endDate.getDate() + (config.value.planning_window_days || 7))

  planningForm.value = {
    dateRange: [
      startDate.toISOString().split('T')[0],
      endDate.toISOString().split('T')[0]
    ]
  }

  planningPreview.value = null
  planningDialogVisible.value = true
}

async function previewPlanning() {
  if (!selectedAccountId.value || !planningForm.value.dateRange || planningForm.value.dateRange.length !== 2) {
    ElMessage.warning('请选择时间范围')
    return
  }

  previewing.value = true
  try {
    const res = await $fetch('/api/planning/preview', {
      method: 'POST',
      body: {
        account_id: selectedAccountId.value,
        start_date: planningForm.value.dateRange[0],
        end_date: planningForm.value.dateRange[1]
      }
    }) as any

    planningPreview.value = res.data
    ElMessage.success('预览生成成功')
  } catch (error: any) {
    ElMessage.error(error.data?.message || '预览失败')
  } finally {
    previewing.value = false
  }
}

async function confirmPlanning() {
  if (!planningPreview.value) {
    ElMessage.warning('请先预览规划')
    return
  }

  planning.value = true
  try {
    const res = await $fetch('/api/planning/run', {
      method: 'POST',
      body: {
        account_id: selectedAccountId.value,
        start_date: planningForm.value.dateRange[0],
        end_date: planningForm.value.dateRange[1]
      }
    }) as any

    ElMessage.success(`规划完成，已创建 ${res.data.sessionCount} 个会话`)
    planningDialogVisible.value = false
    loadPlanning()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '规划失败')
  } finally {
    planning.value = false
  }
}

async function cancelPlanning(account: any) {
  try {
    await ElMessageBox.confirm(
      `确定要撤销账号 ${account.username} 的规划吗？这将删除该账号从现在开始的所有待执行会话。`,
      '撤销规划',
      {
        type: 'warning',
        confirmButtonText: '确定撤销',
        cancelButtonText: '取消'
      }
    )

    loading.value = true
    try {
      const res = await $fetch('/api/planning/cancel', {
        method: 'POST',
        body: {
          account_id: account.id
        }
      }) as any

      ElMessage.success(`已撤销规划，删除了 ${res.data.deletedCount} 个待执行会话`)
      loadPlanning()
    } catch (error: any) {
      ElMessage.error(error.data?.message || '撤销失败')
    } finally {
      loading.value = false
    }
  } catch (error) {
    // 用户取消操作
    if (error !== 'cancel') {
      console.error('Cancel planning error:', error)
    }
  }
}

onMounted(async () => {
  await loadPlanning()
  // 启动实时时钟
  startClock()
  // 自动刷新规划数据（但不重置时钟）
  setInterval(loadPlanning, 10000)
})

onUnmounted(() => {
  stopClock()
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

.header-actions {
  display: flex;
  gap: 12px;
}

.accounts-card {
  border-radius: 0;
  border: 1px solid #bdc3c7;
  transition: all 0.3s ease;
}

.accounts-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
}

.accounts-card :deep(.el-card__header) {
  background: #ecf0f1;
  color: #2c3e50;
  padding: 16px 20px;
  border-bottom: 1px solid #bdc3c7;
}

.card-header .el-icon {
  font-size: 20px;
  color: #7f8c8d;
}

.planning-table {
  border-radius: 0;
}

.planning-table :deep(th) {
  background: #ecf0f1 !important;
  font-weight: 600;
  color: #606266;
}

.planning-table :deep(.el-table__row:hover) {
  background: #f8f9fa;
}

.text-warning {
  color: #e6a23c;
  font-weight: 600;
}

.text-success {
  color: #67c23a;
  font-weight: 600;
}

/* 预览框样式 */
.preview-box {
  background: #f8f9fa;
  border: 1px solid #e0e0e0;
  border-radius: 0;
  padding: 16px;
}

.preview-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #e0e0e0;
}

.preview-item:last-child {
  border-bottom: none;
}

.preview-label {
  font-size: 14px;
  color: #606266;
  font-weight: 500;
}

.preview-value {
  font-size: 14px;
  color: #3498db;
  font-weight: 600;
}

/* 对话框扁平化样式 */
:deep(.el-dialog) {
  border-radius: 0;
  border: 1px solid #bdc3c7;
}

:deep(.el-dialog__header) {
  background: #ecf0f1 !important;
  border-bottom: 1px solid #bdc3c7;
  padding: 16px 20px;
  margin: 0;
}

:deep(.el-dialog__headerbtn) {
  top: 16px;
  right: 20px;
}

:deep(.el-dialog__close) {
  color: #7f8c8d;
  font-size: 18px;
}

:deep(.el-dialog__close:hover) {
  color: #2c3e50;
}

:deep(.el-dialog__title) {
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

:deep(.el-dialog__body) {
  background: #ffffff;
  padding: 20px;
}

:deep(.el-dialog__footer) {
  background: #ffffff;
  border-top: 1px solid #e0e0e0;
  padding: 12px 20px;
}

/* 会话列表样式 */
.sessions-list {
  margin-top: 16px;
}

.sessions-header {
  font-size: 14px;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 12px;
  padding-left: 12px;
  border-left: 3px solid #3498db;
}

.sessions-table-wrapper {
  border: 1px solid #e0e0e0;
  border-radius: 0;
}

.sessions-table-wrapper :deep(.el-table) {
  border-radius: 0;
}

.sessions-table-wrapper :deep(.el-table th) {
  background: #f5f5f5 !important;
  font-weight: 600;
  color: #606266;
}

.sessions-table-wrapper :deep(.el-table__row:hover) {
  background: #f8f9fa;
}
</style>
