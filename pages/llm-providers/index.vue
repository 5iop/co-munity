<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">LLM 管理</h2>
        <p class="page-subtitle">管理大语言模型API配置</p>
      </div>
      <el-button type="primary" @click="showCreateDialog" size="large">
        添加 LLM
      </el-button>
    </div>

    <el-card class="table-card" shadow="never">
      <el-table :data="providers" v-loading="loading" stripe class="providers-table">
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="name" label="名称" width="200" />
        <el-table-column prop="baseUrl" label="Base URL" />
        <el-table-column prop="modelName" label="模型" width="350" />
        <el-table-column label="默认" width="100">
          <template #default="{ row }">
            <el-tag v-if="row.isDefault" type="success" size="small">默认</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-switch
              v-model="row.isEnabled"
              @change="toggleEnabled(row)"
              :disabled="row.isDefault"
            />
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatTimestamp(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="300">
          <template #default="{ row }">
            <el-button size="small" @click="editProvider(row)">编辑</el-button>
            <el-button
              v-if="!row.isDefault"
              size="small"
              type="primary"
              @click="setDefault(row)"
            >
              设为默认
            </el-button>
            <el-button
              size="small"
              type="danger"
              @click="deleteProvider(row)"
              :disabled="row.isDefault"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="pagination.page"
          :page-size="pagination.limit"
          :total="pagination.total"
          layout="total, prev, pager, next"
          @current-change="loadProviders"
        />
      </div>
    </el-card>

    <!-- 创建/编辑对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingProvider ? '编辑 LLM' : '添加 LLM'"
      width="600px"
    >
      <el-form :model="formData" label-width="120px">
        <el-form-item label="Base URL" required>
          <el-input
            v-model="formData.baseUrl"
            placeholder="https://api.siliconflow.cn/v1/"
          />
          <div class="hint-text">修改 Base URL 后需要重新获取模型列表</div>
        </el-form-item>
        <el-form-item label="API Key" required>
          <el-input
            v-model="formData.apiKey"
            type="password"
            show-password
            placeholder="sk-..."
          />
        </el-form-item>
        <el-form-item label="名称">
          <el-input
            v-model="formData.name"
            placeholder="留空自动生成"
          />
          <div class="hint-text">格式: {模型名称}-{随机字符}</div>
        </el-form-item>
        <el-form-item label="">
          <el-button
            @click="fetchModels"
            :loading="fetchingModels"
            :disabled="!formData.baseUrl || !formData.apiKey"
          >
            获取可用模型
          </el-button>
        </el-form-item>
        <el-form-item label="选择模型" required>
          <el-select
            v-model="formData.modelName"
            filterable
            placeholder="请先获取模型列表"
            :disabled="availableModels.length === 0"
          >
            <el-option
              v-for="model in availableModels"
              :key="model.id"
              :label="model.id"
              :value="model.id"
            />
          </el-select>
          <div class="hint-text" v-if="availableModels.length === 0">
            请先点击上方按钮获取模型列表
          </div>
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="formData.isEnabled" />
        </el-form-item>
        <el-form-item label="设为默认" v-if="!editingProvider">
          <el-switch v-model="formData.isDefault" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveProvider" :loading="saving">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const loading = ref(false)
const saving = ref(false)
const fetchingModels = ref(false)
const dialogVisible = ref(false)
const editingProvider = ref<any>(null)

const providers = ref<any[]>([])
const availableModels = ref<any[]>([])
const pagination = reactive({
  page: 1,
  limit: 20,
  total: 0
})

const formData = reactive({
  name: '',
  baseUrl: 'https://api.siliconflow.cn/v1/',
  apiKey: '',
  modelName: '',
  isEnabled: true,
  isDefault: false
})

function resetForm() {
  formData.name = ''
  formData.baseUrl = 'https://api.siliconflow.cn/v1/'
  formData.apiKey = ''
  formData.modelName = ''
  formData.isEnabled = true
  formData.isDefault = false
  availableModels.value = []
}

// 监听 Base URL 变化，清空模型选择
watch(() => formData.baseUrl, (newUrl, oldUrl) => {
  if (newUrl !== oldUrl && oldUrl !== undefined) {
    availableModels.value = []
    formData.modelName = ''
  }
})

async function loadProviders() {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: pagination.page.toString(),
      limit: pagination.limit.toString()
    })

    const res = await $fetch(`/api/llm-providers?${params}`) as any
    providers.value = res.data
    pagination.total = res.pagination.total
  } catch (error) {
    ElMessage.error('加载LLM配置失败')
  } finally {
    loading.value = false
  }
}

function showCreateDialog() {
  editingProvider.value = null
  resetForm()
  dialogVisible.value = true
}

async function editProvider(provider: any) {
  editingProvider.value = provider
  formData.name = provider.name
  formData.baseUrl = provider.baseUrl
  formData.apiKey = provider.apiKey
  formData.modelName = provider.modelName || ''
  formData.isEnabled = provider.isEnabled
  formData.isDefault = provider.isDefault

  // 如果有可用模型列表，解析并显示
  if (provider.availableModels) {
    try {
      availableModels.value = JSON.parse(provider.availableModels)
    } catch {
      availableModels.value = []
    }
  }

  dialogVisible.value = true
}

async function fetchModels() {
  if (!formData.baseUrl || !formData.apiKey) {
    ElMessage.warning('请先输入 Base URL 和 API Key')
    return
  }

  fetchingModels.value = true
  try {
    const res = await $fetch('/api/llm-providers/fetch-models', {
      method: 'POST',
      body: {
        baseUrl: formData.baseUrl,
        apiKey: formData.apiKey
      }
    }) as any

    if (res.success && res.data) {
      availableModels.value = res.data
      ElMessage.success(`成功获取 ${res.data.length} 个模型`)
    } else {
      ElMessage.error('未获取到模型列表')
    }
  } catch (error: any) {
    ElMessage.error(error.data?.message || '获取模型列表失败')
  } finally {
    fetchingModels.value = false
  }
}

async function saveProvider() {
  // 验证必填字段
  if (!formData.modelName) {
    ElMessage.warning('请选择模型')
    return
  }

  saving.value = true
  try {
    const body: any = {
      baseUrl: formData.baseUrl,
      apiKey: formData.apiKey,
      isEnabled: formData.isEnabled
    }

    if (formData.name) body.name = formData.name
    if (formData.modelName) body.modelName = formData.modelName
    if (availableModels.value.length > 0) {
      body.availableModels = availableModels.value
    }
    if (formData.isDefault) body.isDefault = formData.isDefault

    if (editingProvider.value) {
      // 更新
      await $fetch(`/api/llm-providers/${editingProvider.value.id}`, {
        method: 'PUT',
        body
      })
      ElMessage.success('LLM配置更新成功')
    } else {
      // 创建
      await $fetch('/api/llm-providers', {
        method: 'POST',
        body
      })
      ElMessage.success('LLM配置创建成功')
    }
    dialogVisible.value = false
    editingProvider.value = null
    resetForm()
    loadProviders()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(provider: any) {
  try {
    await $fetch(`/api/llm-providers/${provider.id}`, {
      method: 'PUT',
      body: {
        isEnabled: provider.isEnabled
      }
    })
    ElMessage.success('状态更新成功')
  } catch (error: any) {
    provider.isEnabled = !provider.isEnabled
    ElMessage.error(error.data?.message || '更新失败')
  }
}

async function setDefault(provider: any) {
  try {
    await $fetch(`/api/llm-providers/${provider.id}`, {
      method: 'PUT',
      body: {
        isDefault: true
      }
    })
    ElMessage.success('已设为默认LLM')
    loadProviders()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '设置失败')
  }
}

async function deleteProvider(provider: any) {
  try {
    await ElMessageBox.confirm(`确定删除 LLM 配置 ${provider.name}?`, '警告', {
      type: 'warning'
    })

    await $fetch(`/api/llm-providers/${provider.id}`, {
      method: 'DELETE'
    })
    ElMessage.success('LLM配置删除成功')
    loadProviders()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

function formatTimestamp(ts: any) {
  if (!ts) return '-'
  // dayjs 自动处理各种格式: Date 对象、字符串、时间戳(秒或毫秒)
  return dayjs(ts).format('YYYY-MM-DD HH:mm:ss')
}

onMounted(() => {
  loadProviders()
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

.table-card {
  border-radius: 0;
  border: 1px solid #bdc3c7;
}

.table-card :deep(.el-card__body) {
  padding: 0;
}

.providers-table {
  border-radius: 0;
}

.providers-table :deep(th) {
  background: #ecf0f1 !important;
  font-weight: 600;
  color: #2c3e50;
}

.providers-table :deep(.el-table__row:hover) {
  background: #f8f9fa;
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

.hint-text {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}
</style>
