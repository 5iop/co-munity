<template>
  <el-container class="app-container">
    <!-- 顶部导航栏 -->
    <el-header class="app-header">
      <div class="header-content">
        <div class="logo-section">
          <img src="/logo.png" alt="Co-munity" class="logo-image" />
          <span class="logo-subtitle">| AI 社区管理系统</span>
        </div>
        <div class="header-actions">
          <el-button @click="refreshPage" circle>
            <el-icon><Refresh /></el-icon>
          </el-button>
        </div>
      </div>
    </el-header>

    <el-container class="main-container">
      <!-- 侧边栏导航 -->
      <el-aside width="200px" class="app-sidebar">
        <el-menu
          :default-active="currentRoute"
          router
          class="sidebar-menu"
        >
          <el-menu-item index="/accounts">
            <el-icon><User /></el-icon>
            <span>社交账号</span>
          </el-menu-item>
          <el-menu-item index="/planning">
            <el-icon><Clock /></el-icon>
            <span>上线规划</span>
          </el-menu-item>
          <el-menu-item index="/sessions">
            <el-icon><Calendar /></el-icon>
            <span>上线时间</span>
          </el-menu-item>
          <el-menu-item index="/llm-providers">
            <el-icon><Setting /></el-icon>
            <span>LLM 管理</span>
          </el-menu-item>
          <el-menu-item index="/alert-config">
            <el-icon><Bell /></el-icon>
            <span>告警配置</span>
          </el-menu-item>
          <el-menu-item index="/api-docs">
            <el-icon><Document /></el-icon>
            <span>API 文档</span>
          </el-menu-item>
          <el-menu-item index="/system-logs">
            <el-icon><List /></el-icon>
            <span>系统日志</span>
          </el-menu-item>
        </el-menu>
      </el-aside>

      <!-- 主内容区域 -->
      <el-main class="app-main">
        <NuxtPage />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Refresh, User, Calendar, Clock, Setting, UserFilled, Bell, Document, List } from '@element-plus/icons-vue'

const route = useRoute()
const currentRoute = computed(() => route.path)

function refreshPage() {
  window.location.reload()
}
</script>

<style scoped>
.app-container {
  height: 100vh;
  background: #f0f2f5;
}

.app-header {
  background: #2c3e50;
  color: white;
  display: flex;
  align-items: center;
  padding: 0 24px;
  border-bottom: 1px solid #34495e;
  height: 60px;
  z-index: 1000;
}

.header-content {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.logo-section {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-icon {
  font-size: 28px;
  color: white;
}

.logo-image {
  height: 28px;
  width: auto;
  display: block;
}

.logo-subtitle {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.85);
  font-weight: 400;
  margin-bottom: 3px;
}

.header-actions :deep(.el-button) {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
}

.header-actions :deep(.el-button:hover) {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.5);
}

.main-container {
  height: calc(100vh - 60px);
}

.app-sidebar {
  background: white;
  border-right: 1px solid #bdc3c7;
}

.sidebar-menu {
  border: none;
  padding: 12px 0;
}

.sidebar-menu :deep(.el-menu-item) {
  height: 44px;
  line-height: 44px;
  margin: 2px 0;
  border-radius: 0;
  transition: none;
}

.sidebar-menu :deep(.el-menu-item:hover) {
  background: #f5f7fa;
}

.sidebar-menu :deep(.el-menu-item.is-active) {
  background: #ecf5ff;
  color: #3498db;
  font-weight: 600;
}

.sidebar-menu :deep(.el-menu-item.is-active .el-icon) {
  color: #3498db;
}

.sidebar-menu :deep(.el-icon) {
  font-size: 16px;
  margin-right: 10px;
}

.app-main {
  background: #f0f2f5;
  padding: 24px;
  overflow-y: auto;
}

/* Custom scrollbar for main area */
.app-main::-webkit-scrollbar {
  width: 8px;
}

.app-main::-webkit-scrollbar-track {
  background: #f0f2f5;
}

.app-main::-webkit-scrollbar-thumb {
  background: #bdc3c7;
  border-radius: 4px;
}

.app-main::-webkit-scrollbar-thumb:hover {
  background: #95a5a6;
}
</style>

<style>
/* 全局弹窗样式 - 去除标题栏灰色背景 */
.el-dialog__header {
  background: white !important;
  border-bottom: 1px solid #e0e0e0;
  padding: 16px 20px;
}

.el-dialog__title {
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.el-dialog__body {
  padding: 20px;
}

.el-dialog__footer {
  padding: 12px 20px;
  border-top: 1px solid #e0e0e0;
}
</style>
