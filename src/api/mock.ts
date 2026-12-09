import { eventTypeLabel } from '@/utils/labels'
import type {
  AgentEvent,
  BleDevice,
  ConnectVo,
  DevicePage,
  HealthVo,
  SubscribeVo,
  WriteVo,
} from '@/types'

const delay = (ms = 320) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const mockDevices: BleDevice[] = [
  {
    address: 'AA:BB:CC:DD:EE:01',
    name: '传感器标签 01',
    rssi: -52,
    serviceUuids: ['0000180f-0000-1000-8000-00805f9b34fb'],
    connectable: true,
  },
  {
    address: 'AA:BB:CC:DD:EE:02',
    name: '信标演示设备',
    rssi: -71,
    serviceUuids: ['0000180a-0000-1000-8000-00805f9b34fb'],
    connectable: true,
  },
  {
    address: 'AA:BB:CC:DD:EE:03',
    name: '未命名设备',
    rssi: -88,
    serviceUuids: [],
    connectable: false,
  },
]

const connected = new Set<string>(['AA:BB:CC:DD:EE:01'])
const subscribed = new Set<string>()
let eventIndex = 0

function status() {
  return {
    closed: false,
    scanning: false,
    discoveredCount: mockDevices.length,
    connectedCount: connected.size,
    connectedDevices: [...connected],
  }
}

export const mockApi = {
  async health(): Promise<HealthVo> {
    await delay(120)
    return {
      success: true,
      message: '正常',
      status: '正常',
      name: '蓝牙代理（演示）',
      version: '1.0.0-演示',
      ble: status(),
    }
  },

  async startScan(timeout: number): Promise<DevicePage> {
    await delay(Math.min(timeout, 3) * 300)
    return {
      success: true,
      message: `演示扫描完成（${timeout} 秒）`,
      count: mockDevices.length,
      devices: mockDevices.map((device) => ({ ...device, serviceUuids: [...device.serviceUuids] })),
    }
  },

  async connectDevice(address: string, autoReconnect: boolean): Promise<ConnectVo> {
    await delay()
    const alreadyConnected = connected.has(address)
    connected.add(address)
    return {
      success: true,
      message: alreadyConnected
        ? '设备已连接'
        : `连接成功${autoReconnect ? '（自动重连已开启）' : ''}`,
      address,
      connected: true,
      alreadyConnected,
    }
  },

  async disconnectDevice(address: string): Promise<ConnectVo> {
    await delay()
    const alreadyConnected = connected.has(address)
    connected.delete(address)
    subscribed.clear()
    return {
      success: true,
      message: '断开连接成功',
      address,
      connected: false,
      alreadyConnected,
    }
  },

  async writeCharacteristic(payload: {
    address: string
    characteristicUuid: string
    dataHex: string
    response: boolean
  }): Promise<WriteVo> {
    await delay(180)
    const clean = payload.dataHex.replace(/[^0-9a-f]/gi, '').toUpperCase()
    return {
      success: true,
      message: '写入成功（演示）',
      address: payload.address,
      characteristicUuid: payload.characteristicUuid,
      length: clean.length / 2,
      dataHex: clean,
      response: payload.response,
    }
  },

  async subscribeCharacteristic(address: string, characteristicUuid: string): Promise<SubscribeVo> {
    await delay(180)
    const key = `${address}:${characteristicUuid}`
    const alreadySubscribed = subscribed.has(key)
    subscribed.add(key)
    return {
      success: true,
      message: '订阅成功（演示）',
      address,
      characteristicUuid,
      subscribed: true,
      alreadySubscribed,
    }
  },

  async unsubscribeCharacteristic(
    address: string,
    characteristicUuid: string,
  ): Promise<SubscribeVo> {
    await delay(180)
    const key = `${address}:${characteristicUuid}`
    const alreadySubscribed = subscribed.has(key)
    subscribed.delete(key)
    return {
      success: true,
      message: '取消订阅成功（演示）',
      address,
      characteristicUuid,
      subscribed: false,
      alreadySubscribed,
    }
  },
}

const mockEventTypes = [
  'DEVICE_DISCOVERED',
  'SCAN_COMPLETED',
  'NOTIFICATION',
  'DATA_WRITTEN',
  'DEVICE_CONNECTED',
]

export function createMockEvent(): AgentEvent {
  const device = mockDevices[eventIndex % mockDevices.length]
  const eventType = mockEventTypes[eventIndex % mockEventTypes.length]
  eventIndex += 1
  const timestamp = Date.now()
  return {
    id: `mock-${timestamp}-${eventIndex}`,
    eventType,
    address: device.address,
    name: device.name,
    message: `${eventTypeLabel(eventType)} · ${device.name}`,
    timestamp,
    dataHex: eventType === 'NOTIFICATION' ? 'AA 01 2F 10' : '',
    characteristicUuid: eventType === 'NOTIFICATION' ? '00002a19-0000-1000-8000-00805f9b34fb' : '',
    rssi: device.rssi,
    source: 'mock',
  }
}
