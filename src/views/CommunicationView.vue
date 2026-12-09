<!-- 通信控制 -->
<template>
  <section class="page-heading">
    <div>
      <h1>通信控制</h1>
      <p>向已连接设备写入特征数据，并订阅通知实时查看上报内容。</p>
    </div>
    <el-tag :type="selectedDevice ? 'success' : 'info'" effect="plain">
      {{ selectedDevice ? selectedDevice.name || selectedDevice.address : '未选择设备' }}
    </el-tag>
  </section>

  <el-alert
    v-if="!selectedDevice"
    title="尚未选择设备"
    description="请先到设备中心扫描并连接设备，然后选择一台设备作为通信目标。"
    type="info"
    show-icon
    :closable="false"
  />

  <section class="communication-grid">
    <el-card>
      <template #header><strong>写入特征值</strong></template>
      <el-form label-position="top" :disabled="!selectedDevice">
        <el-form-item label="目标设备">
          <el-input :model-value="selectedDevice?.address ?? ''" readonly />
        </el-form-item>
        <el-form-item label="特征值标识">
          <el-input
            v-model="characteristicUuid"
            placeholder="例如 00002a19-0000-1000-8000-00805f9b34fb"
          />
        </el-form-item>
        <el-form-item label="数据（十六进制）">
          <el-input
            v-model="dataHex"
            type="textarea"
            :rows="4"
            spellcheck="false"
            placeholder="例如 AA 01 00 00"
          />
        </el-form-item>
        <div class="form-foot">
          <span>{{ byteLength }} 字节</span>
          <el-switch v-model="response" active-text="等待响应" />
        </div>
        <el-form-item>
          <el-button type="primary" :loading="state.busy" @click="handleWrite">发送数据</el-button>
          <el-button @click="dataHex = ''">清空</el-button>
        </el-form-item>
      </el-form>

      <div class="quick-commands">
        <strong>常用指令</strong>
        <div class="quick-buttons">
          <el-button size="small" @click="applyQuickCommand('AA 01 00 00')">读取版本</el-button>
          <el-button size="small" @click="applyQuickCommand('AA 02 01 00')">开启通知</el-button>
          <el-button size="small" @click="applyQuickCommand('AA 02 00 00')">关闭通知</el-button>
        </div>
      </div>
    </el-card>

    <el-card>
      <template #header>
        <div class="card-header">
          <strong>通知订阅</strong>
          <el-tag size="small" :type="state.streamMode === 'live' ? 'success' : 'warning'">
            事件通道：{{ streamModeLabel(state.streamMode) }}
          </el-tag>
        </div>
      </template>
      <el-alert
        title="通知通过事件通道上报"
        description="订阅后，设备通知会转换为通知事件推送到网页。"
        type="info"
        :closable="false"
      />
      <div class="subscribe-actions">
        <el-button type="primary" :loading="state.busy" @click="handleSubscribe">
          订阅特征
        </el-button>
        <el-button :loading="state.busy" @click="handleUnsubscribe">取消订阅</el-button>
      </div>
      <div class="monitor-head">
        <strong>数据监听</strong>
        <el-radio-group v-model="monitorMode" size="small">
          <el-radio-button value="HEX">十六进制</el-radio-button>
          <el-radio-button value="ASCII">文本字符</el-radio-button>
        </el-radio-group>
      </div>
      <div v-if="monitorRows.length === 0" class="empty-hint">
        暂无数据，发送指令或订阅通知后显示。
      </div>
      <div v-else class="monitor-list">
        <div v-for="event in monitorRows.slice(0, 20)" :key="event.id" class="monitor-row">
          <el-tag size="small" effect="plain">{{ eventTypeLabel(event.eventType) }}</el-tag>
          <code>{{ displayData(event.dataHex) }}</code>
          <time>{{ formatTime(event.timestamp) }}</time>
        </div>
      </div>
    </el-card>
  </section>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useAgentStore } from '@/composables/useAgentStore'
import { hexByteLength, hexToAscii, normalizeHex } from '@/utils/hex'
import { eventTypeLabel, streamModeLabel } from '@/utils/labels'

const { state, selectedDevice, write, subscribe, unsubscribe } = useAgentStore()

const characteristicUuid = ref('00002a19-0000-1000-8000-00805f9b34fb')
const dataHex = ref('AA 01 00 00')
const response = ref(true)
const monitorMode = ref<'HEX' | 'ASCII'>('HEX')

const byteLength = computed(() => hexByteLength(dataHex.value))

const monitorRows = computed(() =>
  state.events.filter(
    (event) =>
      event.eventType === 'NOTIFICATION' ||
      event.eventType === 'DATA_WRITTEN' ||
      event.source === 'local',
  ),
)

function displayData(value: string): string {
  return monitorMode.value === 'ASCII' ? hexToAscii(value) : normalizeHex(value)
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', { hour12: false })
}

async function handleWrite() {
  if (!selectedDevice.value) {
    ElMessage.warning('请先在设备中心选择一个设备')
    return
  }
  const payload = {
    address: selectedDevice.value.address,
    characteristicUuid: characteristicUuid.value,
    dataHex: normalizeHex(dataHex.value),
    response: response.value,
  }
  if (!payload.dataHex) {
    ElMessage.warning('请输入有效的十六进制数据')
    return
  }
  const ok = await write(payload)
  if (ok) ElMessage.success('写入请求已发送')
  else ElMessage.error('写入失败，请查看事件日志')
}

async function handleSubscribe() {
  if (!selectedDevice.value) {
    ElMessage.warning('请先在设备中心选择一个设备')
    return
  }
  const ok = await subscribe(selectedDevice.value.address, characteristicUuid.value)
  if (ok) ElMessage.success('订阅成功，通知将出现在下方监听区')
  else ElMessage.error('订阅失败')
}

async function handleUnsubscribe() {
  if (!selectedDevice.value) {
    ElMessage.warning('请先在设备中心选择一个设备')
    return
  }
  const ok = await unsubscribe(selectedDevice.value.address, characteristicUuid.value)
  if (ok) ElMessage.success('已取消订阅')
  else ElMessage.error('取消订阅失败')
}

function applyQuickCommand(value: string) {
  dataHex.value = value
}
</script>
<style scoped>
.communication-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.form-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 4px 0 16px;
  color: var(--color-muted);
  font-size: 13px;
}
.quick-commands {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.quick-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.subscribe-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 16px 0;
}
.monitor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.monitor-list {
  display: grid;
  gap: 8px;
}
.monitor-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
}
.monitor-row code {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.monitor-row time {
  color: var(--color-muted);
  font-size: 12px;
}
.empty-hint {
  padding: 24px 0;
  color: var(--color-muted);
  text-align: center;
}
@media (max-width: 1023px) {
  .communication-grid {
    grid-template-columns: 1fr;
  }
}
</style>
