/**
 * 平台管理 Composable
 * 统一管理平台列表的获取和缓存
 */

import { ref } from 'vue'

interface Platform {
  value: string
  label: string
}

// 全局缓存平台列表
const platformsCache = ref<Platform[]>([])
const isLoading = ref(false)
const isLoaded = ref(false)

export const usePlatforms = () => {
  /**
   * 获取平台列表
   * @param forceReload 是否强制重新加载（忽略缓存）
   */
  const loadPlatforms = async (forceReload: boolean = false): Promise<Platform[]> => {
    // 如果已加载且不强制重新加载，直接返回缓存
    if (isLoaded.value && !forceReload && platformsCache.value.length > 0) {
      return platformsCache.value
    }

    // 如果正在加载中，等待加载完成
    if (isLoading.value) {
      return new Promise((resolve) => {
        const checkInterval = setInterval(() => {
          if (!isLoading.value) {
            clearInterval(checkInterval)
            resolve(platformsCache.value)
          }
        }, 100)
      })
    }

    isLoading.value = true
    try {
      const res = await $fetch('/api/platforms') as any
      platformsCache.value = res.data || []
      isLoaded.value = true
      return platformsCache.value
    } catch (error) {
      console.error('Failed to load platforms:', error)
      return []
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 获取缓存的平台列表（不会触发加载）
   */
  const getPlatforms = (): Platform[] => {
    return platformsCache.value
  }

  /**
   * 根据 value 查找平台标签
   */
  const getPlatformLabel = (value: string): string => {
    const platform = platformsCache.value.find(p => p.value === value)
    return platform?.label || value
  }

  /**
   * 清除缓存
   */
  const clearCache = () => {
    platformsCache.value = []
    isLoaded.value = false
  }

  return {
    platforms: platformsCache,
    isLoading,
    isLoaded,
    loadPlatforms,
    getPlatforms,
    getPlatformLabel,
    clearCache
  }
}
