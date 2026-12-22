/**
 * Agent 命令与事件类型，严格对应 Java 的 Agent BO / VO。
 *
 * 命令链路（已完整实现）：
 *   Web → AgentCommandController → AgentCommandService（构建 protobuf 命令）
 *   → AgentMqttGateway 发布到 agent/{tenant}/{agent}/down
 *   → Python CommandDispatcher 执行 → CommandAck / CommandResult / ScanEvent / DeviceEvent
 *   → Java AgentMessageService 分发 → AgentEventPublisher 经原生 WebSocket events 通道推送
 */

/** /agent/command/startScan，对应 AgScanCommandBo */
export interface ScanCommandPayload {
  state?: string
  durationSeconds: number
  serviceUuids: string[]
  namePrefix?: string
  allowDuplicates?: boolean
  adapterId?: string
  /** 目标设备 MAC 过滤：非空时只扫描 MAC 匹配的设备（mac + 服务 UUID 精准定位） */
  targetMac?: string
  /** 扫描结束后自动连接信号强度（RSSI）最高的设备 */
  autoConnect?: boolean
}

/** /agent/device/connectDevice，对应 AgConnectDeviceBo */
export interface ConnectDevicePayload {
  deviceId: string
  timeoutMs?: number
  autoSubscribeNotifications?: boolean
}

/** /agent/command/readCharacteristic，对应 AgReadCharacteristicBo */
export interface ReadCharacteristicPayload {
  deviceId: string
  serviceId: string
  characteristicUuid: string
  timeoutMs?: number
}

/** /agent/command/writeCharacteristic，对应 AgWriteCharacteristicBo */
export interface WriteCharacteristicPayload {
  deviceId: string
  serviceId: string
  characteristicId: string
  /** Java byte[] 在 JSON 中表示为无符号字节数组，例如 [1,2,255] */
  data: number[]
  withResponse?: boolean
  timeoutMs?: number
}

/** /agent/command/enableNotification 与 disableNotification，对应 AgNotifyBo */
export interface NotifyPayload {
  deviceId: string
  serviceUuid: string
  characteristicUuid: string
}

/** 开始扫描命令的下发结果（后端返回 commandId + scanId） */
export interface StartScanResult {
  commandId: string
  scanId: string
}

/** 单条命令的下发结果（后端返回 commandId） */
export interface CommandResult {
  commandId: string
}

// ==================================================================
// Agent 会话查询（/agent/info）
// ==================================================================

/** /agent/info/selectList 返回的单个 Agent 会话，对应 AgAgentVo */
export interface AgAgentVo {
  /** 租户 ID */
  tenantId: string
  /** Agent ID */
  agentId: string
  /** 服务端分配的会话代数 */
  sessionGeneration: string | null
  /** 是否在线 */
  online: boolean
  /** Agent 软件版本 */
  agentVersion: string | null
  /** 操作系统 */
  platform: string | null
  /** 主机名 */
  hostname: string | null
  /** Python 版本 */
  pythonVersion: string | null
  /** 蓝牙适配器 */
  adapters: Array<Record<string, unknown>>
  /** 运行状态 */
  runState: string | null
  /** 当前扫描任务数量 */
  activeScanCount: number | null
  /** 当前连接设备数量 */
  connectedDeviceCount: number | null
  /** 当前扫描任务 ID */
  activeScanIds: string[]
  /** 当前已连接设备 */
  connectedDevices: Array<Record<string, unknown>>
  /** 会话建立时间（ISO-8601） */
  connectedAt: string | null
  /** 最近活跃时间（ISO-8601） */
  lastSeenAt: string | null
}

/** /agent/info/commandList 返回的单条命令记录，对应 AgCommandRecordVo */
export interface AgCommandRecordVo {
  commandId: string
  tenantId: string
  agentId: string
  action: string
  scanId: string | null
  status: string
  error: Record<string, unknown> | null
  createdAt: string | null
  ackedAt: string | null
  startedAt: string | null
  finishedAt: string | null
  result: Record<string, unknown> | null
}

// ==================================================================
// WebSocket 事件（原生 /ws 的 events 通道，由 AgentEventPublisher 推送）
// ==================================================================

/** Java AgentEventPublisher 推送的事件统一信封 */
export interface AgentEvent {
  /** 帧通道：events */
  channel?: string
  /** 事件类型：device_discovered / device_connected / device_notification / scan_started / command_ack ... */
  type: string
  tenantId: string
  agentId: string
  messageId: string
  /** ISO-8601 时间 */
  sentAt: string
  /** 事件负载（camelCase，bytes 已转 hex） */
  data: Record<string, unknown>
}

/** 扫描发现 / 更新事件中的蓝牙设备信息（对应 AgentProtoJson.deviceToMap） */
export interface DiscoveredDevice {
  deviceId: string
  address: string
  name: string | null
  rssi: number | null
  [key: string]: unknown
}
