<template>
  <el-card class="config-card" shadow="hover">
    <template #header>
      <div class="card-header">
        <span class="card-title">规划配置</span>
        <el-icon><Setting /></el-icon>
      </div>
    </template>

    <el-form label-width="140px" class="config-form">
      <el-form-item label="计划窗口">
        <div class="config-input-group">
          <el-input-number
            v-model="localConfig.planning_window_days"
            :min="1"
            :max="30"
            :step="1"
            controls-position="right"
            style="width: 150px;"
          />
          <span class="unit">天</span>
          <el-button type="primary" @click="handleUpdate">应用</el-button>
        </div>
      </el-form-item>

      <el-form-item label="规划间隔">
        <div class="config-input-group">
          <el-input-number
            v-model="localConfig.planning_interval_hours"
            :min="1"
            :max="168"
            :step="1"
            controls-position="right"
            style="width: 150px;"
          />
          <span class="unit">小时</span>
          <el-button type="primary" @click="handleUpdate">应用</el-button>
        </div>
      </el-form-item>

      <el-form-item label="自动规划">
        <el-switch
          v-model="localConfig.auto_planning"
          @change="handleUpdate"
        />
      </el-form-item>

      <el-divider />

      <el-form-item label="上次规划时间">
        <div class="info-text">{{ lastPlanningRunFormatted || '从未运行' }}</div>
      </el-form-item>

      <el-form-item label="当前时间">
        <div class="info-text">{{ currentTimeFormatted }}</div>
      </el-form-item>

      <el-form-item label="窗口结束时间">
        <div class="info-text">{{ windowEndTimeFormatted }}</div>
      </el-form-item>
    </el-form>
  </el-card>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Setting } from '@element-plus/icons-vue'
import dayjs from 'dayjs'

interface Props {
  config: any
  currentTime: Date
  windowEndTime?: string
}

interface Emits {
  (e: 'update', config: any): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const localConfig = ref({
  planning_window_days: 7,
  planning_interval_hours: 24,
  auto_planning: false
})

// 监听props变化更新本地配置
watch(() => props.config, (newConfig) => {
  if (newConfig) {
    localConfig.value = {
      planning_window_days: newConfig.planning_window_days || 7,
      planning_interval_hours: newConfig.planning_interval_hours || 24,
      auto_planning: newConfig.auto_planning || false
    }
  }
}, { immediate: true, deep: true })

const lastPlanningRunFormatted = computed(() => {
  return props.config?.last_planning_run_formatted
    ? dayjs(props.config.last_planning_run_formatted).format('YYYY-MM-DD HH:mm:ss')
    : null
})

const currentTimeFormatted = computed(() => {
  return dayjs(props.currentTime).format('YYYY-MM-DD HH:mm:ss')
})

const windowEndTimeFormatted = computed(() => {
  return props.windowEndTime
    ? dayjs(props.windowEndTime).format('YYYY-MM-DD HH:mm:ss')
    : '-'
})

function handleUpdate() {
  emit('update', localConfig.value)
}
</script>

<style scoped>
.config-card {
  border-radius: 0;
  border: 1px solid #bdc3c7;
  transition: all 0.3s ease;
  margin-bottom: 20px;
}

.config-card:hover {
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

.config-card :deep(.el-card__header) {
  background: #ecf0f1;
  color: #2c3e50;
  padding: 16px 20px;
  border-bottom: 1px solid #bdc3c7;
}

.card-header .el-icon {
  font-size: 20px;
  color: #7f8c8d;
}

.config-form {
  padding: 10px 0;
}

.config-form :deep(.el-form-item) {
  margin-bottom: 20px;
}

.config-form :deep(.el-form-item__label) {
  font-weight: 500;
  color: #606266;
}

.config-input-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.unit {
  font-size: 14px;
  color: #606266;
  min-width: 30px;
}

.info-text {
  font-size: 14px;
  color: #2c3e50;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-weight: 500;
}

.config-form :deep(.el-divider) {
  margin: 16px 0;
}
</style>
