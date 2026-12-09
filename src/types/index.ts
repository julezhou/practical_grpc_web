export interface AgentStatus {
  closed: boolean
  scanning: boolean
  discoveredCount: number
  connectedCount: number
  connectedDevices: string[]
}

export interface HealthVo {
  success: boolean
  message: string
  status: string
  name: string
  version: string
  ble: AgentStatus
}

export interface BleDevice {
  address: string
  name: string
  rssi: number
  serviceUuids: string[]
  connectable: boolean
}

export interface DevicePage {
  success: boolean
  message: string
  count: number
  devices: BleDevice[]
}

export interface ConnectVo {
  success: boolean
  message: string
  address: string
  connected: boolean
  alreadyConnected: boolean
}

export interface WriteVo {
  success: boolean
  message: string
  address: string
  characteristicUuid: string
  length: number
  dataHex: string
  response: boolean
}

export interface SubscribeVo {
  success: boolean
  message: string
  address: string
  characteristicUuid: string
  subscribed: boolean
  alreadySubscribed: boolean
}

export interface AgentEvent {
  id: string
  eventType: string
  address: string
  name: string
  message: string
  timestamp: number
  dataHex: string
  characteristicUuid: string
  rssi: number
  source: 'websocket' | 'mock' | 'local'
}

export type LogLevel = 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR'

export interface LogRecord {
  id: string
  time: string
  level: LogLevel
  scope: string
  message: string
}

export type DataSource = 'loading' | 'live' | 'mock'
export type StreamMode = 'connecting' | 'live' | 'mock' | 'offline'
