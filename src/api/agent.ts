import appConfig from '@/config'
import { eventTypeLabel } from '@/utils/labels'
import type {
  AgentEvent,
  AgentStatus,
  BleDevice,
  ConnectVo,
  DevicePage,
  HealthVo,
  SubscribeVo,
  WriteVo,
} from '@/types'

type Dict = Record<string, unknown>

const ENUM_NAMES = [
  'UNKNOWN',
  'DEVICE_DISCOVERED',
  'SCAN_STARTED',
  'SCAN_COMPLETED',
  'DEVICE_CONNECTED',
  'DEVICE_DISCONNECTED',
  'DATA_WRITTEN',
  'NOTIFICATION',
  'RECONNECT_ATTEMPT',
  'RECONNECT_SUCCESS',
  'RECONNECT_EXHAUSTED',
]

function asDict(value: unknown): Dict {
  return value !== null && typeof value === 'object' ? (value as Dict) : {}
}

function pick(source: Dict, ...keys: string[]): unknown {
  for (const key of keys) {
    if (source[key] !== undefined) return source[key]
  }
  return undefined
}

function asString(value: unknown, fallback = ''): string {
  return value === undefined || value === null ? fallback : String(value)
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function asBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  return fallback
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : []
}

function toTimestamp(value: unknown): number {
  if (typeof value === 'number') {
    return value > 1e12 ? value : Math.round(value * 1000)
  }
  const text = asString(value)
  if (!text) return Date.now()
  const numeric = Number(text)
  if (Number.isFinite(numeric)) {
    return numeric > 1e12 ? numeric : Math.round(numeric * 1000)
  }
  const parsed = Date.parse(text)
  return Number.isFinite(parsed) ? parsed : Date.now()
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timeout = Number(appConfig.timeout) || 15000
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    })
    if (!response.ok) {
      throw new Error(`请求失败（状态码 ${response.status}）`)
    }
    return (await response.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

function normalizeStatus(raw: unknown): AgentStatus {
  const source = asDict(raw)
  return {
    closed: asBoolean(pick(source, 'closed')),
    scanning: asBoolean(pick(source, 'scanning')),
    discoveredCount: asNumber(pick(source, 'discoveredCount', 'discovered_count')),
    connectedCount: asNumber(pick(source, 'connectedCount', 'connected_count')),
    connectedDevices: asStringArray(pick(source, 'connectedDevices', 'connected_devices')),
  }
}

export function normalizeHealth(raw: unknown): HealthVo {
  const source = asDict(raw)
  const status = pick(source, 'ble', 'status')
  return {
    success: asBoolean(pick(source, 'success'), true),
    message: asString(pick(source, 'message')),
    status: asString(pick(source, 'status'), '未知'),
    name: asString(pick(source, 'name'), '蓝牙代理服务'),
    version: asString(pick(source, 'version'), '未知'),
    ble: normalizeStatus(status ?? source),
  }
}

export function normalizeDevicePage(raw: unknown): DevicePage {
  const source = asDict(raw)
  const devices = pick(source, 'devices')
  const items = (Array.isArray(devices) ? devices : []).map((item) => {
    const device = asDict(item)
    return {
      address: asString(pick(device, 'address')),
      name: asString(pick(device, 'name'), '未命名设备'),
      rssi: asNumber(pick(device, 'rssi')),
      serviceUuids: asStringArray(pick(device, 'serviceUuids', 'service_uuids')),
      connectable: asBoolean(pick(device, 'connectable'), true),
    } satisfies BleDevice
  })
  return {
    success: asBoolean(pick(source, 'success'), true),
    message: asString(pick(source, 'message')),
    count: asNumber(pick(source, 'count'), items.length),
    devices: items,
  }
}

function normalizeConnect(raw: unknown): ConnectVo {
  const source = asDict(raw)
  return {
    success: asBoolean(pick(source, 'success'), true),
    message: asString(pick(source, 'message')),
    address: asString(pick(source, 'address')),
    connected: asBoolean(pick(source, 'connected')),
    alreadyConnected: asBoolean(pick(source, 'alreadyConnected', 'already_connected')),
  }
}

function normalizeWrite(raw: unknown): WriteVo {
  const source = asDict(raw)
  return {
    success: asBoolean(pick(source, 'success'), true),
    message: asString(pick(source, 'message')),
    address: asString(pick(source, 'address')),
    characteristicUuid: asString(pick(source, 'characteristicUuid', 'characteristic_uuid')),
    length: asNumber(pick(source, 'length')),
    dataHex: asString(pick(source, 'dataHex', 'data_hex')),
    response: asBoolean(pick(source, 'response'), true),
  }
}

function normalizeSubscribe(raw: unknown): SubscribeVo {
  const source = asDict(raw)
  return {
    success: asBoolean(pick(source, 'success'), true),
    message: asString(pick(source, 'message')),
    address: asString(pick(source, 'address')),
    characteristicUuid: asString(pick(source, 'characteristicUuid', 'characteristic_uuid')),
    subscribed: asBoolean(pick(source, 'subscribed')),
    alreadySubscribed: asBoolean(pick(source, 'alreadySubscribed', 'already_subscribed')),
  }
}

export function normalizeEvent(
  raw: unknown,
  source: AgentEvent['source'] = 'websocket',
): AgentEvent | null {
  if (!raw) return null
  if (typeof raw === 'string') {
    return {
      id: `${Date.now()}-raw`,
      eventType: 'RAW',
      address: '',
      name: '',
      message: raw,
      timestamp: Date.now(),
      dataHex: '',
      characteristicUuid: '',
      rssi: 0,
      source,
    }
  }

  const data = asDict(raw)
  const rawType = pick(data, 'eventType', 'event_type')
  const eventType =
    typeof rawType === 'number' ? (ENUM_NAMES[rawType] ?? 'UNKNOWN') : asString(rawType, 'UNKNOWN')
  const timestamp = toTimestamp(pick(data, 'timestamp'))
  const address = asString(pick(data, 'address'))

  return {
    id: `${timestamp}-${address}-${Math.random().toString(36).slice(2, 8)}`,
    eventType,
    address,
    name: asString(pick(data, 'name')),
    message: asString(
      pick(data, 'eventMessage', 'event_message', 'message'),
      eventTypeLabel(eventType),
    ),
    timestamp,
    dataHex: asString(pick(data, 'dataHex', 'data_hex')),
    characteristicUuid: asString(pick(data, 'characteristicUuid', 'characteristic_uuid')),
    rssi: asNumber(pick(data, 'rssi')),
    source,
  }
}

export const agentApi = {
  async health(): Promise<HealthVo> {
    return normalizeHealth(await request('/agent/info/health'))
  },

  async startScan(timeout: number): Promise<DevicePage> {
    return normalizeDevicePage(
      await request(`/agent/device/startScan?timeout=${encodeURIComponent(timeout)}`),
    )
  },

  async connectDevice(address: string, autoReconnect: boolean): Promise<ConnectVo> {
    return normalizeConnect(
      await request('/agent/device/connectDevice', {
        method: 'POST',
        body: JSON.stringify({ address, autoReconnect }),
      }),
    )
  },

  async disconnectDevice(address: string): Promise<ConnectVo> {
    return normalizeConnect(
      await request('/agent/device/disconnectDevice', {
        method: 'POST',
        body: JSON.stringify({ address }),
      }),
    )
  },

  async writeCharacteristic(payload: {
    address: string
    characteristicUuid: string
    dataHex: string
    response: boolean
  }): Promise<WriteVo> {
    return normalizeWrite(
      await request('/agent/device/writeCharacteristic', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  },

  async subscribeCharacteristic(address: string, characteristicUuid: string): Promise<SubscribeVo> {
    return normalizeSubscribe(
      await request('/agent/device/subscribeCharacteristic', {
        method: 'POST',
        body: JSON.stringify({ address, characteristicUuid }),
      }),
    )
  },

  async unsubscribeCharacteristic(
    address: string,
    characteristicUuid: string,
  ): Promise<SubscribeVo> {
    return normalizeSubscribe(
      await request('/agent/device/unsubscribeCharacteristic', {
        method: 'POST',
        body: JSON.stringify({ address, characteristicUuid }),
      }),
    )
  },
}
