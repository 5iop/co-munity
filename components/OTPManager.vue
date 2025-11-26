<template>
  <el-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :title="`OTP 管理 - ${account?.username || ''}`"
    width="600px"
  >
    <div class="otp-container">
      <!-- 实时OTP验证码显示 -->
      <el-alert
        v-if="otpSecret && secretValidation.isValid"
        type="success"
        :closable="false"
        class="otp-alert"
      >
        <div class="otp-alert-content">
          <div class="otp-row">
            <div class="otp-left">
              <span class="otp-label">OTP(30秒刷新):</span>
              <span class="otp-code">{{ currentOTP }}</span>
            </div>
            <el-button
              type="text"
              class="copy-btn"
              @click="copyOTP"
            >
              <el-icon :size="18"><CopyDocument /></el-icon>
            </el-button>
          </div>
          <el-progress
            :percentage="otpProgress"
            :show-text="false"
            :stroke-width="6"
            :color="otpProgress > 20 ? '#67c23a' : '#f56c6c'"
            class="otp-progress"
          />
        </div>
      </el-alert>

      <el-form label-width="120px">
        <el-form-item label="密钥 (Base32)" required>
          <el-input
            v-model="otpSecret"
            placeholder="如: JBSWY3DPEHPK3PXP 或 GYZV KNSF D23T 52BP"
            type="textarea"
            :rows="3"
            @input="onSecretInput"
          />
          <div v-if="otpSecret" class="secret-preview">
            <div class="secret-info">
              <span class="secret-label">清理后:</span>
              <code class="secret-value">{{ cleanedSecret }}</code>
            </div>
            <div v-if="secretValidation.isValid" class="validation-success">
              ✓ 有效的 Base32 密钥 ({{ cleanedSecret.length }} 字符)
            </div>
            <div v-else class="validation-error">
              ✗ 无效的 Base32 密钥。应只包含大写字母 A-Z 和数字 2-7
            </div>
          </div>

          <!-- 二维码上传区域 -->
          <div class="qr-upload-section">
            <el-upload
              class="qr-uploader-inline"
              drag
              :auto-upload="false"
              :on-change="handleQRCodeUpload"
              :show-file-list="false"
              accept="image/*"
            >
              <el-icon class="el-icon--upload"><upload-filled /></el-icon>
              <div class="el-upload__text">
                拖拽二维码图片到这里解析密钥
              </div>
            </el-upload>
          </div>
        </el-form-item>
      </el-form>

      <div class="otp-actions">
        <el-button @click="$emit('update:modelValue', false)">取消</el-button>
        <el-button
          v-if="account?.otpSecret"
          type="danger"
          @click="deleteOTP"
          :loading="saving"
        >
          删除 OTP
        </el-button>
        <el-button
          type="primary"
          @click="saveOTP"
          :loading="saving"
          :disabled="!otpSecret || !secretValidation.isValid"
        >
          保存
        </el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { UploadFilled, CopyDocument } from '@element-plus/icons-vue'

interface Props {
  modelValue: boolean
  account: any
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
  (e: 'deleted'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const saving = ref(false)
const otpRefreshInterval = ref<any>(null)
const otpSecret = ref('')
const currentOTP = ref('------')
const otpProgress = ref(0)

// OTP 密钥验证
const secretValidation = reactive({
  isValid: false
})

// 清理后的密钥（移除空格、转大写）
const cleanedSecret = computed(() => {
  return otpSecret.value
    .replace(/\s/g, '') // 移除所有空格
    .toUpperCase() // 转大写
})

// 验证 Base32 格式（只包含 A-Z 和 2-7）
function validateBase32(secret: string): boolean {
  if (!secret) return false
  const base32Regex = /^[A-Z2-7]+=*$/
  return base32Regex.test(secret)
}

// 验证密钥并尝试生成OTP代码（使用后端API）
async function validateSecretAndGenerateOTP(secret: string): Promise<boolean> {
  if (!secret) return false

  // 首先验证Base32格式
  if (!validateBase32(secret)) {
    console.log('Base32 format validation failed for:', secret)
    return false
  }

  // 调用后端API生成OTP代码来验证密钥是否真正有效
  try {
    const response = await $fetch('/api/otp/generate', {
      method: 'POST',
      body: { secret }
    }) as any

    console.log('Generated OTP code:', response.data.token, 'for secret length:', secret.length)
    // 验证生成的代码是否为6位数字
    const isValid = /^\d{6}$/.test(response.data.token)
    if (!isValid) {
      console.log('Generated code is not 6 digits:', response.data.token)
    }
    return isValid
  } catch (error) {
    console.error('Error generating OTP:', error)
    return false
  }
}

// 密钥输入处理
async function onSecretInput() {
  secretValidation.isValid = await validateSecretAndGenerateOTP(cleanedSecret.value)
  // 立即更新OTP显示
  await updateOTP()
}

function startOTPRefresh() {
  stopOTPRefresh()
  updateOTP()
  otpRefreshInterval.value = setInterval(updateOTP, 1000)
}

function stopOTPRefresh() {
  if (otpRefreshInterval.value) {
    clearInterval(otpRefreshInterval.value)
    otpRefreshInterval.value = null
  }
}

async function updateOTP() {
  const secret = cleanedSecret.value
  if (!secret) {
    currentOTP.value = '------'
    otpProgress.value = 0
    return
  }

  try {
    const response = await $fetch('/api/otp/generate', {
      method: 'POST',
      body: { secret }
    }) as any

    const code = response.data.token
    const remaining = response.data.timeRemaining

    console.log('updateOTP - Generated code:', code, 'Secret length:', secret.length)
    // 验证生成的代码是否为6位数字
    if (/^\d{6}$/.test(code)) {
      currentOTP.value = code
      otpProgress.value = (remaining / 30) * 100

      // 如果成功生成，更新验证状态
      if (!secretValidation.isValid) {
        secretValidation.isValid = true
      }
    } else {
      console.log('updateOTP - Code is not 6 digits:', code)
      currentOTP.value = '无效'
      otpProgress.value = 0
      secretValidation.isValid = false
    }
  } catch (error) {
    console.error('updateOTP - Error:', error)
    currentOTP.value = '错误'
    otpProgress.value = 0
    secretValidation.isValid = false
  }
}

// 复制OTP代码
function copyOTP() {
  if (currentOTP.value && /^\d{6}$/.test(currentOTP.value)) {
    navigator.clipboard.writeText(currentOTP.value).then(() => {
      ElMessage.success('OTP代码已复制')
    }).catch(() => {
      ElMessage.error('复制失败')
    })
  }
}

async function handleQRCodeUpload(file: any) {
  const img = new Image()
  const reader = new FileReader()

  reader.onload = (e) => {
    img.src = e.target?.result as string
    img.onload = async () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      canvas.width = img.width
      canvas.height = img.height
      ctx?.drawImage(img, 0, 0)

      const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height)
      if (!imageData) {
        ElMessage.error('无法读取图片')
        return
      }

      try {
        const jsQR = (await import('jsqr')).default
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code && code.data.startsWith('otpauth://')) {
          // 解析 otpauth URL 提取 secret
          try {
            const url = new URL(code.data)
            const params = new URLSearchParams(url.search)
            const secret = params.get('secret')

            if (secret) {
              otpSecret.value = secret
              // 验证密钥并尝试生成OTP
              secretValidation.isValid = await validateSecretAndGenerateOTP(cleanedSecret.value)
              // 立即更新OTP显示
              await updateOTP()

              if (secretValidation.isValid) {
                ElMessage.success('二维码解析成功，密钥已填充并验证')
              } else {
                ElMessage.warning('二维码解析成功，但密钥验证失败')
              }
            } else {
              ElMessage.error('二维码中未找到密钥')
            }
          } catch (error) {
            ElMessage.error('二维码解析失败')
          }
        } else {
          ElMessage.error('未找到有效的 OTP 二维码')
        }
      } catch (error) {
        ElMessage.error('二维码解析失败')
      }
    }
  }

  reader.readAsDataURL(file.raw)
}

async function saveOTP() {
  if (!props.account) {
    ElMessage.warning('未找到账号信息')
    return
  }

  // 验证密钥
  if (!otpSecret.value) {
    ElMessage.warning('请输入密钥')
    return
  }

  if (!secretValidation.isValid) {
    ElMessage.warning('请输入有效的 Base32 密钥')
    return
  }

  // 直接保存密钥
  saving.value = true
  try {
    await $fetch(`/api/accounts/${props.account.id}`, {
      method: 'PUT',
      body: {
        otp_secret: cleanedSecret.value // 保存清理后的密钥
      }
    })
    ElMessage.success('OTP 已保存')
    emit('update:modelValue', false)
    emit('saved')
    stopOTPRefresh()
  } catch (error: any) {
    ElMessage.error(error.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function deleteOTP() {
  if (!props.account) {
    ElMessage.warning('未找到账号信息')
    return
  }

  try {
    await ElMessageBox.confirm(
      '确定要删除此账号的 OTP 验证器吗？删除后将无法生成验证码。',
      '删除确认',
      {
        confirmButtonText: '确定删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    saving.value = true
    try {
      await $fetch(`/api/accounts/${props.account.id}`, {
        method: 'PUT',
        body: {
          otp_secret: null
        }
      })

      // 清空数据
      otpSecret.value = ''
      secretValidation.isValid = false
      currentOTP.value = '------'
      otpProgress.value = 0

      ElMessage.success('OTP 已删除')
      emit('update:modelValue', false)
      emit('deleted')
      stopOTPRefresh()
    } catch (error: any) {
      ElMessage.error(error.data?.message || '删除失败')
    } finally {
      saving.value = false
    }
  } catch (error) {
    // 用户取消
  }
}

// 监听对话框打开/关闭
watch(() => props.modelValue, async (newValue) => {
  if (newValue) {
    // 对话框打开时，加载现有密钥
    otpSecret.value = props.account?.otpSecret || ''

    // 验证密钥并尝试生成OTP
    if (otpSecret.value) {
      secretValidation.isValid = await validateSecretAndGenerateOTP(cleanedSecret.value)
    } else {
      secretValidation.isValid = false
    }

    startOTPRefresh()
  } else {
    // 对话框关闭时，停止刷新
    stopOTPRefresh()
  }
})

// 组件卸载时清理定时器
onUnmounted(() => {
  stopOTPRefresh()
})
</script>

<style scoped>
/* OTP 相关样式 */
.otp-container {
  padding: 10px 0;
}

.otp-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

/* OTP Alert 组件 - 扁平化风格 */
.otp-alert {
  margin-bottom: 20px;
  border-radius: 0;
}

.otp-alert :deep(.el-alert__content) {
  width: 100%;
  text-align: left;
}

.otp-alert-content {
  padding: 8px 0;
  width: 100%;
}

.otp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.otp-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.otp-label {
  font-size: 14px;
  font-weight: 500;
  color: #606266;
  white-space: nowrap;
}

.otp-code {
  font-size: 24px;
  font-weight: 700;
  font-family: 'Courier New', 'Monaco', monospace;
  letter-spacing: 4px;
  color: #67c23a;
}

.copy-btn {
  padding: 4px;
  color: #409eff;
}

.copy-btn:hover {
  color: #66b1ff;
}

.otp-progress {
  width: 100%;
  margin-top: 0;
}

/* 密钥预览样式 */
.secret-preview {
  margin-top: 12px;
  padding: 12px;
  background: #f5f7fa;
  border-radius: 0;
  border: 1px solid #e0e0e0;
}

.secret-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.secret-label {
  font-size: 13px;
  color: #606266;
  font-weight: 500;
}

.secret-value {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  background: #ecf0f1;
  padding: 4px 8px;
  border-radius: 0;
  color: #2c3e50;
  word-break: break-all;
  border: 1px solid #bdc3c7;
}

.validation-success {
  color: #67c23a;
  font-size: 13px;
  font-weight: 500;
}

.validation-error {
  color: #f56c6c;
  font-size: 13px;
  font-weight: 500;
}

/* 二维码上传区域 */
.qr-upload-section {
  margin-top: 16px;
}

.qr-uploader-inline {
  width: 100%;
}

.qr-uploader-inline :deep(.el-upload) {
  width: 100%;
  border-radius: 0;
  border: 1px dashed #bdc3c7;
}

.qr-uploader-inline :deep(.el-upload:hover) {
  border-color: #409eff;
}

.qr-uploader-inline :deep(.el-upload-dragger) {
  padding: 20px;
  border-radius: 0;
  border: none;
  background: #f8f9fa;
}

.qr-uploader-inline :deep(.el-upload-dragger:hover) {
  background: #ecf5ff;
}
</style>
