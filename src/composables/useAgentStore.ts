import { computed, reactive } from 'vue'
import { agentInfoApi } from '@/api'
import appConfig from '@/config'
import { normalizeDeviceKey, normalizeMac } from '@/utils/mac'
import { useWebSocket } from './useWebSocket'
import type { AgAgentVo, AgentEvent } from '@/types/agent'

/**
 * Agent 会话、蓝牙设备与实时连接状态共享状态。
 *
 * 数据来源分两路，互为补充：
 * 1. 拉取：/agent/info/selectList 返回 Agent 会话（含 connectedDevices 快照）；
 * 2. 推送：原生 WebSocket /ws 的 events 通道实时推送
 *    device_discovered / device_connected / device_disconnected / command_result 等事件。
 *
 * 「连接状态」严格由上述真实数据驱动，绝不根据「HTTP 连接命令提交成功」臆断为已连接：
 *   - 下发命令后仅进入 connecting / disconnecting（等待 Agent 回执）；
 *   - device_connected / device_disconnected 事件或 command_result(device_operation)
 *     到达后才切换为 connected / idle / failed；
 *   - REST 已连接设备快照用于对账（修正刷新页面、WebSocket 重连期间遗漏的事件）；
 *   - 超过等待时限仍未收到回执时标记为超时失败，避免界面永久停留在「连接中」。
 *
 * 与 useDeviceStore（预设设备台账）严格区分：这里只关心 Agent 扫描发现的真实周边设备。
 */

/** 前端统一后的蓝牙设备条目（来自扫描发现事件或已连接设备快照） */
export interface BlePeripheral {
  /** 设备 ID：Agent 范围内用于命令定位的唯一标识（当前后端约定等于 BLE 地址，但语义上独立） */
  deviceId: string
  /** MAC：蓝牙设备的物理地址（扫描结果中的 address 字段，如 AA:BB:CC:DD:EE:FF） */
  mac: string
  /** 广播名（可能为空） */
  name: string
  /** 信号强度（可能为空，越接近 0 信号越强） */
  rssi: number | null
  /** 广播中携带的服务 UUID（用于 mac+service 精准定位） */
  serviceUuids: string[]
  /** 是否已连接（由连接事件与 Agent 快照共同维护） */
  connected: boolean
  /** 最近发现时间（ISO-8601） */
  lastSeenAt: string
}

/** 蓝牙设备实时连接状态：idle / connecting / connected / disconnecting / failed */
export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnecting' | 'failed'

/** 单台蓝牙设备的实时连接状态记录 */
export interface DeviceConnectionState {
  /** 归一化后的设备键（MAC 统一为 AA:BB:CC:DD:EE:FF） */
  deviceId: string
  /** 当前状态 */
  status: ConnectionStatus
  /** 失败或断开原因（来自 Agent 错误详情 / 断开原因） */
  error: string
  /** 状态来源说明，便于页面确认数据不是本地推测 */
  source: string
  /** 最近一次关联的下发命令 ID */
  commandId: string
  /** 状态最后更新时间（ISO-8601） */
  updatedAt: string
  /** 毫秒时间戳：用于比较事件与命令下发的先后，避免迟到事件覆盖新状态 */
  updatedAtMs: number
}

/** 实时事件流条目（最近 N 条） */
export interface EventEntry {
  id: number
  type: string
  tenantId: string
  agentId: string
  sentAt: string
  /** 事件负载摘要文本 */
  summary: string
  /** 原始负载 */
  data: Record<string, unknown>
}

interface AgentState {
  /** Agent 会话列表（含在线与离线） */
  agents: AgAgentVo[]
  /** 是否正在加载会话 */
  loading: boolean
  /** 错误信息 */
  error: string
  /** 按 deviceId 去重后的蓝牙设备视图 */
  peripherals: BlePeripheral[]
  /** 按归一化设备键索引的实时连接状态表 */
  connections: Record<string, DeviceConnectionState>
  /** 当前扫描 ID：用于丢弃上一轮扫描迟到的设备发现事件 */
  activeScanId: string
  /** 实时事件流（最近 100 条） */
  events: EventEntry[]
}

const state = reactive<AgentState>({
  agents: [],
  loading: false,
  error: '',
  peripherals: [],
  connections: {},
  activeScanId: '',
  events: [],
})

/** 事件条目自增 ID */
let nextEventId = 1

/** 等待 Agent 执行连接/断开结果的最大时间（毫秒），超时后不再假装「连接中」 */
const COMMAND_RESULT_TIMEOUT_MS = 20000

interface PendingCommand {
  commandId: string
  deviceId: string
  action: 'connect_device' | 'disconnect_device'
  timer: ReturnType<typeof setTimeout>
}

/** commandId -> 待确认命令（非响应式，仅用于事件归因与超时清理） */
const pendingCommands = new Map<string, PendingCommand>()

/** 从事件负载中提取归一化设备键 */
function extractDeviceKey(data: Record<string, unknown>): string {
  return normalizeDeviceKey(data.deviceId ?? data.address ?? data.mac ?? '')
}

/** 从错误详情对象中提取可读文案 */
function extractErrorMessage(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const error = value as Record<string, unknown>
    if (typeof error.message === 'string') return error.message
    if (typeof error.reason === 'string') return error.reason
  }
  return ''
}

/** 更新单台设备的实时连接状态（自动记录更新时间） */
function setConnection(
  deviceId: string,
  patch: Partial<Omit<DeviceConnectionState, 'deviceId' | 'updatedAt' | 'updatedAtMs'>>,
): void {
  const key = normalizeDeviceKey(deviceId)
  if (!key) return

  const now = Date.now()
  const existing: DeviceConnectionState = state.connections[key] ?? {
    deviceId: key,
    status: 'idle',
    error: '',
    source: '',
    commandId: '',
    updatedAt: '',
    updatedAtMs: 0,
  }
  state.connections[key] = {
    ...existing,
    ...patch,
    deviceId: key,
    updatedAt: new Date(now).toISOString(),
    updatedAtMs: now,
  }
}

/** 清除某条命令的等待计时器 */
function clearPending(commandId: string): void {
  const pending = pendingCommands.get(commandId)
  if (!pending) return
  clearTimeout(pending.timer)
  pendingCommands.delete(commandId)
}

/** 清除某台设备指定动作的等待计时器，返回被清除的命令 ID */
function clearPendingForDevice(deviceId: string, action?: PendingCommand['action']): string {
  const key = normalizeDeviceKey(deviceId)
  let matchedCommandId = ''
  for (const [commandId, pending] of pendingCommands) {
    if (pending.deviceId !== key) continue
    if (action && pending.action !== action) continue
    matchedCommandId = commandId
    clearPending(commandId)
  }
  return matchedCommandId
}

/** 清除全部待确认命令（Agent 离线时调用） */
function clearAllPending(): void {
  for (const commandId of Array.from(pendingCommands.keys())) {
    clearPending(commandId)
  }
}

/**
 * 登记一条已下发的连接 / 断开命令。
 *
 * 只把状态置为「连接中 / 断开中」，不置为「已连接」。
 * 若真实事件比 HTTP 响应更早到达（updatedAtMs >= startedAtMs），
 * 则保留已收到的真实状态，避免迟到登记把正确状态退回等待中。
 *
 * @param commandId  后端返回的命令 ID（用于关联 command_result）
 * @param deviceId   目标蓝牙设备 MAC
 * @param action     命令动作
 * @param startedAtMs 发起 HTTP 请求前的毫秒时间戳，用于事件先后顺序判断
 */
function markConnectionCommandSent(
  commandId: string,
  deviceId: string,
  action: PendingCommand['action'],
  startedAtMs = Date.now(),
): void {
  const key = normalizeDeviceKey(deviceId)
  if (!key || !commandId) return

  // 同一设备的新命令作废旧命令的超时计时器，防止旧计时器覆盖新状态
  clearPendingForDevice(key)

  const existing = state.connections[key]
  const alreadyConfirmed =
    existing !== undefined &&
    existing.updatedAtMs >= startedAtMs &&
    ((action === 'connect_device' && existing.status === 'connected') ||
      (action === 'disconnect_device' && existing.status === 'idle'))

  if (alreadyConfirmed) {
    // 事件已先于 HTTP 响应到达：保留真实状态，仅补充命令 ID
    setConnection(key, { commandId })
    return
  }

  const isConnect = action === 'connect_device'
  setConnection(key, {
    status: isConnect ? 'connecting' : 'disconnecting',
    error: '',
    source: '命令已下发，等待 Agent 事件',
    commandId,
  })

  const timer = setTimeout(() => {
    const pending = pendingCommands.get(commandId)
    if (!pending) return
    pendingCommands.delete(commandId)

    const current = state.connections[key]
    if (!current || current.commandId !== commandId) return

    if (isConnect && current.status === 'connecting') {
      setConnection(key, {
        status: 'failed',
        error: '等待 Agent 连接结果超时，请检查 Agent 是否在线及设备是否可连接',
        source: '命令结果超时',
      })
    } else if (!isConnect && current.status === 'disconnecting') {
      setConnection(key, {
        status: 'idle',
        error: '等待 Agent 断开结果超时，已按 Agent 快照重新对账',
        source: '命令结果超时',
      })
      void loadAgents(true)
    }
  }, COMMAND_RESULT_TIMEOUT_MS)

  pendingCommands.set(commandId, { commandId, deviceId: key, action, timer })
}

/** 网关层拒绝连接/断开命令（未下发到 Agent）时记录真实失败原因 */
function markConnectionCommandRejected(deviceId: string, error: string): void {
  const key = normalizeDeviceKey(deviceId)
  if (!key) return
  clearPendingForDevice(key)
  setConnection(key, {
    status: 'failed',
    error: error || '网关拒绝下发命令',
    source: '网关拒绝命令',
  })
}

/** 从事件负载里提取设备信息，构造 / 更新蓝牙设备视图 */
function upsertPeripheral(data: Record<string, unknown>): void {
  // 用 || 而非 ??：deviceId 可能为空字符串（protobuf 默认值），此时应回退到 address
  const deviceId = String(data.deviceId || data.address || '')
  if (!deviceId) return

  const existing = state.peripherals.find((item) => item.deviceId === deviceId)
  const name = data.name != null ? String(data.name) : ''
  const rssi = data.rssi != null ? Number(data.rssi) : null
  const connected =
    data.connected != null ? Boolean(data.connected) : (existing?.connected ?? false)

  // MAC 取扫描结果中的 address 字段，与 deviceId 严格区分
  const mac = String(data.address ?? data.mac ?? existing?.mac ?? '')
  // 提取广播中的服务 UUID（兼容 service_uuids / serviceUuids 两种写法）
  const rawServices = data.service_uuids ?? data.serviceUuids
  const serviceUuids: string[] = Array.isArray(rawServices)
    ? rawServices.map((item) => String(item)).filter(Boolean)
    : (existing?.serviceUuids ?? [])

  const entry: BlePeripheral = {
    deviceId,
    mac,
    name: name || existing?.name || '',
    rssi: rssi ?? existing?.rssi ?? null,
    serviceUuids,
    connected,
    lastSeenAt: new Date().toISOString(),
  }

  const index = state.peripherals.findIndex((item) => item.deviceId === deviceId)
  if (index >= 0) {
    state.peripherals[index] = entry
  } else {
    state.peripherals.unshift(entry)
  }
}

/** 仅更新已存在蓝牙设备条目的连接标记（不把连接目标强行塞进扫描列表） */
function updatePeripheralConnection(deviceId: string, connected: boolean): void {
  const key = normalizeDeviceKey(deviceId)
  for (const item of state.peripherals) {
    if (normalizeDeviceKey(item.deviceId) === key || normalizeDeviceKey(item.mac) === key) {
      item.connected = connected
    }
  }
}

/**
 * 重置上一轮扫描结果：清空所有未连接设备，仅保留当前已连接设备。
 *
 * 已连接的蓝牙设备通常不再广播，新扫描可能发现不到它们；
 * 保留这些条目并由 device_connected / device_disconnected 事件实时维护，
 * 可保证「列表重置」与「连接实时性」同时成立。
 */
function resetScanPeripherals(): void {
  state.peripherals = state.peripherals.filter((item) => item.connected)
}

/**
 * 检测「mac + service UUID」重复：
 * 把按地址 + 服务 UUID 组合分组，若同一组合对应多台设备（deviceId 不同），
 * 视为重复，需前端告警并让用户选择（默认第一台）。
 */
export interface DuplicateGroup {
  /** 定位键：address + service uuid */
  key: string
  address: string
  serviceUuid: string
  /** 该组合下的设备（可能多台） */
  devices: BlePeripheral[]
}

function detectDuplicates(peripherals: BlePeripheral[]): DuplicateGroup[] {
  const groups = new Map<string, BlePeripheral[]>()
  for (const item of peripherals) {
    // 无服务 UUID 时用 MAC 本身作为定位键（仅 mac 定位）
    const keys =
      item.serviceUuids.length > 0
        ? item.serviceUuids.map((svc) => `${item.mac}|${svc}`)
        : [`${item.mac}|`]
    for (const key of keys) {
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(item)
    }
  }

  const result: DuplicateGroup[] = []
  for (const [key, devices] of groups) {
    // 同一组合下按 deviceId 去重后超过 1 台才算重复
    const unique = Array.from(new Map(devices.map((d) => [d.deviceId, d])).values())
    if (unique.length > 1) {
      const [address, serviceUuid] = key.split('|')
      result.push({ key, address, serviceUuid, devices: unique })
    }
  }
  return result
}

/** 事件类型 → 中文摘要 */
function summarize(type: string, data: Record<string, unknown>): string {
  switch (type) {
    case 'device_discovered':
      return `发现设备 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_updated':
      return `设备更新 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_connected':
      return `设备已连接 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_disconnected':
      return `设备已断开 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_notification':
      return `收到通知 ${String(data.serviceUuid ?? '')}/${String(data.characteristicUuid ?? '')}`
    case 'scan_started':
      return `扫描开始 ${String(data.scanId ?? '')}`
    case 'scan_progress':
      return `扫描进度 ${String(data.discoveredCount ?? '0')} 个设备`
    case 'scan_completed':
      return `扫描完成 ${String(data.discoveredCount ?? '0')} 个设备`
    case 'scan_failed':
      return `扫描失败`
    case 'command_ack':
      return `命令确认 ${String(data.commandId ?? '')}`
    case 'command_result':
      return `命令结果 ${String(data.commandId ?? '')}`
    case 'agent_online':
      return `Agent 上线`
    case 'agent_offline':
      return `Agent 下线`
    case 'agent_status':
      return `Agent 状态报告`
    default:
      return type
  }
}

/**
 * 用 Agent 上报的「已连接设备」快照对账连接状态表。
 *
 * 正在等待命令回执（connecting / disconnecting）的条目不参与对账，
 * 避免 Agent 快照滞后于刚下发的命令；其余条目的 connected 状态以快照为准。
 */
function reconcileConnectionsFromSnapshot(connectedKeys: Set<string>, source: string): void {
  for (const [key, conn] of Object.entries(state.connections)) {
    if (conn.status === 'connecting' || conn.status === 'disconnecting') continue
    if (connectedKeys.has(key)) {
      if (conn.status !== 'connected' || conn.source !== source) {
        setConnection(key, { status: 'connected', error: '', source, commandId: '' })
      }
    } else if (conn.status === 'connected') {
      // 快照中已不存在该连接，说明连接已真实断开
      setConnection(key, { status: 'idle', error: '', source, commandId: '' })
    }
  }
}

/** 根据事件负载更新实时连接状态（连接状态机的核心分发） */
function applyConnectionEvent(type: string, data: Record<string, unknown>): void {
  switch (type) {
    case 'device_connected': {
      const key = extractDeviceKey(data)
      if (!key) return
      const commandId = clearPendingForDevice(key, 'connect_device')
      setConnection(key, {
        status: 'connected',
        error: '',
        source: 'device_connected 事件',
        commandId: commandId || state.connections[key]?.commandId || '',
      })
      updatePeripheralConnection(key, true)
      return
    }

    case 'device_disconnected': {
      const key = extractDeviceKey(data)
      if (!key) return
      const commandId = clearPendingForDevice(key, 'disconnect_device')
      setConnection(key, {
        status: 'idle',
        error: extractErrorMessage(data.reason),
        source: 'device_disconnected 事件',
        commandId: commandId || state.connections[key]?.commandId || '',
      })
      updatePeripheralConnection(key, false)
      return
    }

    case 'command_ack': {
      const status = String(data.status ?? '')
      if (!status.includes('REJECTED')) return
      const commandId = String(data.commandId ?? '')
      const pending = pendingCommands.get(commandId)
      if (!pending) return
      clearPending(commandId)
      setConnection(pending.deviceId, {
        status: 'failed',
        error: extractErrorMessage(data.error) || 'Agent 拒绝执行连接命令',
        source: 'command_ack(REJECTED)',
        commandId,
      })
      return
    }

    case 'command_result': {
      const commandId = String(data.commandId ?? '')
      const status = String(data.status ?? '')
      const pending = pendingCommands.get(commandId)
      const result =
        data.result && typeof data.result === 'object'
          ? (data.result as Record<string, unknown>)
          : null

      if (status.includes('FAILED')) {
        // 失败时 Python 不携带 device_operation，需要通过 commandId 反查目标设备
        const key = pending?.deviceId ?? (result ? extractDeviceKey(result) : '')
        if (!key) return
        clearPending(commandId)
        setConnection(key, {
          status: 'failed',
          error: extractErrorMessage(data.error) || 'Agent 命令执行失败',
          source: 'command_result(FAILED)',
          commandId,
        })
        return
      }

      // 连接/断开成功时 Python 回传 device_operation（含 deviceId 与 connected）
      if (status.includes('SUCCEEDED') && result?.type === 'device_operation') {
        const key = pending?.deviceId ?? extractDeviceKey(result)
        if (!key) return
        clearPending(commandId)
        const connected = Boolean(result.connected)
        setConnection(key, {
          status: connected ? 'connected' : 'idle',
          error: '',
          source: 'command_result(device_operation)',
          commandId,
        })
        updatePeripheralConnection(key, connected)
      }
      return
    }

    case 'agent_status': {
      const devices = data.connectedDevices
      if (!Array.isArray(devices)) return
      const keys = new Set<string>()
      for (const item of devices) {
        if (!item || typeof item !== 'object') continue
        const key = extractDeviceKey(item as Record<string, unknown>)
        if (key) keys.add(key)
      }
      reconcileConnectionsFromSnapshot(keys, 'agent_status 快照')
      for (const item of state.peripherals) {
        item.connected = keys.has(normalizeDeviceKey(item.deviceId) || normalizeDeviceKey(item.mac))
      }
      return
    }

    case 'agent_offline': {
      // Agent 下线后无法再确认蓝牙连接，统一降级为未连接并清理等待中的命令
      for (const [key, conn] of Object.entries(state.connections)) {
        setConnection(key, {
          status:
            conn.status === 'connecting' || conn.status === 'disconnecting' ? 'failed' : 'idle',
          error: 'Agent 已离线，实际连接状态未知',
          source: 'agent_offline 事件',
        })
      }
      for (const pending of Array.from(pendingCommands.values())) {
        setConnection(pending.deviceId, {
          status: 'failed',
          error: 'Agent 已离线，命令未执行',
          source: 'agent_offline 事件',
        })
      }
      clearAllPending()
      for (const item of state.peripherals) {
        item.connected = false
      }
      return
    }

    default:
      return
  }
}

/** 处理一条 WebSocket events 通道的 JSON 事件，更新设备视图、连接状态与事件流 */
function handleEvent(body: string): void {
  let event: AgentEvent
  try {
    event = JSON.parse(body) as AgentEvent
  } catch {
    return
  }
  if (!event || typeof event.type !== 'string') return

  // 单条事件处理失败不应中断整条订阅链路，隔离异常
  try {
    const type = event.type
    const data = event.data ?? {}

    // 新一轮扫描开始：重置上次扫描结果（保留已连接设备），并拉取实时连接快照
    if (type === 'scan_started') {
      state.activeScanId = String(data.scanId ?? '')
      resetScanPeripherals()
      void loadAgents(true)
    }

    // 设备发现事件同步维护设备视图
    if (type === 'device_discovered' || type === 'device_updated') {
      // 只接受当前扫描（或无 scanId 的连接类事件）的设备发现，避免旧扫描迟到结果污染列表
      const deviceScanId = String(data.scanId ?? '')
      const isStaleDiscovery = Boolean(
        deviceScanId && state.activeScanId && deviceScanId !== state.activeScanId,
      )
      if (!isStaleDiscovery) {
        upsertPeripheral(data)
      }
    }

    // 连接状态完全由 Agent 真实事件驱动
    applyConnectionEvent(type, data)
  } catch (error) {
    // 设备视图更新失败不影响事件流记录
    console.warn('[useAgentStore] 更新设备视图失败:', error)
  }

  state.events.unshift({
    id: nextEventId++,
    type: event.type,
    tenantId: event.tenantId ?? '',
    agentId: event.agentId ?? '',
    sentAt: event.sentAt ?? '',
    summary: summarize(event.type, event.data ?? {}),
    data: event.data ?? {},
  })
  if (state.events.length > 100) {
    state.events.splice(100)
  }
}

/** 从在线 Agent 会话中汇总真实已连接设备的归一化键 */
function collectConnectedKeys(agents: AgAgentVo[]): Set<string> {
  const keys = new Set<string>()
  for (const agent of agents) {
    if (!agent.online) continue
    for (const device of agent.connectedDevices ?? []) {
      const key = normalizeDeviceKey(device.deviceId ?? device.address ?? device.mac)
      if (key) keys.add(key)
    }
  }
  return keys
}

/** 加载 Agent 会话列表，并用已连接设备快照对账设备视图与连接状态 */
async function loadAgents(silent = false): Promise<void> {
  if (!silent) {
    state.loading = true
    state.error = ''
  }
  try {
    state.agents = await agentInfoApi.selectList(false)
    const connectedKeys = collectConnectedKeys(state.agents)

    // 1. 连接状态表按真实快照对账（命令等待中除外）
    reconcileConnectionsFromSnapshot(connectedKeys, 'Agent 已连接设备快照')

    // 2. 设备视图的连接标记以快照为准，清除已断开设备的残留连接态
    for (const item of state.peripherals) {
      item.connected =
        connectedKeys.has(normalizeDeviceKey(item.deviceId)) ||
        connectedKeys.has(normalizeDeviceKey(item.mac))
    }

    // 3. 快照中有、扫描列表中没有的已连接设备补入视图（如 Agent 上线自动连接）
    for (const agent of state.agents) {
      if (!agent.online) continue
      for (const device of agent.connectedDevices ?? []) {
        const key = normalizeDeviceKey(device.deviceId ?? device.address ?? '')
        if (!key) continue
        if (!state.peripherals.some((item) => normalizeDeviceKey(item.deviceId) === key)) {
          state.peripherals.unshift({
            deviceId: key,
            mac: normalizeMac(device.address) ?? key,
            name: device.name != null ? String(device.name) : '',
            rssi: device.rssi != null ? Number(device.rssi) : null,
            serviceUuids: [],
            connected: true,
            lastSeenAt: new Date().toISOString(),
          })
        }
      }
    }
  } catch (error) {
    state.error = error instanceof Error ? error.message : 'Agent 会话加载失败'
  } finally {
    if (!silent) {
      state.loading = false
    }
  }
}

/** 获取指定设备的实时连接状态（未记录时返回一个默认的未连接快照，不写入状态表） */
function getConnection(deviceId: string): DeviceConnectionState {
  const key = normalizeDeviceKey(deviceId)
  return (
    state.connections[key] ?? {
      deviceId: key,
      status: 'idle',
      error: '',
      source: '',
      commandId: '',
      updatedAt: '',
      updatedAtMs: 0,
    }
  )
}

/** 监听 WebSocket events 通道实时事件（模块级注册一次，幂等） */
let subscribed = false
function ensureEventSubscription(): void {
  if (subscribed) return
  subscribed = true
  const { connect, subscribe } = useWebSocket()
  subscribe(appConfig.wsEventChannel, (frame) => {
    handleEvent(frame.body)
  })
  connect()
}

/** 在线 Agent 数量 */
const onlineCount = computed(() => state.agents.filter((item) => item.online).length)
/** 已连接蓝牙设备数量（连接状态表与设备视图取并集，按归一化设备键去重） */
const connectedCount = computed(() => {
  const keys = new Set<string>()
  for (const conn of Object.values(state.connections)) {
    if (conn.status === 'connected') keys.add(conn.deviceId)
  }
  for (const item of state.peripherals) {
    if (item.connected) {
      const key = normalizeDeviceKey(item.deviceId) || normalizeDeviceKey(item.mac)
      if (key) keys.add(key)
    }
  }
  return keys.size
})
/** 「mac + service UUID」重复分组：同一组合对应多台设备时告警 */
const duplicates = computed(() => detectDuplicates(state.peripherals))
/** 蓝牙设备按信号强度降序排列（RSSI 越大越靠前，null 排最后），用于扫描页展示 */
const sortedPeripherals = computed(() =>
  [...state.peripherals].sort(
    (a, b) => (b.rssi ?? Number.NEGATIVE_INFINITY) - (a.rssi ?? Number.NEGATIVE_INFINITY),
  ),
)

export function useAgentStore() {
  return {
    state,
    onlineCount,
    connectedCount,
    duplicates,
    sortedPeripherals,
    loadAgents,
    ensureEventSubscription,
    handleEvent,
    resetScanPeripherals,
    getConnection,
    markConnectionCommandSent,
    markConnectionCommandRejected,
  }
}
