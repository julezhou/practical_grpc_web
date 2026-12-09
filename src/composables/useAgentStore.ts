import { computed, reactive, watch } from 'vue'
import appConfig from '@/config'
import { agentApi } from '@/api/agent'
import { mockApi } from '@/api/mock'
import { normalizeHex } from '@/utils/hex'
import { eventTypeLabel } from '@/utils/labels'
import { useEventStream } from './useEventStream'
import type {
  AgentEvent,
  AgentStatus,
  BleDevice,
  DataSource,
  HealthVo,
  LogLevel,
  LogRecord,
  StreamMode,
} from '@/types'

interface AgentState {
  health: HealthVo | null
  devices: BleDevice[]
  selectedAddress: string
  events: AgentEvent[]
  logs: LogRecord[]
  dataSource: DataSource
  streamMode: StreamMode
  scanning: boolean
  busy: boolean
}

const state = reactive<AgentState>({
  health: null,
  devices: [],
  selectedAddress: '',
  events: [],
  logs: [],
  dataSource: 'loading',
  streamMode: 'connecting',
  scanning: false,
  busy: false,
})

let initialized = false
let logCounter = 0
let stream: ReturnType<typeof useEventStream> | null = null
let stopModeWatch: (() => void) | null = null

function currentApi() {
  return state.dataSource === 'mock' ? mockApi : agentApi
}

function messageOf(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  if (/failed to fetch|networkerror|load failed|timeout|abort/i.test(text)) {
    return '网络连接失败或请求超时'
  }
  return text
}

// RSSI 越大信号越强（例如 -50 优于 -80），扫描结果统一按信号强度降序展示
function sortBySignal(devices: BleDevice[]): BleDevice[] {
  return [...devices].sort((a, b) => b.rssi - a.rssi)
}

function addLog(level: LogLevel, scope: string, message: string) {
  logCounter += 1
  state.logs.unshift({
    id: `log-${Date.now()}-${logCounter}`,
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    level,
    scope,
    message,
  })
  if (state.logs.length > 300) state.logs.length = 300
}

function pushEvent(event: AgentEvent) {
  state.events.unshift(event)
  if (state.events.length > 200) state.events.length = 200

  const level: LogLevel =
    event.eventType.includes('EXHAUSTED') || event.eventType === 'DEVICE_DISCONNECTED'
      ? 'WARN'
      : 'INFO'
  const label = eventTypeLabel(event.eventType)
  addLog(level, label, event.message || label)
}

async function refreshHealth(): Promise<boolean> {
  try {
    state.health = await currentApi().health()
    return true
  } catch (error) {
    addLog('ERROR', '代理服务', `健康状态获取失败：${messageOf(error)}`)
    return false
  }
}

async function bootstrap(): Promise<void> {
  if (initialized) return
  initialized = true

  try {
    state.health = await agentApi.health()
    state.dataSource = 'live'
    addLog('SUCCESS', '网关', 'Java 网关连接成功，使用实时数据')
  } catch (error) {
    state.dataSource = 'mock'
    addLog('WARN', '网关', `后端不可用，已切换演示数据：${messageOf(error)}`)
    await refreshHealth()
    const page = await mockApi.startScan(10)
    state.devices = sortBySignal(page.devices)
    if (state.devices.length > 0) state.selectedAddress = state.devices[0].address
  }

  stream = useEventStream(pushEvent)
  stopModeWatch = watch(
    stream.mode,
    (value) => {
      state.streamMode = value
    },
    { immediate: true },
  )
  stream.start()
}

async function scan(timeout: number): Promise<boolean> {
  state.scanning = true
  try {
    const page = await currentApi().startScan(timeout)
    state.devices = sortBySignal(page.devices)
    if (!state.selectedAddress && state.devices.length > 0) {
      state.selectedAddress = state.devices[0].address
    }
    addLog('SUCCESS', '设备', page.message || `扫描完成，发现 ${page.count} 个设备`)
    await refreshHealth()
    return true
  } catch (error) {
    addLog('ERROR', '设备', `扫描失败：${messageOf(error)}`)
    return false
  } finally {
    state.scanning = false
  }
}

async function connect(address: string, autoReconnect = true): Promise<boolean> {
  state.busy = true
  try {
    const result = await currentApi().connectDevice(address, autoReconnect)
    addLog(result.success ? 'SUCCESS' : 'WARN', '设备', `${address} ${result.message}`)
    await refreshHealth()
    return result.success
  } catch (error) {
    addLog('ERROR', '设备', `连接失败：${messageOf(error)}`)
    return false
  } finally {
    state.busy = false
  }
}

async function disconnect(address: string): Promise<boolean> {
  state.busy = true
  try {
    const result = await currentApi().disconnectDevice(address)
    addLog(result.success ? 'SUCCESS' : 'WARN', '设备', `${address} ${result.message}`)
    await refreshHealth()
    return result.success
  } catch (error) {
    addLog('ERROR', '设备', `断开失败：${messageOf(error)}`)
    return false
  } finally {
    state.busy = false
  }
}

async function write(payload: {
  address: string
  characteristicUuid: string
  dataHex: string
  response: boolean
}): Promise<boolean> {
  state.busy = true
  try {
    const result = await currentApi().writeCharacteristic(payload)
    addLog(result.success ? 'SUCCESS' : 'ERROR', '写入', result.message)
    if (result.success) {
      pushEvent({
        id: `local-${Date.now()}`,
        eventType: 'DATA_WRITTEN',
        address: result.address,
        name: '',
        message: `写入 ${result.length} 字节到 ${result.characteristicUuid}`,
        timestamp: Date.now(),
        dataHex: normalizeHex(result.dataHex),
        characteristicUuid: result.characteristicUuid,
        rssi: 0,
        source: 'local',
      })
    }
    return result.success
  } catch (error) {
    addLog('ERROR', '写入', `写入失败：${messageOf(error)}`)
    return false
  } finally {
    state.busy = false
  }
}

async function subscribe(address: string, characteristicUuid: string): Promise<boolean> {
  state.busy = true
  try {
    const result = await currentApi().subscribeCharacteristic(address, characteristicUuid)
    addLog(result.success ? 'SUCCESS' : 'ERROR', '订阅', result.message)
    return result.success
  } catch (error) {
    addLog('ERROR', '订阅', `订阅失败：${messageOf(error)}`)
    return false
  } finally {
    state.busy = false
  }
}

async function unsubscribe(address: string, characteristicUuid: string): Promise<boolean> {
  state.busy = true
  try {
    const result = await currentApi().unsubscribeCharacteristic(address, characteristicUuid)
    addLog(result.success ? 'SUCCESS' : 'ERROR', '订阅', result.message)
    return result.success
  } catch (error) {
    addLog('ERROR', '订阅', `取消订阅失败：${messageOf(error)}`)
    return false
  } finally {
    state.busy = false
  }
}

function selectDevice(address: string) {
  state.selectedAddress = address
}

function clearEvents() {
  state.events.length = 0
}

function clearLogs() {
  state.logs.length = 0
}

function dispose() {
  stopModeWatch?.()
  stopModeWatch = null
  stream?.dispose()
  stream = null
}

const status = computed<AgentStatus | null>(() => state.health?.ble ?? null)
const connectedAddresses = computed<Set<string>>(
  () => new Set(status.value?.connectedDevices ?? []),
)
const selectedDevice = computed<BleDevice | null>(
  () => state.devices.find((device) => device.address === state.selectedAddress) ?? null,
)

export function useAgentStore() {
  return {
    state,
    status,
    connectedAddresses,
    selectedDevice,
    appDebug: appConfig.debug,
    bootstrap,
    refreshHealth,
    scan,
    connect,
    disconnect,
    write,
    subscribe,
    unsubscribe,
    selectDevice,
    pushEvent,
    addLog,
    clearEvents,
    clearLogs,
    dispose,
  }
}
