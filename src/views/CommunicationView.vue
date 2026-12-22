<template>
  <div>
    <PageHeader
      title="通信控制"
      description="向 Java 网关提交蓝牙命令（经 MQTT 下发 Python Agent），支持多设备同时连接，并实时查看执行事件。"
    >
      <template #actions>
        <el-tag type="success" effect="plain" size="small">连接状态由 Agent 实时事件驱动</el-tag>
      </template>
    </PageHeader>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="命令经 AgentCommandService 转换为 protobuf 下发 MQTT，返回 commandId（扫描另含 scanId）；执行进度与结果经原生 WebSocket events 通道实时回推。"
      class="mt-md"
    />

    <section class="panel">
      <el-tabs>
        <!-- 连接管理：支持多设备同时连接 -->
        <el-tab-pane label="连接管理">
          <!--
            连接目标列表：指 Agent 扫描发现的真实周边设备，deviceId 为它的 MAC/标识。
            预设设备台账仅作“地址簿”，用于快速添加目标；可添加多台并批量连接，满足多设备并发。
          -->
          <div class="toolbar">
            <el-select
              v-model="pendingDeviceId"
              filterable
              clearable
              placeholder="选择预设设备加入连接目标（地址簿）"
              style="width: 320px"
              @change="handleAddFromPreset"
            >
              <el-option
                v-for="device in deviceState.allItems"
                :key="device.id"
                :label="`${device.deviceName}（${device.deviceMac || '无 MAC'}）`"
                :value="device.id"
              />
            </el-select>
            <el-input
              v-model="manualDeviceId"
              placeholder="手动输入蓝牙设备 MAC"
              style="width: 240px"
              @keyup.enter="handleAddManual"
            />
            <el-button @click="handleAddManual">添加目标</el-button>
            <el-button
              type="primary"
              :loading="submitting"
              :disabled="connectionTargets.length === 0"
              @click="handleConnectAll"
            >
              连接全部
            </el-button>
            <el-button
              :loading="submitting"
              :disabled="connectionTargets.length === 0"
              @click="handleDisconnectAll"
            >
              断开全部
            </el-button>
            <el-button :loading="agentState.loading" @click="handleSyncStatus">同步快照</el-button>
          </div>

          <el-alert
            type="info"
            show-icon
            :closable="false"
            title="连接状态不是本地推测：下发命令后仅显示「连接中 / 断开中」，直到收到 Agent 的 device_connected / device_disconnected 事件或 command_result 回执才更新，并用 Agent 已连接设备快照对账。支持多设备同时连接；GATT 读写请切换到「特征值」页签。"
            class="mt-md"
          />

          <el-table :data="connectionRows" size="small" empty-text="尚未添加连接目标" class="mt-md">
            <el-table-column label="选中" width="60">
              <template #default="{ row }">
                <el-radio v-model="activeDeviceId" :value="row.deviceId">
                  <span />
                </el-radio>
              </template>
            </el-table-column>
            <el-table-column label="蓝牙设备（MAC）" min-width="180">
              <template #default="{ row }">
                <span class="mono">{{ row.deviceId }}</span>
              </template>
            </el-table-column>
            <el-table-column label="连接状态" width="120">
              <template #default="{ row }">
                <el-tag :type="statusTagType(row.status)" size="small">
                  {{ statusLabel(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态来源" min-width="190">
              <template #default="{ row }">
                <span class="page-desc">{{ row.source || '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="备注" min-width="180">
              <template #default="{ row }">{{ row.error || '—' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button
                  link
                  type="primary"
                  :disabled="row.status === 'connected' || row.status === 'connecting'"
                  @click="handleConnectOne(row.deviceId)"
                >
                  连接
                </el-button>
                <el-button
                  link
                  type="warning"
                  :disabled="
                    row.status === 'idle' ||
                    row.status === 'failed' ||
                    row.status === 'disconnecting'
                  "
                  @click="handleDisconnectOne(row.deviceId)"
                >
                  断开
                </el-button>
                <el-button link type="danger" @click="removeTarget(row.deviceId)">移除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- 扫描控制 -->
        <el-tab-pane label="扫描控制">
          <!-- 扫描方式说明：由 MAC / 服务 UUID / 自动连接 三要素组合出四种扫描方式 -->
          <el-alert
            type="info"
            show-icon
            :closable="false"
            title="扫描方式：无 MAC 且无服务 UUID = 扫描全部；有服务 UUID 无 MAC = 扫描含该服务的设备；有服务 UUID 且有 MAC = 精准定位扫描；开启「自动连接」则扫描结束后自动连接信号最强的设备。"
            class="mb-md"
          />
          <div class="form-grid">
            <el-form-item label="扫描时长（秒，0 为默认）">
              <el-input-number v-model="scanForm.durationSeconds" :min="0" style="width: 100%" />
            </el-form-item>
            <el-form-item label="使用台账服务 UUID 过滤扫描">
              <el-switch v-model="scanForm.usePresetServices" />
            </el-form-item>
            <el-form-item label="服务 UUID（多个用逗号分隔，可留空）">
              <el-input
                v-model="scanForm.serviceText"
                placeholder="例如 180F,180A；勾选上方开关可自动带入台账服务 UUID"
                :disabled="scanForm.usePresetServices"
              />
            </el-form-item>
            <el-form-item label="目标设备 MAC（精准定位，可留空）">
              <el-input
                v-model="scanForm.targetMac"
                placeholder="例如 AA:BB:CC:DD:EE:FF；留空则扫描所有匹配服务 UUID 的设备"
              />
            </el-form-item>
            <el-form-item label="扫描后自动连接信号最强设备">
              <el-switch v-model="scanForm.autoConnect" />
            </el-form-item>
            <el-form-item label="名称前缀过滤">
              <el-input v-model="scanForm.namePrefix" placeholder="可选" />
            </el-form-item>
            <el-form-item label="蓝牙适配器">
              <el-input v-model="scanForm.adapterId" placeholder="可选" />
            </el-form-item>
            <el-form-item label="允许重复发现事件">
              <el-switch v-model="scanForm.allowDuplicates" />
            </el-form-item>
            <el-form-item label="当前扫描 ID">
              <el-input v-model="scanForm.scanId" readonly placeholder="开始扫描后由后端返回" />
            </el-form-item>
          </div>
          <div class="toolbar" style="justify-content: flex-end; margin-bottom: 0">
            <el-button :loading="submitting" @click="handleStopScan">停止扫描</el-button>
            <el-button type="primary" :loading="submitting" @click="handleStartScan">
              开始扫描
            </el-button>
          </div>
        </el-tab-pane>

        <!-- GATT 特征值操作 -->
        <el-tab-pane label="特征值">
          <el-alert
            v-if="!activeDeviceId"
            type="warning"
            show-icon
            :closable="false"
            title="请先在「连接管理」页签添加并选中一台蓝牙设备，再执行 GATT 读写。"
            class="mb-md"
          />

          <div class="form-grid">
            <el-form-item label="目标设备（MAC/标识）">
              <el-input v-model="activeDeviceId" placeholder="在连接管理中选择" readonly />
            </el-form-item>
            <el-form-item label="服务 UUID">
              <el-input v-model="gattForm.serviceId" placeholder="Service UUID" />
            </el-form-item>
            <el-form-item label="读取 UUID（接收数据）">
              <el-input v-model="gattForm.readUuid" placeholder="Read/Notify Characteristic UUID" />
            </el-form-item>
            <el-form-item label="写入 UUID（发送数据）">
              <el-input v-model="gattForm.writeUuid" placeholder="Write Characteristic UUID" />
            </el-form-item>
            <el-form-item label="操作超时（毫秒）">
              <el-input-number
                v-model="gattForm.timeoutMs"
                :min="1000"
                :step="1000"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="Write With Response">
              <el-switch v-model="gattForm.withResponse" />
            </el-form-item>
            <el-form-item label="写入数据（HEX）" style="grid-column: 1 / -1">
              <el-input v-model="gattForm.writeHex" placeholder="例如 01 A3 FF" />
            </el-form-item>
          </div>
          <div class="toolbar" style="justify-content: flex-end; margin-bottom: 0">
            <el-button :loading="submitting" @click="handleNotify(false)">关闭通知</el-button>
            <el-button :loading="submitting" @click="handleNotify(true)">开启通知</el-button>
            <el-button :loading="submitting" @click="handleRead">读取</el-button>
            <el-button type="primary" :loading="submitting" @click="handleWrite">写入</el-button>
          </div>
        </el-tab-pane>

        <!-- 原生 WebSocket 消息通道 -->
        <el-tab-pane label="消息通道">
          <p class="page-desc">
            后端端点 /ws（原生 WebSocket JSON 帧，不使用 STOMP）：发送 type=message 的 JSON
            帧可测试回声， 蓝牙实时事件通过 channel=events 自动分发到各页面。
          </p>
          <div class="toolbar mt-md">
            <span class="status-dot" :class="statusClass" />
            <span class="page-desc">{{ statusText }}</span>
            <el-button v-if="wsState.status !== 'connected'" @click="handleConnectWs">
              连接
            </el-button>
            <el-button v-else @click="disconnect">断开</el-button>
          </div>
          <div class="toolbar">
            <el-input v-model="messageText" placeholder="输入要发送的文本" style="width: 320px" />
            <el-button type="primary" @click="handleSendWs">发送</el-button>
          </div>
          <div class="log-console">
            <div
              v-for="message in recentMessages"
              :key="message.id"
              class="log-line"
              :class="`is-${message.direction}`"
            >
              [{{ message.time }}] {{ message.direction.toUpperCase() }} {{ message.channel }}/{{
                message.type
              }}
              {{ message.body }}
            </div>
            <div v-if="recentMessages.length === 0" class="empty-hint">暂无消息</div>
          </div>
          <p class="page-desc mt-md">完整日志请前往“拓展功能 / 事件日志”。</p>
        </el-tab-pane>
      </el-tabs>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'
import { ApiError, agentApi } from '@/api'
import { extractUuidByType } from '@/constants/dictionaries'
import { useAgentStore } from '@/composables/useAgentStore'
import type { ConnectionStatus } from '@/composables/useAgentStore'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { useWebSocket } from '@/composables/useWebSocket'
import { hexToBytes } from '@/utils/hex'
import { normalizeDeviceKey, normalizeMac } from '@/utils/mac'

const route = useRoute()
const { state: deviceState, loadAll, loadDetail } = useDeviceStore()
const { state: wsState, connect, disconnect, send } = useWebSocket()
const {
  state: agentState,
  loadAgents,
  ensureEventSubscription,
  getConnection,
  markConnectionCommandSent,
  markConnectionCommandRejected,
} = useAgentStore()

const submitting = ref(false)
const messageText = ref('')

/**
 * 连接目标列表（归一化 MAC 字符串数组）：只表示用户关注哪些设备，
 * 不保存任何连接状态；状态一律从全局 useAgentStore 实时读取。
 */
const connectionTargets = ref<string[]>([])
const pendingDeviceId = ref<string | null>(null)
const manualDeviceId = ref('')
/** 当前选中（用于 GATT 操作）的目标 deviceId */
const activeDeviceId = ref('')

/** 连接管理表格行：把本地目标与 Agent 实时连接状态表合并 */
interface ConnectionRow {
  deviceId: string
  status: ConnectionStatus
  error: string
  source: string
}
const connectionRows = computed<ConnectionRow[]>(() =>
  connectionTargets.value.map((deviceId) => {
    const conn = getConnection(deviceId)
    return {
      deviceId,
      status: conn.status,
      error: conn.error,
      source: conn.source,
    }
  }),
)

const scanForm = reactive({
  durationSeconds: 5,
  serviceText: '',
  usePresetServices: true,
  targetMac: '',
  autoConnect: false,
  namePrefix: '',
  adapterId: '',
  allowDuplicates: false,
  scanId: '',
})

const gattForm = reactive({
  serviceId: '',
  readUuid: '',
  writeUuid: '',
  timeoutMs: 5000,
  withResponse: false,
  writeHex: '',
})

const recentMessages = computed(() => wsState.messages.slice(0, 6))
const statusText = computed(() => {
  const map = {
    idle: '未连接',
    connecting: '连接中',
    connected: '已连接',
    error: wsState.error || '连接异常',
  } as const
  return map[wsState.status]
})
const statusClass = computed(() => ({
  'is-connected': wsState.status === 'connected',
  'is-error': wsState.status === 'error',
}))

// ==================================================================
// 连接目标管理（多设备）
// ==================================================================

function statusLabel(status: ConnectionStatus): string {
  const labels: Record<ConnectionStatus, string> = {
    idle: '未连接',
    connecting: '连接中',
    connected: '已连接',
    disconnecting: '断开中',
    failed: '失败',
  }
  return labels[status]
}
function statusTagType(status: ConnectionStatus): 'info' | 'primary' | 'success' | 'danger' {
  const types: Record<ConnectionStatus, 'info' | 'primary' | 'success' | 'danger'> = {
    idle: 'info',
    connecting: 'primary',
    connected: 'success',
    disconnecting: 'primary',
    failed: 'danger',
  }
  return types[status]
}

/** 添加连接目标；只接受标准 BLE MAC，保证能与 Agent 事件精确匹配 */
function addTarget(deviceId: string, silent = false): void {
  const mac = normalizeMac(deviceId)
  if (!mac) {
    if (!silent) ElMessage.warning('请输入合法的 BLE MAC 地址（如 AA:BB:CC:DD:EE:FF）')
    return
  }
  if (connectionTargets.value.includes(mac)) {
    if (!silent) ElMessage.info('该目标已在列表中')
    return
  }
  connectionTargets.value.push(mac)
  if (!activeDeviceId.value) activeDeviceId.value = mac
}

/** 从预设设备地址簿添加：用其 MAC 作为目标标识，并带入 service/read/write UUID */
async function handleAddFromPreset(id: string | null): Promise<void> {
  pendingDeviceId.value = null
  if (!id) return

  const device = deviceState.allItems.find((item) => item.id === id)
  if (!device) return

  // 预设设备的主键是数据库雪花 ID，不能当作 BLE MAC 下发给 Agent；
  // 只有已回填 MAC 的预设设备才能加入连接目标列表
  if (!normalizeMac(device.deviceMac)) {
    ElMessage.warning('该预设设备尚未绑定有效 MAC 地址，请先在设备管理中连接蓝牙设备回填 MAC')
    return
  }
  addTarget(device.deviceMac!)

  // 拉取详情，带入 service / read / write UUID 到 GATT 表单
  const detail = await loadDetail(id)
  if (!detail) return
  const services = extractUuidByType(detail.bleDeviceUuidList, 'service')
  const reads = extractUuidByType(detail.bleDeviceUuidList, 'read')
  const writes = extractUuidByType(detail.bleDeviceUuidList, 'write')
  if (services[0]) gattForm.serviceId = services[0]
  if (reads[0]) gattForm.readUuid = reads[0]
  if (writes[0]) gattForm.writeUuid = writes[0]
}

function handleAddManual(): void {
  addTarget(manualDeviceId.value)
  manualDeviceId.value = ''
}

function removeTarget(deviceId: string): void {
  connectionTargets.value = connectionTargets.value.filter((item) => item !== deviceId)
  if (activeDeviceId.value === deviceId) {
    activeDeviceId.value = connectionTargets.value[0] ?? ''
  }
}

/** 手动重新拉取 Agent 已连接设备快照，对账连接状态 */
async function handleSyncStatus(): Promise<void> {
  await loadAgents()
  ElMessage.success('已按 Agent 实时快照同步连接状态')
}

// ==================================================================
// 命令执行（多设备 / 单设备）
// ==================================================================

/** 统一命令执行包装：成功提示携带 commandId（用于扫描与 GATT 命令） */
async function execute(action: () => Promise<{ commandId: string }>): Promise<boolean> {
  submitting.value = true
  try {
    const { commandId } = await action()
    ElMessage.success(`命令已下发，command_id=${commandId}`)
    return true
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '命令提交失败')
    return false
  } finally {
    submitting.value = false
  }
}

/**
 * 下发连接 / 断开命令，并登记到全局连接状态机。
 *
 * 关键点：HTTP 返回 commandId 只代表命令已提交，绝不代表蓝牙连接成功；
 * 这里仅把状态置为「连接中 / 断开中」，后续由 Agent 实时事件驱动更新。
 */
async function submitConnectionCommand(
  deviceId: string,
  action: 'connect_device' | 'disconnect_device',
): Promise<boolean> {
  const startedAt = Date.now()
  const key = normalizeDeviceKey(deviceId)
  try {
    const { commandId } =
      action === 'connect_device'
        ? await agentApi.connectDevice({ deviceId: key })
        : await agentApi.disconnectDevice(key)
    markConnectionCommandSent(commandId, key, action, startedAt)
    ElMessage.info(`命令已下发，等待 Agent 实时回执（command_id=${commandId}）`)
    return true
  } catch (error) {
    const message = error instanceof ApiError ? error.message : '命令提交失败'
    markConnectionCommandRejected(key, message)
    ElMessage.error(message)
    return false
  }
}

async function handleConnectOne(deviceId: string): Promise<void> {
  submitting.value = true
  try {
    await submitConnectionCommand(deviceId, 'connect_device')
  } finally {
    submitting.value = false
  }
}

async function handleDisconnectOne(deviceId: string): Promise<void> {
  submitting.value = true
  try {
    await submitConnectionCommand(deviceId, 'disconnect_device')
  } finally {
    submitting.value = false
  }
}

/** 批量连接全部目标（多设备并发，状态各自按 Agent 回执独立更新） */
async function handleConnectAll(): Promise<void> {
  const targets = connectionTargets.value.slice()
  if (targets.length === 0) return
  submitting.value = true
  try {
    await Promise.all(
      targets.map((deviceId) => submitConnectionCommand(deviceId, 'connect_device')),
    )
  } finally {
    submitting.value = false
  }
}

/** 批量断开全部目标 */
async function handleDisconnectAll(): Promise<void> {
  const targets = connectionTargets.value.slice()
  if (targets.length === 0) return
  submitting.value = true
  try {
    await Promise.all(
      targets.map((deviceId) => submitConnectionCommand(deviceId, 'disconnect_device')),
    )
  } finally {
    submitting.value = false
  }
}

// ==================================================================
// 扫描（支持台账 service UUID 过滤）
// ==================================================================

async function handleStartScan(): Promise<void> {
  // 勾选“使用台账服务 UUID”时，自动汇总所有预设设备的 service 类型 UUID 作为过滤条件
  let serviceUuids: string[] = []
  if (scanForm.usePresetServices) {
    const allServices = new Set<string>()
    for (const device of deviceState.allItems) {
      const detail = await loadDetail(device.id)
      if (!detail) continue
      extractUuidByType(detail.bleDeviceUuidList, 'service').forEach((u) => allServices.add(u))
    }
    serviceUuids = Array.from(allServices)
  } else {
    serviceUuids = scanForm.serviceText
      .split(/[,，\s]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  }

  submitting.value = true
  try {
    const result = await agentApi.startScan({
      state: 'scanning',
      durationSeconds: scanForm.durationSeconds,
      serviceUuids,
      namePrefix: scanForm.namePrefix,
      allowDuplicates: scanForm.allowDuplicates,
      adapterId: scanForm.adapterId,
      targetMac: scanForm.targetMac.trim(),
      autoConnect: scanForm.autoConnect,
    })
    scanForm.scanId = result.scanId
    ElMessage.success(
      `扫描已下发 command_id=${result.commandId} scan_id=${result.scanId}，服务过滤 ${serviceUuids.length} 个`,
    )
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '扫描命令提交失败')
  } finally {
    submitting.value = false
  }
}

async function handleStopScan(): Promise<void> {
  if (!scanForm.scanId) {
    ElMessage.warning('请先开始扫描以获取扫描 ID')
    return
  }
  await execute(() => agentApi.stopScan(scanForm.scanId))
}

// ==================================================================
// GATT 操作（针对选中设备）
// ==================================================================

function requireActiveDevice(): boolean {
  if (!activeDeviceId.value.trim()) {
    ElMessage.warning('请先在「连接管理」添加并选中一台蓝牙设备')
    return false
  }
  return true
}

function validateGatt(): boolean {
  if (!requireActiveDevice()) return false
  if (!gattForm.serviceId.trim()) {
    ElMessage.warning('请填写服务 UUID')
    return false
  }
  return true
}

function handleRead(): void {
  if (!validateGatt() || !gattForm.readUuid.trim()) {
    if (!gattForm.readUuid.trim()) ElMessage.warning('请填写读取 UUID（接收数据）')
    return
  }
  void execute(() =>
    agentApi.readCharacteristic({
      deviceId: activeDeviceId.value,
      serviceId: gattForm.serviceId,
      characteristicUuid: gattForm.readUuid,
      timeoutMs: gattForm.timeoutMs,
    }),
  )
}

function handleWrite(): void {
  if (!validateGatt() || !gattForm.writeUuid.trim()) {
    if (!gattForm.writeUuid.trim()) ElMessage.warning('请填写写入 UUID（发送数据）')
    return
  }
  const data = hexToBytes(gattForm.writeHex)
  if (data.length === 0) {
    ElMessage.warning('请输入合法且非空的 HEX 数据')
    return
  }
  void execute(() =>
    agentApi.writeCharacteristic({
      deviceId: activeDeviceId.value,
      serviceId: gattForm.serviceId,
      characteristicId: gattForm.writeUuid,
      data,
      withResponse: gattForm.withResponse,
      timeoutMs: gattForm.timeoutMs,
    }),
  )
}

function handleNotify(enable: boolean): void {
  if (!validateGatt() || !gattForm.readUuid.trim()) {
    if (!gattForm.readUuid.trim()) ElMessage.warning('请填写读取 UUID（用于订阅通知）')
    return
  }
  const payload = {
    deviceId: activeDeviceId.value,
    serviceUuid: gattForm.serviceId,
    characteristicUuid: gattForm.readUuid,
  }
  void execute(() =>
    enable ? agentApi.enableNotification(payload) : agentApi.disableNotification(payload),
  )
}

// ==================================================================
// WebSocket 消息通道
// ==================================================================

function handleConnectWs(): void {
  connect()
}

function handleSendWs(): void {
  if (!send('message', messageText.value)) {
    ElMessage.warning('WebSocket 尚未连接')
  }
}

onMounted(async () => {
  // 先建立实时事件监听，避免加载快照期间漏掉 device_connected / device_disconnected
  ensureEventSubscription()
  await Promise.all([loadAll(), loadAgents()])

  // 把 Agent 当前真实已连接的设备自动加入连接管理列表（如 Agent 上线自动连接的设备）
  for (const agent of agentState.agents) {
    if (!agent.online) continue
    for (const device of agent.connectedDevices ?? []) {
      addTarget(String(device.deviceId ?? device.address ?? ''), true)
    }
  }

  // 从“蓝牙设备”页跳转过来时带 deviceId，自动加入连接目标
  const rawId = route.query.deviceId
  const routeDeviceId = Array.isArray(rawId) ? rawId[0] : rawId
  if (routeDeviceId) {
    addTarget(String(routeDeviceId))
  }
})
</script>
