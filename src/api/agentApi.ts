import { http, unwrapResult } from './http'
import type { ApiEnvelope } from '@/types/api'
import type {
  AgAgentVo,
  AgCommandRecordVo,
  CommandResult,
  ConnectDevicePayload,
  NotifyPayload,
  ReadCharacteristicPayload,
  ScanCommandPayload,
  StartScanResult,
  WriteCharacteristicPayload,
} from '@/types/agent'

/**
 * Agent 命令 API：对应 AgentCommandController 与 AgentDeviceController。
 *
 * 命令的操作对象是「蓝牙设备」（Agent 扫描发现的真实周边设备），
 * 与 BleDeviceController 管理的「预设设备」台账是两个不同概念。
 *
 * 链路已完整实现：后端把命令转换为 protobuf 经 MQTT 下发 Python Agent，
 * 返回 commandId（扫描另含 scanId），执行进度与结果经原生 WebSocket events 通道实时回推。
 */
export const agentApi = {
  /**
   * 开始扫描：POST /agent/command/startScan
   * 返回 commandId 与 scanId，scanId 用于 stopScan 与后续扫描事件关联。
   */
  async startScan(payload: ScanCommandPayload): Promise<StartScanResult> {
    const raw = await http.post<ApiEnvelope<StartScanResult>>('/agent/command/startScan', payload)
    return unwrapResult(raw)
  },

  /** 停止扫描：GET /agent/command/stopScan，返回 commandId */
  async stopScan(scanId: string): Promise<CommandResult> {
    const raw = await http.get<ApiEnvelope<CommandResult>>('/agent/command/stopScan', { scanId })
    return unwrapResult(raw)
  },

  /** 连接蓝牙设备：POST /agent/device/connectDevice，返回 commandId */
  async connectDevice(payload: ConnectDevicePayload): Promise<CommandResult> {
    const raw = await http.post<ApiEnvelope<CommandResult>>('/agent/device/connectDevice', payload)
    return unwrapResult(raw)
  },

  /** 断开蓝牙设备：GET /agent/device/disconnectDevice，返回 commandId */
  async disconnectDevice(deviceId: string): Promise<CommandResult> {
    const raw = await http.get<ApiEnvelope<CommandResult>>('/agent/device/disconnectDevice', {
      deviceId,
    })
    return unwrapResult(raw)
  },

  /** 读取特征值：POST /agent/command/readCharacteristic，返回 commandId */
  async readCharacteristic(payload: ReadCharacteristicPayload): Promise<CommandResult> {
    const raw = await http.post<ApiEnvelope<CommandResult>>(
      '/agent/command/readCharacteristic',
      payload,
    )
    return unwrapResult(raw)
  },

  /** 写入特征值：POST /agent/command/writeCharacteristic，返回 commandId */
  async writeCharacteristic(payload: WriteCharacteristicPayload): Promise<CommandResult> {
    const raw = await http.post<ApiEnvelope<CommandResult>>(
      '/agent/command/writeCharacteristic',
      payload,
    )
    return unwrapResult(raw)
  },

  /** 开启通知：POST /agent/command/enableNotification，返回 commandId */
  async enableNotification(payload: NotifyPayload): Promise<CommandResult> {
    const raw = await http.post<ApiEnvelope<CommandResult>>(
      '/agent/command/enableNotification',
      payload,
    )
    return unwrapResult(raw)
  },

  /** 关闭通知：POST /agent/command/disableNotification，返回 commandId */
  async disableNotification(payload: NotifyPayload): Promise<CommandResult> {
    const raw = await http.post<ApiEnvelope<CommandResult>>(
      '/agent/command/disableNotification',
      payload,
    )
    return unwrapResult(raw)
  },
}

/**
 * Agent 信息查询 API：对应 AgentInfoController。
 * 数据来自 Java 内存（会话注册表 / 命令跟踪器），随 Python Agent 握手与心跳实时更新。
 */
export const agentInfoApi = {
  /** 查询 Agent 会话列表：GET /agent/info/selectList */
  async selectList(onlineOnly = false): Promise<AgAgentVo[]> {
    const raw = await http.get<ApiEnvelope<AgAgentVo[]>>('/agent/info/selectList', {
      onlineOnly,
    })
    return unwrapResult(raw)
  },

  /** 查询最近的命令执行记录：GET /agent/info/commandList */
  async commandList(limit = 50): Promise<AgCommandRecordVo[]> {
    const raw = await http.get<ApiEnvelope<AgCommandRecordVo[]>>('/agent/info/commandList', {
      limit,
    })
    return unwrapResult(raw)
  },
}
