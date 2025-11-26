// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: true },

  modules: [
    '@element-plus/nuxt'
  ],

  css: [
    'element-plus/dist/index.css',
    '~/assets/css/main.css'
  ],

  app: {
    head: {
      title: 'Co-munity - Account & Content Queue System',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'AI社区账号与内容队列管理系统' }
      ]
    }
  },

  runtimeConfig: {
    // 服务器端配置
    dbPath: process.env.DB_PATH || './data/comunity.db',
    virtualTimeOffset: 0, // 虚拟时间偏移（秒）

    // 公共配置（客户端可访问）
    public: {
      apiBase: '/api'
    }
  },

  nitro: {
    experimental: {
      tasks: true
    }
  },

  vite: {
    define: {
      'global': 'globalThis',
    },
    resolve: {
      alias: {
        buffer: 'buffer'
      }
    },
    optimizeDeps: {
      include: ['buffer']
    }
  }
})
