import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * Vite 构建配置。
 *
 * 设计要点：
 * 1. 开发期通过 /api 代理访问 Java 网关，避免浏览器跨域问题；
 * 2. WebSocket 同样走 /ws 代理，保证 PC 与手机端使用同一套相对地址；
 * 3. 生产构建不写 sourcemap，减小部署体积。
 */
export default defineConfig(({ mode }) => {
  // 读取当前模式下的全部环境变量（包含 VITE_ 前缀与自定义变量）
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000'

  return {
    plugins: [vue()],

    resolve: {
      alias: {
        // 统一使用 @ 指向 src，避免深层相对路径
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    server: {
      host: '0.0.0.0',
      port: Number(env.VITE_PORT) || 3000,
      open: false,

      proxy: {
        // /api/bleDevice/... -> http://127.0.0.1:8000/bleDevice/...
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/api/, ''),
        },
        // /ws -> ws://127.0.0.1:8000/ws（原生 WebSocket JSON 帧，不使用 STOMP）
        '/ws': {
          target: proxyTarget,
          changeOrigin: true,
          ws: true,
        },
      },
    },

    build: {
      outDir: 'dist',
      sourcemap: mode !== 'production',
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          // 把 UI 库与框架运行时拆成独立 chunk，业务页面改动不会导致大包整体失效
          manualChunks(id) {
            if (
              id.includes('node_modules/element-plus') ||
              id.includes('node_modules/@element-plus/icons-vue')
            ) {
              return 'element-plus'
            }
            if (id.includes('node_modules/vue') || id.includes('node_modules/vue-router')) {
              return 'vue-vendor'
            }
            return undefined
          },
        },
      },
    },
  }
})
