<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useAgentStore } from '@/composables/useAgentStore'
import type { BleDevice } from '@/types'

const { state, connectedAddresses, scan, connect, disconnect, selectDevice } = useAgentStore()
const timeout = ref(10)

function isConnected(address: string): boolean {
  return connectedAddresses.value.has(address)
}

async function handleScan() {
  const ok = await scan(timeout.value)
  if (ok) ElMessage.success('扫描完成')
  else ElMessage.error('扫描失败，请检查网关与蓝牙适配器')
}

async function handleConnect(device: BleDevice) {
  const ok = await connect(device.address)
  if (ok) {
    ElMessage.success(`已连接 ${device.name || device.address}`)
    selectDevice(device.address)
  } else {
    ElMessage.error(`连接 ${device.address} 失败`)
  }
}

async function handleDisconnect(device: BleDevice) {
  const ok = await disconnect(device.address)
  if (ok) ElMessage.success(`已断开 ${device.name || device.address}`)
  else ElMessage.error(`断开 ${device.address} 失败`)
}

function serviceLabel(device: BleDevice): string {
  return device.serviceUuids.length ? device.serviceUuids.join(' · ') : '未广播服务 UUID'
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>设备中心</h1>
      <p>扫描结果由 Python Agent 通过 BLE 获取，Java 网关负责转发请求。</p>
    </div>
    <div class="scan-controls">
      <el-input-number v-model="timeout" :min="1" :max="60" controls-position="right" />
      <span class="unit">秒</span>
      <el-button type="primary" :loading="state.scanning" @click="handleScan">
        {{ state.scanning ? '扫描中' : '扫描设备' }}
      </el-button>
    </div>
  </section>

  <el-alert
    v-if="state.dataSource === 'mock'"
    title="当前为演示数据"
    type="warning"
    show-icon
    :closable="false"
    class="mode-alert"
  />

  <div v-if="state.devices.length === 0" class="empty-card">
    <el-empty description="还没有发现设备，点击右上角“扫描设备”开始" />
  </div>

  <section v-else class="device-grid">
    <el-card
      v-for="device in state.devices"
      :key="device.address"
      class="device-card"
      :class="{ selected: state.selectedAddress === device.address }"
      @click="selectDevice(device.address)"
    >
      <div class="device-head">
        <div class="device-title">
          <strong>{{ device.name || '未命名设备' }}</strong>
          <small>{{ device.address }}</small>
        </div>
        <el-tag :type="isConnected(device.address) ? 'success' : 'info'" effect="dark">
          {{ isConnected(device.address) ? '已连接' : '未连接' }}
        </el-tag>
      </div>

      <div class="device-meta">
        <span>RSSI：{{ device.rssi }} dBm</span>
        <span>可连接：{{ device.connectable ? '是' : '否' }}</span>
      </div>

      <div class="service-line" :title="serviceLabel(device)">{{ serviceLabel(device) }}</div>

      <div class="device-actions">
        <el-button
          v-if="!isConnected(device.address)"
          type="primary"
          size="small"
          :loading="state.busy"
          @click.stop="handleConnect(device)"
        >
          连接
        </el-button>
        <el-button v-else size="small" :loading="state.busy" @click.stop="handleDisconnect(device)">
          断开
        </el-button>
        <el-button size="small" text type="primary" @click.stop="selectDevice(device.address)">
          {{ state.selectedAddress === device.address ? '已选中' : '选中' }}
        </el-button>
      </div>
    </el-card>
  </section>
</template>

<style scoped>
.scan-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
.unit {
  color: var(--color-muted);
}
.mode-alert {
  margin-bottom: 16px;
}
.device-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
.device-card {
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.device-card.selected {
  border-color: var(--el-color-primary);
  box-shadow: 0 2px 12px rgb(64 158 255 / 18%);
}
.device-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.device-title {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.device-title small,
.device-meta,
.service-line {
  color: var(--color-muted);
  font-size: 12px;
}
.device-meta {
  display: flex;
  gap: 16px;
  margin-top: 14px;
}
.service-line {
  margin-top: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.device-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}
.empty-card {
  padding: 40px 0;
}
@media (max-width: 767px) {
  .scan-controls {
    width: 100%;
  }
  .scan-controls .el-button {
    flex: 1;
  }
}
</style>
