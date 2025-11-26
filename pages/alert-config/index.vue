<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">告警配置</h2>
        <p class="page-subtitle">配置Telegram机器人告警通知</p>
      </div>
      <div class="header-actions">
        <el-button @click="loadAll" :loading="loading" size="large">
          刷新
        </el-button>
        <el-button type="warning" @click="testAlert" :loading="testing" :disabled="!config.enabled" size="large">
          测试告警
        </el-button>
        <el-button type="primary" @click="saveConfig" :loading="saving" size="large">
          保存配置
        </el-button>
      </div>
    </div>

    <el-row :gutter="20">
      <!-- 左侧：配置表单 -->
      <el-col :xs="24" :lg="14">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span class="card-title">告警设置</span>
              <el-switch
                v-model="config.enabled"
                active-text="启用"
                inactive-text="禁用"
                size="large"
              />
            </div>
          </template>

          <el-form :model="config" label-width="120px" label-position="left">
            <!-- Telegram配置 -->
            <div class="form-section">
              <div class="section-title">
                <el-icon class="section-icon"><ChatDotRound /></el-icon>
                Telegram 配置
              </div>

              <el-form-item label="Bot Token" required>
                <el-input
                  v-model="config.telegramBotToken"
                  placeholder="从 @BotFather 获取"
                  type="password"
                  show-password
                  clearable
                />
              </el-form-item>

              <el-form-item label="Chat ID" required>
                <el-input
                  v-model="config.telegramChatId"
                  placeholder="从 @userinfobot 获取"
                  clearable
                />
              </el-form-item>
            </div>

            <!-- SOCKS5代理配置 -->
            <div class="form-section">
              <div class="section-title">
                <el-icon class="section-icon"><Connection /></el-icon>
                SOCKS5 代理配置
              </div>

              <el-form-item label="启用代理">
                <el-switch
                  v-model="config.socks5Enabled"
                  active-text="启用"
                  inactive-text="禁用"
                />
              </el-form-item>

              <template v-if="config.socks5Enabled">
                <el-row :gutter="12">
                  <el-col :span="16">
                    <el-form-item label="代理主机" required>
                      <el-input
                        v-model="config.socks5Host"
                        placeholder="127.0.0.1"
                        clearable
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="8">
                    <el-form-item label="端口" required label-width="50px">
                      <el-input-number
                        v-model="config.socks5Port"
                        :min="1"
                        :max="65535"
                        placeholder="1080"
                        style="width: 100%"
                        controls-position="right"
                      />
                    </el-form-item>
                  </el-col>
                </el-row>

                <el-row :gutter="12">
                  <el-col :span="12">
                    <el-form-item label="用户名">
                      <el-input
                        v-model="config.socks5Username"
                        placeholder="可选"
                        clearable
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="12">
                    <el-form-item label="密码">
                      <el-input
                        v-model="config.socks5Password"
                        placeholder="可选"
                        type="password"
                        show-password
                        clearable
                      />
                    </el-form-item>
                  </el-col>
                </el-row>
              </template>
            </div>

            <!-- 告警级别配置 -->
            <div class="form-section">
              <div class="section-title">
                <el-icon class="section-icon"><Bell /></el-icon>
                告警级别设置
              </div>

              <el-form-item label="监控级别">
                <div class="level-checkboxes">
                  <el-checkbox-group v-model="alertLevelsArray">
                    <el-checkbox label="INFO">
                      <el-tag type="info" size="small">INFO</el-tag>
                      <span class="level-desc">普通信息</span>
                    </el-checkbox>
                    <el-checkbox label="WARNING">
                      <el-tag type="warning" size="small">WARNING</el-tag>
                      <span class="level-desc">警告</span>
                    </el-checkbox>
                    <el-checkbox label="ERROR">
                      <el-tag type="danger" size="small">ERROR</el-tag>
                      <span class="level-desc">错误</span>
                    </el-checkbox>
                    <el-checkbox label="CRITICAL">
                      <el-tag type="danger" size="small" style="background-color: #8b0000; border-color: #8b0000;">CRITICAL</el-tag>
                      <span class="level-desc">严重</span>
                    </el-checkbox>
                  </el-checkbox-group>
                </div>
              </el-form-item>
            </div>
          </el-form>
        </el-card>
      </el-col>

      <!-- 右侧：待确认列表 -->
      <el-col :xs="24" :lg="10">
        <el-card shadow="hover" class="confirmations-card">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon style="margin-right: 6px;"><List /></el-icon>
                待确认列表
              </span>
              <el-badge :value="pendingCount" :hidden="pendingCount === 0" type="warning">
                <el-button size="small" @click="loadConfirmations">
                  <el-icon><Refresh /></el-icon>
                </el-button>
              </el-badge>
            </div>
          </template>

          <div class="confirmations-content">
            <el-tabs v-model="activeTab" @tab-change="loadConfirmations">
              <el-tab-pane label="待处理" name="PENDING"></el-tab-pane>
              <el-tab-pane label="已批准" name="APPROVED"></el-tab-pane>
              <el-tab-pane label="已拒绝" name="REJECTED"></el-tab-pane>
            </el-tabs>

            <div v-if="confirmations.length === 0" class="empty-state">
              <el-empty description="暂无确认请求" :image-size="80" />
            </div>

            <div v-else class="confirmations-list">
              <div
                v-for="item in confirmations"
                :key="item.id"
                class="confirmation-item"
              >
                <div class="confirmation-header">
                  <el-tag :type="getStatusType(item.status)" size="small">
                    {{ getStatusText(item.status) }}
                  </el-tag>
                  <span class="confirmation-time">{{ formatTime(item.createdAt) }}</span>
                </div>
                <div class="confirmation-title">{{ item.title }}</div>
                <div class="confirmation-content">{{ item.content }}</div>
                <div class="confirmation-meta">
                  <el-tag size="small" type="info">{{ item.messageType }}</el-tag>
                  <span v-if="item.agentPlatform" class="platform-tag">{{ item.agentPlatform }}</span>
                </div>
                <div v-if="item.status === 'PENDING'" class="confirmation-actions">
                  <el-button
                    type="success"
                    size="small"
                    @click="approveConfirmation(item.id)"
                    :loading="actionLoading[item.id]"
                  >
                    ✅ 批准
                  </el-button>
                  <el-button
                    type="danger"
                    size="small"
                    @click="rejectConfirmation(item.id)"
                    :loading="actionLoading[item.id]"
                  >
                    ❌ 拒绝
                  </el-button>
                </div>
                <div v-else-if="item.approvedBy" class="confirmation-approval">
                  <span class="approval-info">
                    {{ item.approvedBy === 'telegram' ? '📱 Telegram确认' : '🌐 Web确认' }}
                    · {{ formatTime(item.approvedAt) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { ChatDotRound, Connection, Bell, List, Refresh } from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const loading = ref(false)
const saving = ref(false)
const testing = ref(false)
const activeTab = ref('PENDING')
const actionLoading = reactive<Record<number, boolean>>({})

const config = ref({
  enabled: false,
  telegramBotToken: '',
  telegramChatId: '',
  socks5Enabled: false,
  socks5Host: '',
  socks5Port: 1080,
  socks5Username: '',
  socks5Password: '',
  alertLevels: '["WARNING","ERROR","CRITICAL"]'
})

const confirmations = ref<any[]>([])

const alertLevelsArray = computed({
  get() {
    try {
      return JSON.parse(config.value.alertLevels)
    } catch (error) {
      return []
    }
  },
  set(value: string[]) {
    config.value.alertLevels = JSON.stringify(value)
  }
})

const pendingCount = computed(() => {
  return confirmations.value.filter(c => c.status === 'PENDING').length
})

async function loadConfig() {
  loading.value = true
  try {
    const res = await $fetch('/api/alert-config') as any
    config.value = {
      enabled: res.data.enabled || false,
      telegramBotToken: res.data.telegramBotToken || '',
      telegramChatId: res.data.telegramChatId || '',
      socks5Enabled: res.data.socks5Enabled || false,
      socks5Host: res.data.socks5Host || '',
      socks5Port: res.data.socks5Port || 1080,
      socks5Username: res.data.socks5Username || '',
      socks5Password: res.data.socks5Password || '',
      alertLevels: res.data.alertLevels || '["WARNING","ERROR","CRITICAL"]'
    }
  } catch (error) {
    ElMessage.error('加载配置失败')
  } finally {
    loading.value = false
  }
}

async function loadConfirmations() {
  try {
    const res = await $fetch(`/api/confirmations?status=${activeTab.value}`) as any
    confirmations.value = res.data || []
  } catch (error) {
    console.error('加载确认列表失败:', error)
  }
}

async function loadAll() {
  loading.value = true
  try {
    await Promise.all([loadConfig(), loadConfirmations()])
  } finally {
    loading.value = false
  }
}

async function saveConfig() {
  if (config.value.enabled) {
    if (!config.value.telegramBotToken) {
      ElMessage.warning('请输入Telegram Bot Token')
      return
    }
    if (!config.value.telegramChatId) {
      ElMessage.warning('请输入Telegram Chat ID')
      return
    }
  }

  if (config.value.socks5Enabled) {
    if (!config.value.socks5Host) {
      ElMessage.warning('请输入代理主机地址')
      return
    }
    if (!config.value.socks5Port) {
      ElMessage.warning('请输入代理端口')
      return
    }
  }

  saving.value = true
  try {
    await $fetch('/api/alert-config', {
      method: 'PUT',
      body: config.value
    })
    ElMessage.success('配置已保存')
  } catch (error: any) {
    ElMessage.error(error.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function testAlert() {
  if (!config.value.enabled) {
    ElMessage.warning('请先启用告警')
    return
  }

  testing.value = true
  try {
    await $fetch('/api/alert-config/test', {
      method: 'POST'
    })
    ElMessage.success('测试消息已发送，请检查Telegram')
  } catch (error: any) {
    ElMessage.error(error.data?.message || '发送测试消息失败')
  } finally {
    testing.value = false
  }
}

async function approveConfirmation(id: number) {
  actionLoading[id] = true
  try {
    await $fetch(`/api/confirmations/${id}/approve`, {
      method: 'POST'
    })
    ElMessage.success('已批准')
    await loadConfirmations()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '批准失败')
  } finally {
    actionLoading[id] = false
  }
}

async function rejectConfirmation(id: number) {
  actionLoading[id] = true
  try {
    await $fetch(`/api/confirmations/${id}/reject`, {
      method: 'POST'
    })
    ElMessage.success('已拒绝')
    await loadConfirmations()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '拒绝失败')
  } finally {
    actionLoading[id] = false
  }
}

function formatTime(time: any) {
  if (!time) return ''
  return dayjs(time).format('MM-DD HH:mm')
}

function getStatusType(status: string) {
  const types: Record<string, any> = {
    PENDING: 'warning',
    APPROVED: 'success',
    REJECTED: 'danger',
    EXPIRED: 'info'
  }
  return types[status] || 'info'
}

function getStatusText(status: string) {
  const texts: Record<string, string> = {
    PENDING: '待处理',
    APPROVED: '已批准',
    REJECTED: '已拒绝',
    EXPIRED: '已过期'
  }
  return texts[status] || status
}

onMounted(() => {
  loadAll()
  // 每3秒自动刷新确认列表
  setInterval(loadConfirmations, 3000)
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

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  display: flex;
  align-items: center;
}

:deep(.el-card__header) {
  background: #ecf0f1;
  color: #2c3e50;
  padding: 16px 20px;
  border-bottom: 1px solid #bdc3c7;
}

.form-section {
  margin-bottom: 32px;
}

.form-section:last-child {
  margin-bottom: 0;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 2px solid #ecf0f1;
  display: flex;
  align-items: center;
}

.section-icon {
  margin-right: 8px;
  color: #3498db;
  font-size: 18px;
}

.level-checkboxes :deep(.el-checkbox) {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  margin-right: 0;
}

.level-checkboxes :deep(.el-checkbox__label) {
  display: flex;
  align-items: center;
  gap: 8px;
}

.level-desc {
  color: #909399;
  font-size: 13px;
}

:deep(.el-form-item) {
  margin-bottom: 18px;
}

:deep(.el-form-item__label) {
  font-weight: 500;
  color: #606266;
}

/* 确认列表样式 */
.confirmations-card {
  height: 100%;
}

.confirmations-content {
  min-height: 400px;
}

.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 300px;
}

.confirmations-list {
  max-height: 600px;
  overflow-y: auto;
}

.confirmation-item {
  padding: 16px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  margin-bottom: 12px;
  background: white;
  transition: all 0.3s;
}

.confirmation-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.confirmation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.confirmation-time {
  font-size: 12px;
  color: #909399;
}

.confirmation-title {
  font-size: 15px;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 8px;
}

.confirmation-content {
  font-size: 13px;
  color: #606266;
  line-height: 1.6;
  margin-bottom: 12px;
}

.confirmation-meta {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.platform-tag {
  font-size: 12px;
  color: #909399;
}

.confirmation-actions {
  display: flex;
  gap: 8px;
}

.confirmation-approval {
  padding-top: 8px;
  border-top: 1px solid #e0e0e0;
}

.approval-info {
  font-size: 12px;
  color: #67c23a;
}

@media (max-width: 1200px) {
  .confirmations-card {
    margin-top: 20px;
  }
}
</style>
