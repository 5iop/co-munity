<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">社交账号</h2>
        <p class="page-subtitle">管理多平台社交账号</p>
      </div>
      <el-button type="primary" @click="showCreateDialog = true" size="large">
        添加社交账号
      </el-button>
    </div>

    <el-card class="filter-card" shadow="never">
      <div class="filter-form">
        <div class="filter-item">
          <span class="filter-label">平台</span>
          <el-select v-model="filters.platform" @change="loadAccounts">
            <el-option label="全部" value="all" />
            <el-option
              v-for="platform in platforms"
              :key="platform.value"
              :label="platform.label"
              :value="platform.value"
            />
          </el-select>
        </div>
        <div class="filter-item">
          <span class="filter-label">状态</span>
          <el-select v-model="filters.isActive" @change="loadAccounts">
            <el-option label="全部" value="all" />
            <el-option label="已开启" :value="true" />
            <el-option label="已关闭" :value="false" />
          </el-select>
        </div>
      </div>
    </el-card>

    <el-card class="table-card" shadow="never">
      <el-table :data="accounts" v-loading="loading" stripe class="accounts-table">
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="platform" label="平台" width="150">
          <template #default="{ row }">
            {{ getPlatformLabel(row.platform) }}
          </template>
        </el-table-column>
        <el-table-column prop="username" label="用户名" />
        <el-table-column label="属性" width="200">
          <template #default="{ row }">
            <div class="badge-group">
              <el-tag v-if="row.country" size="small" type="info" class="badge-item">
                {{ getCountryCode(row.country) }}
              </el-tag>
              <el-tag v-if="row.language" size="small" type="warning" class="badge-item">
                {{ row.language }}
              </el-tag>
              <el-tag v-if="row.activityType" size="small" :type="getActivityTypeColor(row.activityType)" class="badge-item">
                {{ getActivityTypeLabel(row.activityType) }}
              </el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="LLM" width="150">
          <template #default="{ row }">
            {{ getLlmName(row.llmId) }}
          </template>
        </el-table-column>
        <el-table-column label="权限" width="100">
          <template #default="{ row }">
            <el-tag size="small">
              {{ permissionLevelLabel(row.permissionLevel) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="账户状态" width="100">
          <template #default="{ row }">
            <el-switch
              v-model="row.isActive"
              @change="toggleAccountActive(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="快捷操作" width="150" align="center">
          <template #default="{ row }">
            <div class="quick-actions">
              <el-button
                text
                :disabled="!row.username"
                @click="quickCopy(row.username, '用户名')"
                :class="{ 'action-disabled': !row.username }"
                title="复制用户名"
              >
                <el-icon :size="18"><User /></el-icon>
              </el-button>
              <el-button
                text
                :disabled="!row.email"
                @click="quickCopy(row.email, '邮箱')"
                :class="{ 'action-disabled': !row.email }"
                title="复制邮箱"
              >
                <el-icon :size="18"><Message /></el-icon>
              </el-button>
              <el-button
                text
                :disabled="!row.password"
                @click="quickCopy(row.password, '密码')"
                :class="{ 'action-disabled': !row.password }"
                title="复制密码"
              >
                <el-icon :size="18"><Key /></el-icon>
              </el-button>
              <el-button
                text
                :disabled="!row.otpSecret"
                @click="quickCopyOTP(row)"
                :class="{ 'action-disabled': !row.otpSecret }"
                title="复制OTP"
              >
                <el-icon :size="18"><Lock /></el-icon>
              </el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatTimestamp(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button size="small" @click="editAccount(row)">编辑</el-button>
            <el-button size="small" type="primary" @click="openOTPManager(row)">
               OTP
            </el-button>
            <el-button size="small" type="danger" @click="deleteAccount(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="pagination.page"
          :page-size="pagination.limit"
          :total="pagination.total"
          layout="total, prev, pager, next"
          @current-change="loadAccounts"
        />
      </div>
    </el-card>

    <!-- 创建/编辑对话框 -->
    <el-dialog
      v-model="showCreateDialog"
      :title="editingAccount ? '编辑社交账号' : '添加社交账号'"
      width="600px"
    >
      <el-form :model="formData" label-width="100px">
        <el-form-item label="平台" required>
          <el-select v-model="formData.platform" :disabled="!!editingAccount">
            <el-option
              v-for="platform in platforms"
              :key="platform.value"
              :label="platform.label"
              :value="platform.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="账号ID" required v-if="!editingAccount">
          <el-input v-model="formData.account_id" />
        </el-form-item>
        <el-form-item label="用户名" required>
          <el-input v-model="formData.username" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="formData.password" placeholder="账号密码" />
        </el-form-item>
        <el-form-item label="名字">
          <el-input v-model="formData.display_name" />
        </el-form-item>
        <el-form-item label="简介">
          <el-input v-model="formData.bio" type="textarea" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model="formData.email" type="email" />
        </el-form-item>
        <el-form-item label="邮箱密码">
          <el-input v-model="formData.email_password" type="password" show-password />
        </el-form-item>
        <el-form-item label="辅助邮箱">
          <el-input v-model="formData.secondary_email" type="email" />
        </el-form-item>
        <el-form-item label="手机号">
          <vue-tel-input
            :key="phoneCountryCode"
            v-model="formData.phone_number"
            @validate="onPhoneValidate"
            mode="international"
            :defaultCountry="phoneCountryCode"
            :preferredCountries="preferredCountries"
            :inputOptions="{
              placeholder: '请输入电话号码',
              styleClasses: 'tel-input-field'
            }"
            :dropdownOptions="{
              showSearchBox: true,
              showDialCodeInSelection: true,
              showFlags: true
            }"
          />
          <div v-if="phoneValidation.formatted" class="phone-validation valid">
            {{ phoneValidation.formatted }}
          </div>
        </el-form-item>
        <el-form-item label="性别">
          <el-select v-model="formData.gender" clearable>
            <el-option label="男" value="male" />
            <el-option label="女" value="female" />
            <el-option label="未定" value="neutral" />
          </el-select>
        </el-form-item>
        <el-form-item label="语言">
          <el-select v-model="formData.language" filterable clearable placeholder="请选择语言">
            <el-option
              v-for="lang in languages"
              :key="lang.code"
              :label="lang.name"
              :value="lang.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="国家">
          <el-select
            v-model="formData.country"
            filterable
            clearable
            placeholder="请选择国家"
          >
            <el-option
              v-for="country in countries"
              :key="country.isoCode"
              :label="`${country.flag} ${country.name}`"
              :value="country.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="城市">
          <el-select
            v-model="formData.city"
            filterable
            clearable
            :loading="loadingCities"
            :disabled="!formData.country"
            placeholder="请先选择国家"
          >
            <el-option
              v-for="city in cities"
              :key="city.name"
              :label="city.name"
              :value="city.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="活动类型">
          <el-select v-model="formData.activity_type" clearable>
            <el-option label="重度使用" value="heavy_use" />
            <el-option label="中度使用" value="moderate_use" />
            <el-option label="轻度使用" value="light_use" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="formData.notes" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="选择LLM">
          <el-select v-model="formData.llm_id" clearable placeholder="使用默认LLM">
            <el-option
              v-for="llm in llmProviders"
              :key="llm.id"
              :label="llm.name"
              :value="llm.id"
            >
              <span>{{ llm.name }}</span>
              <el-tag v-if="llm.isDefault" type="success" size="small" style="margin-left: 10px">
                默认
              </el-tag>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="权限等级">
          <div class="slider-container">
            <el-slider
              v-model="formData.permission_level"
              :min="0"
              :max="3"
              :marks="permissionMarks"
              :show-tooltip="false"
            />
            <div class="permission-desc">
              {{ permissionLevelDesc(formData.permission_level) }}
            </div>
          </div>
        </el-form-item>
        <el-form-item label="账户状态">
          <el-switch
            v-model="formData.is_active"
            active-text="开启"
            inactive-text="关闭"
          />
          <div class="hint-text">关闭后，后续相关任务不执行</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateDialog = false">取消</el-button>
        <el-button type="primary" @click="saveAccount" :loading="saving">保存</el-button>
      </template>
    </el-dialog>

    <!-- OTP 管理组件 -->
    <OTPManager
      v-model="showOTPManageDialog"
      :account="currentOTPAccount"
      @saved="loadAccounts"
      @deleted="loadAccounts"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Lock, User, Message, Key } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import lookup from 'country-code-lookup'

const { platforms, loadPlatforms, getPlatformLabel } = usePlatforms()

const loading = ref(false)
const saving = ref(false)
const showCreateDialog = ref(false)
const editingAccount = ref<any>(null)

// OTP 相关
const showOTPManageDialog = ref(false)
const currentOTPAccount = ref<any>(null) // 当前管理 OTP 的账号

// 国家和城市数据
const countries = ref<Array<{ name: string; isoCode: string; flag: string }>>([])
const cities = ref<Array<{ name: string; stateCode: string }>>([])
const loadingCities = ref(false)

// 语言数据
const languages = ref<Array<{ code: string; name: string; language: string; region: string }>>([])

const accounts = ref<any[]>([])
const pagination = reactive({
  page: 1,
  limit: 20,
  total: 0
})

const llmProviders = ref<any[]>([])

const filters = reactive({
  platform: 'all',
  isActive: 'all' as 'all' | boolean
})

const permissionMarks = {
  0: '浏览',
  1: '点赞',
  2: '评论',
  3: '发布'
}

const formData = reactive({
  platform: 'weibo',
  account_id: '',
  username: '',
  password: '',
  display_name: '',
  bio: '',
  email: '',
  email_password: '',
  secondary_email: '',
  phone_number: '',
  gender: '',
  language: '',
  country: '',
  city: '',
  activity_type: 'heavy_use',
  notes: '',
  llm_id: null as number | null,
  permission_level: 0,
  is_active: true
})

// 电话验证状态
const phoneValidation = reactive({
  valid: false,
  formatted: '',
  country: ''
})

// 根据国家名称获取ISO代码
const phoneCountryCode = computed(() => {
  if (!formData.country) {
    // 如果没有选择国家，返回第一个可用国家的ISO代码
    return countries.value.length > 0 ? countries.value[0].isoCode : 'CN'
  }

  // 从已加载的国家列表中查找
  const country = countries.value.find(c => c.name === formData.country)
  return country?.isoCode || 'CN'
})

// 优先显示的国家（从YAML配置动态获取）
const preferredCountries = computed(() => {
  return countries.value.map(c => c.isoCode)
})

// 电话验证回调
function onPhoneValidate(phoneObject: any) {
  phoneValidation.valid = phoneObject.valid
  phoneValidation.formatted = phoneObject.valid ? phoneObject.number.international : ''
  phoneValidation.country = phoneObject.country?.name || ''
}

function resetForm() {
  formData.platform = 'weibo'
  formData.account_id = ''
  formData.username = ''
  formData.password = ''
  formData.display_name = ''
  formData.bio = ''
  formData.email = ''
  formData.email_password = ''
  formData.secondary_email = ''
  formData.phone_number = ''
  formData.gender = ''
  formData.language = ''
  formData.country = ''
  formData.city = ''
  formData.activity_type = 'heavy_use'
  formData.notes = ''
  formData.llm_id = null
  formData.permission_level = 0
  formData.is_active = true
}

async function loadAccounts() {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: pagination.page.toString(),
      limit: pagination.limit.toString()
    })
    if (filters.platform && filters.platform !== 'all') params.append('platform', filters.platform)
    if (filters.isActive !== 'all') params.append('isActive', String(filters.isActive))

    const res = await $fetch(`/api/accounts?${params}`) as any
    accounts.value = res.data
    pagination.total = res.pagination.total
  } catch (error) {
    ElMessage.error('加载账号失败')
  } finally {
    loading.value = false
  }
}

async function loadLlmProviders() {
  try {
    const res = await $fetch('/api/llm-providers?limit=100') as any
    llmProviders.value = res.data
  } catch (error) {
    console.error('加载LLM列表失败:', error)
  }
}

async function editAccount(account: any) {
  editingAccount.value = account
  formData.platform = account.platform
  formData.username = account.username
  formData.password = account.password || ''
  formData.display_name = account.displayName || ''
  formData.bio = account.bio || ''
  formData.email = account.email || ''
  formData.email_password = account.emailPassword || ''
  formData.secondary_email = account.secondaryEmail || ''
  formData.phone_number = account.phoneNumber || ''
  formData.gender = account.gender || ''
  formData.language = account.language || ''
  formData.country = account.country || ''
  formData.city = account.city || ''
  formData.activity_type = account.activityType || 'heavy_use'
  formData.notes = account.notes || ''
  formData.llm_id = account.llmId
  formData.permission_level = account.permissionLevel || 0
  formData.is_active = account.isActive

  // 如果有国家，加载对应的城市列表
  if (formData.country) {
    await loadCities(formData.country)
  }

  showCreateDialog.value = true
}

async function saveAccount() {
  saving.value = true
  try {
    if (editingAccount.value) {
      // 更新
      await $fetch(`/api/accounts/${editingAccount.value.id}`, {
        method: 'PUT',
        body: formData
      })
      ElMessage.success('账号更新成功')
    } else {
      // 创建
      await $fetch('/api/accounts', {
        method: 'POST',
        body: formData
      })
      ElMessage.success('账号创建成功')
    }
    showCreateDialog.value = false
    editingAccount.value = null
    resetForm()
    loadAccounts()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function deleteAccount(account: any) {
  try {
    await ElMessageBox.confirm(`确定删除账号 ${account.username}?`, '警告', {
      type: 'warning'
    })

    await $fetch(`/api/accounts/${account.id}`, {
      method: 'DELETE'
    })
    ElMessage.success('账号删除成功')
    loadAccounts()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

function formatTimestamp(ts: any) {
  if (!ts) return '-'
  return dayjs(ts).format('YYYY-MM-DD HH:mm:ss')
}

// 加载国家列表
async function loadCountries() {
  try {
    const res = await $fetch('/api/countries') as any
    if (res.success) {
      countries.value = res.data
    }
  } catch (error) {
    console.error('Failed to load countries:', error)
  }
}

// 加载语言列表
async function loadLanguages() {
  try {
    const res = await $fetch('/api/languages') as any
    if (res.success) {
      languages.value = res.data
    }
  } catch (error) {
    console.error('Failed to load languages:', error)
  }
}

// 加载城市列表
async function loadCities(countryName: string) {
  if (!countryName) {
    cities.value = []
    return
  }

  loadingCities.value = true
  try {
    const res = await $fetch(`/api/countries?country=${encodeURIComponent(countryName)}`) as any
    if (res.success) {
      cities.value = res.data
    }
  } catch (error) {
    console.error('Failed to load cities:', error)
    cities.value = []
  } finally {
    loadingCities.value = false
  }
}

// 监听国家变化，自动加载城市
watch(() => formData.country, (newCountry) => {
  if (newCountry) {
    loadCities(newCountry)
  } else {
    cities.value = []
    formData.city = ''
  }
})

// 打开 OTP 管理器（从列表中调用）
function openOTPManager(account: any) {
  currentOTPAccount.value = account
  showOTPManageDialog.value = true
}

// 快捷复制功能
function quickCopy(value: string, label: string) {
  if (!value) return

  navigator.clipboard.writeText(value).then(() => {
    ElMessage.success(`${label}已复制`)
  }).catch(() => {
    ElMessage.error('复制失败')
  })
}

// 快捷复制OTP
async function quickCopyOTP(account: any) {
  if (!account.otpSecret) return

  try {
    const response = await $fetch('/api/otp/generate', {
      method: 'POST',
      body: { secret: account.otpSecret }
    }) as any

    const code = response.data.token
    if (/^\d{6}$/.test(code)) {
      await navigator.clipboard.writeText(code)
      ElMessage.success('OTP代码已复制')
    } else {
      ElMessage.error('OTP生成失败')
    }
  } catch (error) {
    ElMessage.error('获取OTP失败')
  }
}

// 辅助函数
function permissionLevelLabel(level: number): string {
  const labels: Record<number, string> = {
    0: '浏览',
    1: '点赞',
    2: '评论',
    3: '发布'
  }
  return labels[level] || '未知'
}

function permissionLevelDesc(level: number): string {
  const descs: Record<number, string> = {
    0: '浏览 - 仅可浏览内容',
    1: '点赞 - 可点赞、浏览',
    2: '评论 - 可评论、点赞、浏览',
    3: '发布 - 可发布、评论、点赞、浏览'
  }
  return descs[level] || '未知权限'
}

// 获取国家简码（使用库）
function getCountryCode(countryName: string): string {
  if (!countryName) return ''

  try {
    // 尝试通过国家名称查找
    const country = lookup.byCountry(countryName)
    if (country) {
      return country.iso2
    }

    // 如果找不到，返回前两个字母的大写
    return countryName.substring(0, 2).toUpperCase()
  } catch (error) {
    return countryName.substring(0, 2).toUpperCase()
  }
}

// 获取活动类型标签
function getActivityTypeLabel(activityType: string): string {
  const labels: Record<string, string> = {
    'heavy_use': '重度使用',
    'moderate_use': '中度使用',
    'light_use': '轻度使用'
  }
  return labels[activityType] || activityType
}

// 获取活动类型颜色
function getActivityTypeColor(activityType: string): string {
  const colors: Record<string, string> = {
    'heavy_use': 'danger',
    'moderate_use': 'success',
    'light_use': ''
  }
  return colors[activityType] || ''
}

function getLlmName(llmId: number | null): string {
  if (!llmId) return '默认LLM'
  const llm = llmProviders.value.find(l => l.id === llmId)
  return llm ? llm.name : `LLM #${llmId}`
}

async function toggleAccountActive(account: any) {
  try {
    await $fetch(`/api/accounts/${account.id}`, {
      method: 'PUT',
      body: {
        is_active: account.isActive
      }
    })
    ElMessage.success('账户状态更新成功')
  } catch (error: any) {
    account.isActive = !account.isActive
    ElMessage.error(error.data?.message || '更新失败')
  }
}

onMounted(() => {
  loadAccounts()
  loadCountries()
  loadLanguages()
  loadPlatforms()
  loadLlmProviders()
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

.accounts-table {
  border-radius: 0;
}

.accounts-table :deep(th) {
  background: #ecf0f1 !important;
  font-weight: 600;
  color: #2c3e50;
}

.accounts-table :deep(.el-table__row:hover) {
  background: #f8f9fa;
}

/* 快捷操作按钮 */
.quick-actions {
  display: flex;
  gap: 4px;
  justify-content: center;
  align-items: center;
}

.quick-actions .el-button {
  padding: 4px;
  margin: 0;
}

.quick-actions .el-button:not(.action-disabled):hover {
  color: #409eff;
}

.quick-actions .action-disabled {
  color: #c0c4cc;
  cursor: not-allowed;
}

.quick-actions .action-disabled:hover {
  color: #c0c4cc;
}

/* Badge 组样式 */
.badge-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.badge-item {
  font-size: 12px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 2px;
  border: none;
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

/* 权限Slider样式 */
.slider-container {
  width: 95%;
}

.slider-container :deep(.el-slider__marks-text) {
  margin-top: 5px;
  font-size: 11px;
  white-space: nowrap;
}

.permission-desc {
  margin-top: 30px;
  padding: 5px;
  background: #f5f7fa;
  border-radius: 4px;
  font-size: 13px;
  color: #606266;
  text-align: center;
}

.hint-text {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  margin-left: 10px;
}

/* vue-tel-input 样式 - 扁平化设计，与Element Plus一致 */
:deep(.vue-tel-input) {
  border: 1px solid #dcdfe6;
  border-radius: 0;
  transition: border-color 0.3s;
  background-color: #ffffff;
  box-shadow: none;
}

:deep(.vue-tel-input:hover) {
  border-color: #c0c4cc;
}

:deep(.vue-tel-input:focus-within) {
  border-color: #409eff;
  box-shadow: none;
}

:deep(.vti__input) {
  border: none !important;
  padding: 0 12px;
  font-size: 14px;
  height: 32px;
  line-height: 32px;
  background-color: transparent;
  color: #606266;
}

:deep(.vti__input::placeholder) {
  color: #c0c4cc;
}

:deep(.vti__dropdown) {
  border-right: 1px solid #dcdfe6;
  padding: 0 8px;
  background-color: #ffffff;
  min-width: 90px;
}

:deep(.vti__dropdown:hover) {
  background-color: #f5f7fa;
}

:deep(.vti__dropdown-list) {
  border-radius: 0;
  border: 1px solid #e4e7ed;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

:deep(.vti__dropdown-item) {
  padding: 8px 12px;
  font-size: 14px;
}

:deep(.vti__dropdown-item:hover) {
  background-color: #f5f7fa;
}

:deep(.vti__dropdown-item.highlighted) {
  background-color: #f5f7fa;
}

:deep(.vti__selection) {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 电话号码验证提示样式 */
.phone-validation {
  font-size: 12px;
  margin-top: 4px;
  padding: 4px 8px;
  border-radius: 3px;
}

.phone-validation.valid {
  color: #67c23a;
  background: #f0f9ff;
}

/* 修复对话框底部灰色背景 */
:deep(.el-dialog__header) {
  background: #ffffff;
  padding: 20px;
  margin: 0;
}

:deep(.el-dialog__footer) {
  background: #ffffff;
  padding: 20px;
}

:deep(.el-dialog__body) {
  background: #ffffff;
  padding: 20px;
}
</style>
