<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAgentStore } from '@/composables/useAgentStore'

const router = useRouter()
const { state, status } = useAgentStore()

const gatewayLabel = computed(() => {
  if (state.dataSource === 'mock') return '演示数据'
  if (state.dataSource === 'live') return '实时网关'
  return '连接中'
})

const gatewayType = computed(() =>
  state.dataSource === 'live' ? 'success' : state.dataSource === 'mock' ? 'warning' : 'info',
)

const streamLabel = computed(() => {
  const labels: Record<string, string> = {
    connecting: '连接中',
    live: '实时事件',
    mock: '模拟事件',
    offline: '未连接',
  }
  return labels[state.streamMode] ?? state.streamMode
})

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>蓝牙代理控制台</h1>
      <p>Web 通过 Java 网关调用 Python gRPC Agent，统一管理 BLE 扫描、连接与通信。</p>
    </div>
    <div class="heading-actions">
      <el-tag :type="gatewayType" effect="dark">{{ gatewayLabel }}</el-tag>
      <el-button type="primary" @click="router.push('/devices')">前往设备中心</el-button>
    </div>
  </section>

  <section class="stat-grid">
    <el-card>
      <div class="stat-label">网关状态</div>
      <div class="stat-value">{{ gatewayLabel }}</div>
      <div class="stat-foot">事件通道：{{ streamLabel }}</div>
    </el-card>
    <el-card>
      <div class="stat-label">Agent 版本</div>
      <div class="stat-value version">{{ state.health?.version ?? '--' }}</div>
      <div class="stat-foot">{{ state.health?.name ?? '等待健康检查' }}</div>
    </el-card>
    <el-card>
      <div class="stat-label">已发现设备</div>
      <div class="stat-value">{{ status?.discoveredCount ?? 0 }}</div>
      <div class="stat-foot">扫描中：{{ status?.scanning ? '是' : '否' }}</div>
    </el-card>
    <el-card>
      <div class="stat-label">已连接设备</div>
      <div class="stat-value">{{ status?.connectedCount ?? 0 }}</div>
      <div class="stat-foot">
        {{ status?.connectedDevices?.length ? status.connectedDevices.join(', ') : '暂无连接' }}
      </div>
    </el-card>
  </section>

  <section class="dashboard-grid">
    <el-card>
      <template #header>
        <div class="card-header">
          <strong>运行概览</strong>
          <el-tag size="small" :type="status?.closed ? 'danger' : 'success'">
            {{ status?.closed ? '已关闭' : '运行中' }}
          </el-tag>
        </div>
      </template>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="服务状态">
          {{ state.health?.status ?? '--' }}
        </el-descriptions-item>
        <el-descriptions-item label="健康检查">
          {{ state.health?.success ? '通过' : '未通过' }}
        </el-descriptions-item>
        <el-descriptions-item label="扫描状态">
          {{ status?.scanning ? '正在扫描' : '空闲' }}
        </el-descriptions-item>
        <el-descriptions-item label="连接上限">
          {{ status?.connectedCount ?? 0 }} 台已连接
        </el-descriptions-item>
      </el-descriptions>
      <div class="quick-actions">
        <el-button @click="router.push('/devices')">扫描设备</el-button>
        <el-button @click="router.push('/communication')">通信控制</el-button>
        <el-button @click="router.push('/events')">事件日志</el-button>
      </div>
    </el-card>

    <el-card>
      <template #header>
        <div class="card-header">
          <strong>最近事件</strong>
          <el-button link type="primary" @click="router.push('/events')">查看全部</el-button>
        </div>
      </template>
      <div v-if="state.events.length === 0" class="empty-hint">
        暂无事件，扫描或连接设备后将在此显示。
      </div>
      <div v-else class="event-list">
        <div v-for="event in state.events.slice(0, 8)" :key="event.id" class="event-row">
          <el-tag size="small" effect="plain">{{ event.eventType }}</el-tag>
          <span class="event-message">{{ event.message }}</span>
          <time>{{ formatTime(event.timestamp) }}</time>
        </div>
      </div>
    </el-card>
  </section>
</template>

<style scoped>
.heading-actions,
.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.card-header {
  justify-content: space-between;
}
.stat-value.version {
  font-size: 20px;
  overflow-wrap: anywhere;
}
.stat-foot {
  margin-top: 6px;
  color: var(--color-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.empty-hint {
  padding: 24px 0;
  color: var(--color-muted);
  text-align: center;
}
.event-list {
  display: grid;
  gap: 10px;
}
.event-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.event-message {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.event-row time {
  color: var(--color-muted);
  font-size: 12px;
}
@media (max-width: 1023px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 767px) {
  .heading-actions {
    flex-direction: column;
    align-items: stretch;
  }
  .event-row {
    align-items: flex-start;
    flex-wrap: wrap;
  }
}
</style>
