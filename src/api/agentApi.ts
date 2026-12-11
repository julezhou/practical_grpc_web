import { http, unwrapResult } from './http'
import type { ApiEnvelope } from '@/types/api'
import type {
  ConnectDevicePayload,
  NotifyPayload,
  ReadCharacteristicPayload,
  ScanCommandPayload,
  WriteCharacteristicPayload,
} from '@/types/agent'

/**
 * Agent 命令 API：对应 AgentCommandController 与 AgentDeviceController。
 * 这些命令的操作对象是“蓝牙设备”（Agent 扫描发现的真实周边设备），
 * 与 BleDeviceController 管理的“预设设备”台账是两个不同概念。
 *
 * 当前 Java 实现为“接收并记录日志”的桩接口，统一返回 R<Void>。
 * 前端仍按真实 BO 字段传参，后续后端接入 MQTT 时无需改动本模块。
 */
export const agentApi = {
  /** 开始扫描：POST /agent/command/startScan */
  async startScan(payload: ScanCommandPayload): Promise<string> {
    const raw = await http.post<ApiEnvelope<null>>('/agent/command/startScan', payload)
    unwrapResult(raw)
    return raw.message || '扫描命令已提交'
  },

  /** 停止扫描：GET /agent/command/stopScan */
  async stopScan(scanId: string): Promise<string> {
    const raw = await http.get<ApiEnvelope<null>>('/agent/command/stopScan', { scanId })
    unwrapResult(raw)
    return raw.message || '停止扫描命令已提交'
  },

  /** 连接蓝牙设备：POST /agent/device/connectDevice */
  async connectDevice(payload: ConnectDevicePayload): Promise<string> {
    const raw = await http.post<ApiEnvelope<null>>('/agent/device/connectDevice', payload)
    unwrapResult(raw)
    return raw.message || '连接命令已提交'
  },

  /** 断开蓝牙设备：GET /agent/device/disconnectDevice */
  async disconnectDevice(deviceId: string): Promise<string> {
    const raw = await http.get<ApiEnvelope<null>>('/agent/device/disconnectDevice', { deviceId })
    unwrapResult(raw)
    return raw.message || '断开命令已提交'
  },

  /** 读取特征值：POST /agent/command/readCharacteristic */
  async readCharacteristic(payload: ReadCharacteristicPayload): Promise<string> {
    const raw = await http.post<ApiEnvelope<null>>('/agent/command/readCharacteristic', payload)
    unwrapResult(raw)
    return raw.message || '读取命令已提交'
  },

  /** 写入特征值：POST /agent/command/writeCharacteristic */
  async writeCharacteristic(payload: WriteCharacteristicPayload): Promise<string> {
    const raw = await http.post<ApiEnvelope<null>>('/agent/command/writeCharacteristic', payload)
    unwrapResult(raw)
    return raw.message || '写入命令已提交'
  },

  /** 开启通知：POST /agent/command/enableNotification */
  async enableNotification(payload: NotifyPayload): Promise<string> {
    const raw = await http.post<ApiEnvelope<null>>('/agent/command/enableNotification', payload)
    unwrapResult(raw)
    return raw.message || '开启通知命令已提交'
  },

  /** 关闭通知：POST /agent/command/disableNotification */
  async disableNotification(payload: NotifyPayload): Promise<string> {
    const raw = await http.post<ApiEnvelope<null>>('/agent/command/disableNotification', payload)
    unwrapResult(raw)
    return raw.message || '关闭通知命令已提交'
  },
}
