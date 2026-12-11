<template>
  <div>
    <PageHeader
      title="蓝牙设备"
      description="浏览 Python Agent 扫描发现的真实蓝牙设备，以及 Agent 会话与实时事件。"
    >
      <template #actions>
        <el-button :loading="agentState.loading" @click="refresh">刷新</el-button>
      </template>
    </PageHeader>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="本页展示扫描发现的「蓝牙设备」；台账中的「预设设备」请在「设备管理」维护。"
      class="mt-md"
    />

    <el-alert
      v-if="agentState.error"
      :title="agentState.error"
      type="error"
      show-icon
      class="mt-md"
      @close="agentState.error = ''"
    />

    <!-- 统计卡片：Agent 会话与蓝牙设备概览 -->
    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-label">在线 Agent</div>
        <div class="stat-value">{{ onlineCount }}</div>
        <div class="stat-hint">共 {{ agentState.agents.length }} 个会话</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">已发现蓝牙设备</div>
        <div class="stat-value">{{ agentState.peripherals.length }}</div>
        <div class="stat-hint">来自 device_discovered 事件</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">已连接设备</div>
        <div class="stat-value">{{ connectedCount }}</div>
        <div class="stat-hint">来自 device_connected 事件</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">实时事件</div>
        <div class="stat-value">{{ agentState.events.length }}</div>
        <div class="stat-hint">最近 /receive/events 推送</div>
      </div>
    </div>

    <!-- Agent 会话列表 -->
    <section class="panel">
      <h2 class="panel-title">Agent 会话</h2>
      <el-table
        v-loading="agentState.loading"
        :data="agentState.agents"
        size="small"
        empty-text="暂无 Agent 会话，请确认 Python Agent 已连接 MQTT"
      >
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.online ? 'success' : 'info'" size="small">
              {{ row.online ? '在线' : '离线' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="agentId" label="Agent ID" min-width="140">
          <template #default="{ row }">
            <span class="mono">{{ row.agentId || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="hostname" label="主机" min-width="130">
          <template #default="{ row }">{{ row.hostname || '—' }}</template>
        </el-table-column>
        <el-table-column prop="platform" label="平台" min-width="110">
          <template #default="{ row }">{{ row.platform || '—' }}</template>
        </el-table-column>
        <el-table-column label="连接设备" width="110">
          <template #default="{ row }">{{ row.connectedDeviceCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="扫描任务" width="100">
          <template #default="{ row }">{{ row.activeScanCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="最近活跃" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.lastSeenAt) }}</template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 蓝牙设备视图：扫描发现的真实周边设备 -->
    <section class="panel">
      <h2 class="panel-title">蓝牙设备</h2>

      <!-- 重复告警：同一 mac + service UUID 对应多台设备时提示，默认连接第一台，支持手动切换 -->
      <el-alert
        v-for="group in duplicates"
        :key="group.key"
        type="warning"
        show-icon
        :closable="false"
        class="mb-md"
        :title="`发现重复设备：地址 ${group.address}${group.serviceUuid ? ' + 服务 ' + group.serviceUuid : ''} 对应 ${group.devices.length} 台设备，默认连接第一台`"
      >
        <div class="toolbar" style="margin-top: 8px">
          <span class="page-desc">候选设备（可切换）：</span>
          <el-select
            :model-value="preferredByGroup[group.key] ?? group.devices[0]?.deviceId"
            placeholder="选择要连接的设备"
            style="width: 260px"
            @update:model-value="(val: string) => (preferredByGroup[group.key] = val)"
          >
            <el-option
              v-for="device in group.devices"
              :key="device.deviceId"
              :label="`${device.deviceId}${device.name ? '（' + device.name + '）' : ''}`"
              :value="device.deviceId"
            />
          </el-select>
        </div>
      </el-alert>

      <el-table
        :data="agentState.peripherals"
        size="small"
        empty-text="暂无扫描到的蓝牙设备，请前往「通信控制」开始扫描"
      >
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.connected ? 'success' : 'info'" size="small">
              {{ row.connected ? '已连接' : '未连接' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="MAC / 地址" min-width="170">
          <template #default="{ row }">
            <span class="mono">{{ formatText(row.address) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="广播名" min-width="140">
          <template #default="{ row }">{{ formatText(row.name) }}</template>
        </el-table-column>
        <el-table-column label="服务 UUID" min-width="180">
          <template #default="{ row }">
            <span v-if="row.serviceUuids.length > 0" class="mono">
              {{ row.serviceUuids.join(', ') }}
            </span>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="RSSI" width="90">
          <template #default="{ row }">{{ row.rssi != null ? `${row.rssi} dBm` : '—' }}</template>
        </el-table-column>
        <el-table-column label="最近发现" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.lastSeenAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="goConnect(row.deviceId)">去连接</el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 实时事件流 -->
    <section class="panel">
      <h2 class="panel-title">实时事件</h2>
      <div class="log-console">
        <div v-for="event in agentState.events" :key="event.id" class="log-line is-in">
          [{{ formatEventTime(event.sentAt) }}] {{ event.summary }}
        </div>
        <div v-if="agentState.events.length === 0" class="empty-hint">
          暂无事件，开始扫描或连接设备后此处会实时刷新
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { useAgentStore } from '@/composables/useAgentStore'
import { formatDateTime, formatText } from '@/utils/format'

const router = useRouter()
const {
  state: agentState,
  onlineCount,
  connectedCount,
  duplicates,
  loadAgents,
  ensureEventSubscription,
} = useAgentStore()

/** 重复分组中用户手动选择的设备（缺省默认第一台） */
const preferredByGroup = reactive<Record<string, string>>({})

/** 手动刷新：重新拉取会话并确保事件订阅 */
async function refresh(): Promise<void> {
  await loadAgents()
}

/**
 * 跳转到通信控制并预填蓝牙设备 ID。
 * 若该设备属于某个重复分组，优先使用用户手动选择的那台。
 */
function goConnect(deviceId: string): void {
  const target = preferredByGroup[deviceId] ?? deviceId
  void router.push({ path: '/communication', query: { deviceId: target } })
}

/** 事件时间格式化（ISO-8601 → 本地可读） */
function formatEventTime(iso: string): string {
  if (!iso) return '—'
  return formatDateTime(iso)
}

onMounted(() => {
  // 订阅 /receive/events 实时接收蓝牙设备事件（幂等）
  ensureEventSubscription()
  void loadAgents()
})
</script>
