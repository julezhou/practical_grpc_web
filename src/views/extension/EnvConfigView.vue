<template>
  <div>
    <PageHeader title="环境配置" description="当前生效的前端运行参数，均来自 Vite 环境变量。" />

    <section class="panel">
      <div class="kv-list">
        <div v-for="item in configItems" :key="item.label" class="kv-row">
          <span class="kv-label">{{ item.label }}</span>
          <span class="kv-value mono">{{ item.value }}</span>
        </div>
      </div>
    </section>

    <section class="panel">
      <h3 class="panel-title">配置文件说明</h3>
      <ul class="page-desc" style="line-height: 2">
        <li>.env：所有模式共用的标题、超时与原生 WebSocket 说明。</li>
        <li>.env.development：开发代理目标、API 前缀与本地端口。</li>
        <li>.env.production：生产环境同源转发约定。</li>
      </ul>
      <pre class="code-block mt-md">{{ envSample }}</pre>
    </section>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import appConfig from '@/config'

const configItems = [
  { label: '运行模式', value: appConfig.env },
  { label: 'API 基地址', value: appConfig.apiBaseUrl },
  { label: '请求超时', value: `${appConfig.timeout} ms` },
  { label: 'WebSocket 地址', value: appConfig.wsUrl },
  { label: '事件通道', value: appConfig.wsEventChannel },
  { label: '回声通道', value: appConfig.wsEchoChannel },
  { label: '系统通道', value: appConfig.wsSystemChannel },
]

const envSample = `# .env.development
VITE_API_BASE_URL=/api
VITE_PROXY_TARGET=http://127.0.0.1:8000
VITE_PORT=3000
VITE_WS_URL=

# 开发代理规则（vite.config.ts）
/api/bleDevice/selectPage
  -> http://127.0.0.1:8000/bleDevice/selectPage`
</script>
