/**
 * Agent 命令请求类型，严格对应 Java 的 Agent BO。
 *
 * 注意：当前 Java 控制器只记录日志并返回成功，尚未把命令转换成
 * protobuf 经 MQTT 下发。这里仍按真实 BO 字段建模，便于后续后端补齐后
 * 前端无需改字段。
 */

/** /agent/command/startScan，对应 AgScanCommandBo */
export interface ScanCommandPayload {
  state?: string
  durationSeconds: number
  serviceUuids: string[]
  namePrefix?: string
  allowDuplicates?: boolean
  adapterId?: string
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
