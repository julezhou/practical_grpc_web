<template>
  <div>
    <PageHeader
      title="蓝牙扫描"
      description="扫描并展示 Python Agent 发现的所有周边蓝牙设备，按信号强度（RSSI）从强到弱排列。"
    >
      <template #actions>
        <el-button :loading="agentState.loading" @click="refresh">刷新设备</el-button>
      </template>
    </PageHeader>

    <el-alert
      v-if="agentState.error"
      :title="agentState.error"
      type="error"
      show-icon
      class="mt-md"
      @close="agentState.error = ''"
    />

    <!-- 扫描控制工具条 -->
    <section class="panel">
      <h2 class="panel-title">扫描控制</h2>
      <div class="toolbar">
        <el-input-number
          v-model="scanDuration"
          :min="0"
          :max="120"
          :step="5"
          style="width: 160px"
        />
        <span class="page-desc">扫描时长（秒，0 为默认）</span>
        <el-button type="primary" :loading="scanning" @click="handleStartScan">
          开始扫描
        </el-button>
        <el-button :loading="scanning" :disabled="!scanId" @click="handleStopScan">
          停止扫描
        </el-button>
        <el-tag v-if="scanId" size="small" type="info" effect="plain">
          扫描 ID：{{ scanId }}
        </el-tag>
      </div>
      <p class="page-desc mt-sm">
        每次「开始扫描」都会重置上次扫描的结果，只展示本轮发现的设备；
        已连接的设备会保持连接并实时保留在列表中。设备按信号强度降序排列，
        信号值越接近 0 表示越强。MAC 为蓝牙设备物理地址，设备 ID 为 Agent 内部定位标识，二者严格区分。
      </p>
    </section>

    <!-- 重复告警：同一 mac + service UUID 对应多台设备时提示，默认连接第一台，支持手动切换 -->
    <el-alert
      v-for="group in duplicates"
      :key="group.key"
      type="warning"
      show-icon
      :closable="false"
      class="mb-md"
      :title="`发现重复设备：MAC ${group.address}${group.serviceUuid ? ' + 服务 ' + group.serviceUuid : ''} 对应 ${group.devices.length} 台设备，默认连接第一台`"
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
            :label="`${device.mac}${device.name ? '（' + device.name + '）' : ''}`"
            :value="device.deviceId"
          />
        </el-select>
      </div>
    </el-alert>

    <!-- 扫描设备表格：按 RSSI 降序 -->
    <section class="panel">
      <h2 class="panel-title">扫描到的设备</h2>
      <el-table
        v-loading="agentState.loading"
        :data="sortedPeripherals"
        size="small"
        empty-text="暂无扫描到的蓝牙设备，点击上方「开始扫描」发起扫描"
      >
        <el-table-column label="信号" width="90" sortable>
          <template #default="{ row }">
            <span v-if="row.rssi != null" class="mono">{{ row.rssi }} dBm</span>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="MAC（物理地址）" min-width="170">
          <template #default="{ row }">
            <span class="mono">{{ formatText(row.mac) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="设备 ID" min-width="150">
          <template #default="{ row }">
            <span class="mono">{{ formatText(row.deviceId) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="广播名" min-width="140">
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
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.connected ? 'success' : 'info'" size="small">
              {{ row.connected ? '已连接' : '未连接' }}
            </el-tag>
          </template>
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
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'
import { ApiError, agentApi } from '@/api'
import { useAgentStore } from '@/composables/useAgentStore'
import { formatDateTime, formatText } from '@/utils/format'

const router = useRouter()
const {
  state: agentState,
  duplicates,
  sortedPeripherals,
  loadAgents,
  ensureEventSubscription,
  resetScanPeripherals,
} = useAgentStore()

/** 重复分组中用户手动选择的设备（缺省默认第一台） */
const preferredByGroup = reactive<Record<string, string>>({})

/** 扫描相关状态 */
const scanDuration = ref(5)
const scanId = ref('')
const scanning = ref(false)

/** 手动刷新：重新拉取 Agent 会话与已连接设备快照 */
async function refresh(): Promise<void> {
  await loadAgents()
}

/** 开始扫描：使用全量扫描（不设服务过滤），时长来自页面输入 */
async function handleStartScan(): Promise<void> {
  scanning.value = true
  // 立即重置上次扫描的未连接设备，保留已连接设备；scan_started 到达时还会再同步一次
  ensureEventSubscription()
  resetScanPeripherals()
  try {
    const result = await agentApi.startScan({
      state: 'scanning',
      durationSeconds: scanDuration.value,
      serviceUuids: [],
    })
    scanId.value = result.scanId
    ElMessage.success(
      `扫描已下发 command_id=${result.commandId} scan_id=${result.scanId}`,
    )
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '扫描命令提交失败')
  } finally {
    scanning.value = false
  }
}

/** 停止扫描 */
async function handleStopScan(): Promise<void> {
  if (!scanId.value) return
  scanning.value = true
  try {
    await agentApi.stopScan(scanId.value)
    ElMessage.success('停止扫描命令已下发')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '停止扫描命令提交失败')
  } finally {
    scanning.value = false
  }
}

/**
 * 跳转到通信控制并预填蓝牙设备 ID。
 * 若该设备属于某个重复分组，优先使用用户手动选择的那台。
 */
function goConnect(deviceId: string): void {
  const target = preferredByGroup[deviceId] ?? deviceId
  void router.push({ path: '/communication', query: { deviceId: target } })
}

onMounted(() => {
  // 监听原生 WebSocket events 通道实时接收蓝牙设备事件（幂等）
  ensureEventSubscription()
  void loadAgents()
})
</script>
