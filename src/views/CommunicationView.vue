<template>
  <div>
    <PageHeader
      title="通信控制"
      description="向 Java 网关提交蓝牙命令（经 MQTT 下发 Python Agent），并实时查看执行事件。"
    >
      <template #actions>
        <el-tag type="success" effect="plain" size="small">命令链路已打通</el-tag>
      </template>
    </PageHeader>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="命令经 AgentCommandService 转换为 protobuf 下发 MQTT，返回 commandId（扫描另含 scanId）；执行进度与结果经 /receive/events 实时回推。"
      class="mt-md"
    />

    <!--
      目标蓝牙设备：指 Agent 扫描发现的真实周边设备，deviceId 为它的 MAC/标识。
      下拉框仅把预设设备台账当作“地址簿”使用，用于快速填入 deviceId 与常用 UUID。
    -->
    <section class="panel">
      <h3 class="panel-title">目标蓝牙设备</h3>
      <div class="toolbar" style="margin-bottom: 0">
        <el-select
          v-model="selectedDeviceId"
          filterable
          clearable
          placeholder="选择预设设备自动填充蓝牙设备标识与常用 UUID"
          style="width: 320px"
          @change="handleDeviceChange"
        >
          <el-option
            v-for="device in deviceState.allItems"
            :key="device.id"
            :label="`${device.deviceName}（${device.deviceMac || '无 MAC'}）`"
            :value="device.id"
          />
        </el-select>
        <span class="page-desc">当前 deviceId：</span>
        <el-input
          v-model="command.deviceId"
          placeholder="蓝牙设备 MAC 或 Agent 设备 ID"
          style="width: 260px"
        />
      </div>
    </section>

    <section class="panel">
      <el-tabs>
        <!-- 扫描控制 -->
        <el-tab-pane label="扫描控制">
          <div class="form-grid">
            <el-form-item label="扫描时长（秒，0 为默认）">
              <el-input-number v-model="scanForm.durationSeconds" :min="0" style="width: 100%" />
            </el-form-item>
            <el-form-item label="服务 UUID（多个用逗号分隔）">
              <el-input v-model="scanForm.serviceText" placeholder="例如 180F,180A" />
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

        <!-- 连接管理 -->
        <el-tab-pane label="连接管理">
          <div class="form-grid">
            <el-form-item label="连接超时（毫秒）">
              <el-input-number
                v-model="connectForm.timeoutMs"
                :min="1000"
                :step="1000"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="连接后自动订阅通知">
              <el-switch v-model="connectForm.autoSubscribeNotifications" />
            </el-form-item>
          </div>
          <div class="toolbar" style="justify-content: flex-end; margin-bottom: 0">
            <el-button :loading="submitting" @click="handleDisconnect">断开蓝牙设备</el-button>
            <el-button type="primary" :loading="submitting" @click="handleConnect">
              连接蓝牙设备
            </el-button>
          </div>
        </el-tab-pane>

        <!-- GATT 特征值操作 -->
        <el-tab-pane label="特征值">
          <div class="form-grid">
            <el-form-item label="服务 UUID">
              <el-input v-model="gattForm.serviceId" placeholder="Service UUID" />
            </el-form-item>
            <el-form-item label="特征值 UUID">
              <el-input v-model="gattForm.characteristicUuid" placeholder="Characteristic UUID" />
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

        <!-- STOMP 消息通道 -->
        <el-tab-pane label="消息通道">
          <p class="page-desc">
            后端端点 /ws；发送 /send/messages，订阅 /receive/messages（回声）。
            蓝牙设备事件由后端推送到 /receive/events，本页已自动订阅。
          </p>
          <div class="toolbar mt-md">
            <span class="status-dot" :class="statusClass" />
            <span class="page-desc">{{ statusText }}</span>
            <el-button v-if="stompState.status !== 'connected'" @click="handleConnectWs">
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
              [{{ message.time }}] {{ message.direction.toUpperCase() }} {{ message.destination }}
              {{ message.body }}
            </div>
            <div v-if="recentMessages.length === 0" class="empty-hint">暂无消息</div>
          </div>
          <p class="page-desc mt-md">完整日志请前往“拓展功能 / 事件日志”。</p>
        </el-tab-pane>
      </el-tabs>
    </section>

    <!-- 实时事件流：来自 /receive/events 的命令与蓝牙事件 -->
    <section class="panel">
      <h3 class="panel-title">实时事件</h3>
      <div class="log-console">
        <div v-for="event in agentState.events" :key="event.id" class="log-line is-in">
          [{{ event.sentAt }}] {{ event.summary }}
        </div>
        <div v-if="agentState.events.length === 0" class="empty-hint">
          暂无事件，命令下发后执行进度会在此实时展示
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'
import { ApiError, agentApi } from '@/api'
import appConfig from '@/config'
import { useAgentStore } from '@/composables/useAgentStore'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { useStomp } from '@/composables/useStomp'
import { hexToBytes } from '@/utils/hex'

const route = useRoute()
const { state: deviceState, loadAll, loadDetail } = useDeviceStore()
const { state: stompState, connect, disconnect, send } = useStomp()
const { state: agentState, ensureEventSubscription } = useAgentStore()

const selectedDeviceId = ref<string | null>(null)
const submitting = ref(false)
const messageText = ref('')

/** 所有命令共享的 deviceId（目标蓝牙设备标识），由预设设备下拉或手工输入填充 */
const command = reactive({ deviceId: '' })

const scanForm = reactive({
  durationSeconds: 5,
  serviceText: '',
  namePrefix: '',
  adapterId: '',
  allowDuplicates: false,
  scanId: '',
})

const connectForm = reactive({
  timeoutMs: 10000,
  autoSubscribeNotifications: true,
})

const gattForm = reactive({
  serviceId: '',
  characteristicUuid: '',
  timeoutMs: 5000,
  withResponse: false,
  writeHex: '',
})

const recentMessages = computed(() => stompState.messages.slice(0, 6))
const statusText = computed(() => {
  const map = {
    idle: '未连接',
    connecting: '连接中',
    connected: '已连接',
    error: stompState.error || '连接异常',
  } as const
  return map[stompState.status]
})
const statusClass = computed(() => ({
  'is-connected': stompState.status === 'connected',
  'is-error': stompState.status === 'error',
}))

/** 统一命令执行包装：把成功提示（携带 commandId）、异常提示与提交中状态收敛到一处 */
async function execute(action: () => Promise<{ commandId: string }>): Promise<void> {
  submitting.value = true
  try {
    const { commandId } = await action()
    ElMessage.success(`命令已下发，command_id=${commandId}`)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '命令提交失败')
  } finally {
    submitting.value = false
  }
}

function requireDeviceId(): boolean {
  if (!command.deviceId.trim()) {
    ElMessage.warning('请先选择预设设备或填写蓝牙设备 ID')
    return false
  }
  return true
}

/** 选中预设设备时，用其 MAC 作为目标蓝牙设备 deviceId，并从详情中推测常用服务/特征值 UUID */
async function handleDeviceChange(id: string | null): Promise<void> {
  if (!id) return

  const device = deviceState.allItems.find((item) => item.id === id)
  if (device) command.deviceId = device.deviceMac || device.id

  const detail = await loadDetail(id)
  if (!detail) return

  const service = detail.bleDeviceUuidList.find((item) => item.uuidType === 'service')
  const characteristic = detail.bleDeviceUuidList.find((item) => item.uuidType !== 'service')
  if (service) gattForm.serviceId = service.uuid
  if (characteristic) gattForm.characteristicUuid = characteristic.uuid
}

async function handleStartScan(): Promise<void> {
  const serviceUuids = scanForm.serviceText
    .split(/[,，\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)

  submitting.value = true
  try {
    // 后端返回真实 scanId（由 Java 生成，与扫描事件关联），不再是本地伪造
    const result = await agentApi.startScan({
      state: 'scanning',
      durationSeconds: scanForm.durationSeconds,
      serviceUuids,
      namePrefix: scanForm.namePrefix,
      allowDuplicates: scanForm.allowDuplicates,
      adapterId: scanForm.adapterId,
    })
    scanForm.scanId = result.scanId
    ElMessage.success(`扫描已下发，command_id=${result.commandId} scan_id=${result.scanId}`)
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

function handleConnect(): void {
  if (!requireDeviceId()) return
  void execute(() =>
    agentApi.connectDevice({
      deviceId: command.deviceId,
      timeoutMs: connectForm.timeoutMs,
      autoSubscribeNotifications: connectForm.autoSubscribeNotifications,
    }),
  )
}

function handleDisconnect(): void {
  if (!requireDeviceId()) return
  void execute(() => agentApi.disconnectDevice(command.deviceId))
}

function validateGatt(): boolean {
  if (!requireDeviceId()) return false
  if (!gattForm.serviceId.trim() || !gattForm.characteristicUuid.trim()) {
    ElMessage.warning('请填写服务 UUID 与特征值 UUID')
    return false
  }
  return true
}

function handleRead(): void {
  if (!validateGatt()) return
  void execute(() =>
    agentApi.readCharacteristic({
      deviceId: command.deviceId,
      serviceId: gattForm.serviceId,
      characteristicUuid: gattForm.characteristicUuid,
      timeoutMs: gattForm.timeoutMs,
    }),
  )
}

function handleWrite(): void {
  if (!validateGatt()) return
  const data = hexToBytes(gattForm.writeHex)
  if (data.length === 0) {
    ElMessage.warning('请输入合法且非空的 HEX 数据')
    return
  }
  void execute(() =>
    agentApi.writeCharacteristic({
      deviceId: command.deviceId,
      serviceId: gattForm.serviceId,
      characteristicId: gattForm.characteristicUuid,
      data,
      withResponse: gattForm.withResponse,
      timeoutMs: gattForm.timeoutMs,
    }),
  )
}

function handleNotify(enable: boolean): void {
  if (!validateGatt()) return
  const payload = {
    deviceId: command.deviceId,
    serviceUuid: gattForm.serviceId,
    characteristicUuid: gattForm.characteristicUuid,
  }
  void execute(() =>
    enable ? agentApi.enableNotification(payload) : agentApi.disableNotification(payload),
  )
}

function handleConnectWs(): void {
  connect([appConfig.wsTopic, '/receive/events'])
}

function handleSendWs(): void {
  // send 会自动补上 /send 前缀，因此这里只传 /messages
  if (!send('/messages', messageText.value)) {
    ElMessage.warning('WebSocket 尚未连接')
  }
}

onMounted(async () => {
  await loadAll()
  // 订阅 /receive/events 实时展示命令与蓝牙事件（幂等）
  ensureEventSubscription()

  // 从“蓝牙设备”页跳转过来时带 deviceId，自动回填目标设备
  const rawId = route.query.deviceId
  const routeDeviceId = Array.isArray(rawId) ? rawId[0] : rawId
  if (routeDeviceId) {
    command.deviceId = String(routeDeviceId)
  }
})
</script>
