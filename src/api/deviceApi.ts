import { http, unwrapPage, unwrapResult } from './http'
import type { ApiEnvelope, PageEnvelope } from '@/types/api'
import type {
  BleDeviceCreatePayload,
  BleDeviceDetailVo,
  BleDeviceListQuery,
  BleDevicePageQuery,
  BleDeviceUpdatePayload,
  BleDeviceVo,
} from '@/types/device'

/**
 * 预设设备 API 封装。
 *
 * 该模块是界面与 BleDeviceController 之间的唯一通道，操作对象是台账中的“预设设备”，
 * 而非扫描发现的“蓝牙设备”。
 * 页面不关心 URL、信封结构和查询参数序列化，只调用语义化方法。
 */
export const deviceApi = {
  /** 分页查询预设设备：GET /bleDevice/selectPage */
  async selectPage(query: BleDevicePageQuery): Promise<{ total: number; items: BleDeviceVo[] }> {
    const raw = await http.get<PageEnvelope<BleDeviceVo>>('/bleDevice/selectPage', query)
    return unwrapPage(raw)
  },

  /** 查询全部匹配预设设备：GET /bleDevice/selectList */
  async selectList(query: BleDeviceListQuery = {}): Promise<BleDeviceVo[]> {
    const raw = await http.get<ApiEnvelope<BleDeviceVo[]>>('/bleDevice/selectList', query)
    return unwrapResult(raw)
  },

  /** 查询预设设备详情（含 UUID 列表）：GET /bleDevice/selectById */
  async selectById(id: string): Promise<BleDeviceDetailVo | null> {
    const raw = await http.get<ApiEnvelope<BleDeviceDetailVo | null>>('/bleDevice/selectById', {
      id,
    })
    return unwrapResult(raw)
  },

  /**
   * 新增预设设备（主表 + UUID 列表）：GET /bleDevice/insert。
   *
   * 后端会把数据库生成的主键回填到每个 UUID 行的 device_id，
   * 所以这里可以一次性提交完整配置，不再需要“先建预设设备再补 UUID”。
   * 与 update 共用 BleDeviceDetailBo，UUID 列表由 http 层按索引展开为查询参数。
   */
  async insert(payload: BleDeviceCreatePayload): Promise<boolean> {
    const raw = await http.get<ApiEnvelope<boolean>>('/bleDevice/insert', payload)
    return unwrapResult(raw)
  },

  /**
   * 覆盖式保存预设设备与 UUID：GET /bleDevice/update。
   *
   * 后端变更：id 为 Long（前端用 string 传递，避免精度丢失）且不能为空
   * （为空直接返回 false），MAC 改为选填；
   * UUID 列表仍按索引展开为 bleDeviceUuidList[0].uuid 等查询参数，
   * 后端删除旧 UUID 后整批插入，并用该 id 覆盖每行的 device_id。
   */
  async update(payload: BleDeviceUpdatePayload): Promise<boolean> {
    const raw = await http.get<ApiEnvelope<boolean>>('/bleDevice/update', payload)
    return unwrapResult(raw)
  },

  /** 删除预设设备：GET /bleDevice/delete（id 为 Long，按字符串传递） */
  async delete(id: string): Promise<boolean> {
    const raw = await http.get<ApiEnvelope<boolean>>('/bleDevice/delete', { id })
    return unwrapResult(raw)
  },
}
