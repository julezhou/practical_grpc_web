<!-- 事件日志 -->
<template>
  <section class="page-heading">
    <div>
      <h1>事件日志</h1>
      <p>查看来自 WebSocket 事件通道、操作反馈和演示数据源的实时记录。</p>
    </div>
    <el-button @click="clearAll">清空全部</el-button>
  </section>

  <el-card class="panel">
    <template #header>
      <div class="card-header">
        <strong>蓝牙事件流</strong>
        <div class="filters">
          <el-select v-model="eventTypeFilter" placeholder="事件类型" clearable size="small">
            <el-option
              v-for="item in eventTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-select v-model="sourceFilter" placeholder="来源" clearable size="small">
            <el-option
              v-for="item in eventSourceOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-button size="small" @click="clearEvents">清空事件</el-button>
        </div>
      </div>
    </template>

    <el-table :data="filteredEvents" border max-height="420" style="width: 100%">
      <el-table-column label="时间" width="170">
        <template #default="{ row }">{{ formatTime(row.timestamp) }}</template>
      </el-table-column>
      <el-table-column label="事件类型" width="190" show-overflow-tooltip>
        <template #default="{ row }">{{ eventTypeLabel(row.eventType) }}</template>
      </el-table-column>
      <el-table-column prop="address" label="设备地址" width="170" show-overflow-tooltip />
      <el-table-column prop="message" label="说明" min-width="200" show-overflow-tooltip />
      <el-table-column prop="dataHex" label="数据" min-width="180" show-overflow-tooltip />
      <el-table-column label="来源" width="110">
        <template #default="{ row }">{{ eventSourceLabel(row.source) }}</template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无事件" />
      </template>
    </el-table>
  </el-card>

  <el-card class="panel">
    <template #header>
      <div class="card-header">
        <strong>操作日志</strong>
        <el-button size="small" @click="clearLogs">清空日志</el-button>
      </div>
    </template>
    <div v-if="state.logs.length === 0" class="empty-hint">暂无操作日志</div>
    <div v-else class="log-list">
      <div v-for="log in state.logs.slice(0, 80)" :key="log.id" class="log-row">
        <time>{{ log.time }}</time>
        <el-tag size="small" :type="tagType(log.level)" effect="plain">
          {{ logLevelLabel(log.level) }}
        </el-tag>
        <span class="log-scope">{{ log.scope }}</span>
        <span class="log-message">{{ log.message }}</span>
      </div>
    </div>
  </el-card>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAgentStore } from '@/composables/useAgentStore'
import {
  eventSourceLabel,
  eventSourceOptions,
  eventTypeLabel,
  eventTypeOptions,
  logLevelLabel,
} from '@/utils/labels'

const { state, clearEvents, clearLogs } = useAgentStore()

const eventTypeFilter = ref('')
const sourceFilter = ref('')

const filteredEvents = computed(() =>
  state.events.filter(
    (event) =>
      (!eventTypeFilter.value || event.eventType === eventTypeFilter.value) &&
      (!sourceFilter.value || event.source === sourceFilter.value),
  ),
)

function clearAll() {
  clearEvents()
  clearLogs()
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

function tagType(level: string): 'success' | 'warning' | 'danger' | 'info' {
  if (level === 'SUCCESS') return 'success'
  if (level === 'WARN') return 'warning'
  if (level === 'ERROR') return 'danger'
  return 'info'
}
</script>
<style scoped>
.panel {
  margin-bottom: 16px;
}
.card-header,
.filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.card-header {
  justify-content: space-between;
}
.log-list {
  display: grid;
  gap: 6px;
}
.log-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--el-fill-color-light);
  font-size: 13px;
}
.log-row time {
  color: var(--color-muted);
  flex: 0 0 auto;
}
.log-scope {
  flex: 0 0 auto;
  font-weight: 600;
}
.log-message {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.empty-hint {
  padding: 24px 0;
  color: var(--color-muted);
  text-align: center;
}
@media (max-width: 767px) {
  .card-header {
    align-items: stretch;
    flex-direction: column;
  }
  .log-row {
    flex-wrap: wrap;
  }
}
</style>
