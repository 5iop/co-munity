<template>
  <el-card class="yaml-viewer-card" shadow="hover">
    <template #header>
      <div class="card-header">
        <span class="card-title">{{ title }}</span>
        <el-icon><Document /></el-icon>
      </div>
    </template>
    <div class="yaml-content">
      <div v-if="loading" class="loading-container">
        <el-icon class="is-loading"><Loading /></el-icon>
        <span>加载配置文件...</span>
      </div>
      <div v-else-if="error" class="error-container">
        <el-icon><WarningFilled /></el-icon>
        <span>{{ error }}</span>
      </div>
      <pre v-else class="yaml-code"><code ref="codeBlock" class="language-yaml">{{ yamlContent }}</code></pre>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, onMounted } from 'vue'
import { Document, Loading, WarningFilled } from '@element-plus/icons-vue'
import hljs from 'highlight.js/lib/core'
import yaml from 'highlight.js/lib/languages/yaml'
import 'highlight.js/styles/github.css'

// 注册 YAML 语言支持
hljs.registerLanguage('yaml', yaml)

interface Props {
  title?: string
  apiUrl: string
  maxHeight?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: '配置文件',
  maxHeight: '600px'
})

const loading = ref(false)
const error = ref('')
const yamlContent = ref('')
const codeBlock = ref<HTMLElement | null>(null)

async function loadYaml() {
  loading.value = true
  error.value = ''
  try {
    const res = await $fetch(props.apiUrl) as any
    yamlContent.value = res.data.content

    // 等待 DOM 更新后再应用高亮
    await nextTick()
    if (codeBlock.value) {
      hljs.highlightElement(codeBlock.value)
    }
  } catch (err) {
    error.value = '无法加载配置文件'
    console.error('Failed to load YAML:', err)
  } finally {
    loading.value = false
  }
}

// 监听 apiUrl 变化，重新加载
watch(() => props.apiUrl, () => {
  loadYaml()
})

onMounted(() => {
  loadYaml()
})

// 暴露刷新方法
defineExpose({
  reload: loadYaml
})
</script>

<style scoped>
.yaml-viewer-card {
  border-radius: 0;
  border: 1px solid #bdc3c7;
  transition: all 0.3s ease;
}

.yaml-viewer-card:hover {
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

.yaml-viewer-card :deep(.el-card__header) {
  background: #ecf0f1;
  color: #2c3e50;
  padding: 16px 20px;
  border-bottom: 1px solid #bdc3c7;
}

.card-header .el-icon {
  font-size: 20px;
  color: #7f8c8d;
}

/* YAML 配置显示样式 */
.yaml-content {
  max-height: v-bind(maxHeight);
  overflow-y: auto;
}

.loading-container,
.error-container {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 20px;
  color: #909399;
  font-size: 14px;
}

.error-container {
  color: #f56c6c;
}

.yaml-code {
  margin: 0;
  padding: 0;
  background: #f8f9fa;
  border: 1px solid #e0e0e0;
  border-radius: 0;
  overflow-x: auto;
}

.yaml-code code {
  display: block;
  padding: 16px;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #2c3e50;
  white-space: pre;
  overflow-x: auto;
}

/* highlight.js 样式覆盖 */
.yaml-code :deep(.hljs-comment) {
  color: #95a5a6;
  font-style: italic;
}

.yaml-code :deep(.hljs-attr) {
  color: #e74c3c;
  font-weight: 600;
}

.yaml-code :deep(.hljs-string) {
  color: #27ae60;
}

.yaml-code :deep(.hljs-number) {
  color: #f39c12;
}

.yaml-code :deep(.hljs-literal) {
  color: #9b59b6;
  font-weight: 600;
}

.yaml-code :deep(.hljs-bullet) {
  color: #3498db;
  font-weight: bold;
}
</style>
