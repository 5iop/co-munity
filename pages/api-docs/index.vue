<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">Agent API 文档</h2>
        <p class="page-subtitle">基于 OpenAPI 3.0 规范的 API 接口文档</p>
      </div>
      <div class="header-actions">
        <el-button @click="downloadOpenAPI" size="large">
          <el-icon><Download /></el-icon>
          下载 OpenAPI 规范
        </el-button>
      </div>
    </div>

    <el-card shadow="hover" class="api-card">
      <div id="swagger-ui"></div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { Download } from '@element-plus/icons-vue'

onMounted(() => {
  loadSwaggerUI()
})

async function loadSwaggerUI() {
  // 动态加载Swagger UI资源
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.10.5/swagger-ui.css'
  document.head.appendChild(link)

  const script = document.createElement('script')
  script.src = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.10.5/swagger-ui-bundle.js'
  script.onload = () => {
    initSwaggerUI()
  }
  document.head.appendChild(script)
}

function initSwaggerUI() {
  // @ts-ignore
  if (window.SwaggerUIBundle) {
    // @ts-ignore
    window.SwaggerUIBundle({
      url: '/openapi.yaml',
      dom_id: '#swagger-ui',
      deepLinking: true,
      presets: [
        // @ts-ignore
        window.SwaggerUIBundle.presets.apis,
        // @ts-ignore
        window.SwaggerUIBundle.SwaggerUIStandalonePreset
      ],
      layout: 'BaseLayout',
      defaultModelsExpandDepth: 1,
      defaultModelExpandDepth: 1,
      docExpansion: 'list',
      filter: true,
      tryItOutEnabled: true
    })
  }
}

function downloadOpenAPI() {
  window.open('/openapi.yaml', '_blank')
}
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

.api-card {
  border-radius: 0;
  border: 1px solid #bdc3c7;
}

.api-card :deep(.el-card__body) {
  padding: 0;
}

#swagger-ui {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

/* Swagger UI 样式优化 */
:deep(.swagger-ui) {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

:deep(.swagger-ui .topbar) {
  display: none;
}

:deep(.swagger-ui .information-container) {
  padding: 20px;
  background: #ecf0f1;
  border-bottom: 2px solid #bdc3c7;
}

:deep(.swagger-ui .info) {
  margin: 0;
}

:deep(.swagger-ui .info .title) {
  font-size: 28px;
  color: #2c3e50;
  font-weight: 700;
}

:deep(.swagger-ui .info .description) {
  color: #606266;
  margin-top: 12px;
}

:deep(.swagger-ui .scheme-container) {
  padding: 20px;
  background: white;
  border-bottom: 1px solid #e0e0e0;
}

:deep(.swagger-ui .opblock-tag) {
  border-bottom: 1px solid #e0e0e0;
  padding: 16px 20px;
  font-size: 18px;
  font-weight: 600;
}

:deep(.swagger-ui .opblock) {
  border-radius: 0;
  border: 1px solid #e0e0e0;
  margin-bottom: 12px;
}

:deep(.swagger-ui .opblock .opblock-summary) {
  padding: 12px 20px;
}

:deep(.swagger-ui .opblock.opblock-post) {
  border-color: #49cc90;
  background: rgba(73, 204, 144, 0.05);
}

:deep(.swagger-ui .opblock.opblock-get) {
  border-color: #61affe;
  background: rgba(97, 175, 254, 0.05);
}

:deep(.swagger-ui .opblock .opblock-summary-method) {
  border-radius: 0;
  padding: 6px 12px;
  font-weight: 600;
}

:deep(.swagger-ui .btn) {
  border-radius: 0;
  font-weight: 500;
}

:deep(.swagger-ui .btn.execute) {
  background: #3498db;
  border-color: #3498db;
}

:deep(.swagger-ui .btn.execute:hover) {
  background: #2980b9;
  border-color: #2980b9;
}

:deep(.swagger-ui .response-col_status) {
  font-weight: 600;
}

:deep(.swagger-ui .response-col_status.response-undocumented) {
  display: none;
}

:deep(.swagger-ui .tab) {
  border-radius: 0;
}

:deep(.swagger-ui .tab.active) {
  background: #3498db;
  border-color: #3498db;
}

:deep(.swagger-ui .model-box) {
  border-radius: 0;
  border: 1px solid #e0e0e0;
}

:deep(.swagger-ui .model-title) {
  font-weight: 600;
  color: #2c3e50;
}

:deep(.swagger-ui table thead tr td,
.swagger-ui table thead tr th) {
  font-weight: 600;
  color: #2c3e50;
  background: #ecf0f1;
}

:deep(.swagger-ui .parameter__name) {
  font-weight: 600;
}

:deep(.swagger-ui .parameter__type) {
  color: #e74c3c;
  font-weight: 500;
}
</style>
