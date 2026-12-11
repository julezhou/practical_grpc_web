import { http, unwrapResult } from './http'
import type { ApiEnvelope } from '@/types/api'
import type { BleDeviceUuidVo } from '@/types/device'

/** 预设设备 UUID API：对应 BleDeviceUuidController */
export const uuidApi = {
  /**
   * 按预设设备 ID 与 UUID 类型查询单条配置。
   *
   * deviceId 对应 Java Long，前端按字符串传递以保留精度；
   * 后端底层使用 selectJoinOne，若同一预设设备+类型存在多条记录会抛异常；
   * 界面层应提示用户保证组合唯一。
   */
  async selectByDeviceAndType(deviceId: string, uuidType: string): Promise<BleDeviceUuidVo | null> {
    const raw = await http.get<ApiEnvelope<BleDeviceUuidVo | null>>(
      '/bleDeviceUuid/selectByDeviceAndType',
      { deviceId, uuidType },
    )
    return unwrapResult(raw)
  },
}
