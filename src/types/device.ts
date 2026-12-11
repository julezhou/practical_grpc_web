import type { QueryValue } from './api'

/**
 * 预设设备相关类型契约，严格对齐 practical_grpc_java 的 BO / VO。
 * 这些类型只描述台账中的“预设设备”，与扫描发现的“蓝牙设备”无关。
 *
 * 重要：预设设备主键是 Java Long，由 MyBatis-Plus assign_id（雪花算法）生成，
 * 实际数值可达 19 位，超过 JavaScript 的 Number.MAX_SAFE_INTEGER（2^53-1）。
 * 若用 number 承接会在 JSON.parse 时丢精度，因此：
 * - 后端 JacksonLongSupport 把所有 Long 序列化为字符串；
 * - 前端 id / deviceId 一律用 string 承接，不再做 Number(id) 之类的数值转换。
 * 排序、比较、Map 键都按字符串处理即可；分页 total 是计数，仍归一化为 number。
 *
 * 后端时间字段是 java.util.Date，Jackson 默认输出 ISO-8601 字符串，用 string 承接。
 */

/**
 * 预设设备列表项，对应 Java BleDeviceVo。
 * id 对应 Long，JSON 中为字符串。
 */
export interface BleDeviceVo {
  id: string
  deviceName: string
  deviceMac: string | null
  isAutoConnect: boolean
  deviceDescription: string | null
  createTime: string | null
  updateTime: string | null
}

/** UUID 列表项，对应 Java BleDeviceUuidVo（deviceId 为 Long，JSON 中为字符串） */
export interface BleDeviceUuidVo {
  uuid: string
  deviceId: string
  uuidType: string
  uuidDescription: string | null
}

/** 预设设备详情，对应 Java BleDeviceDetailVo：设备主表 + UUID 子表 */
export interface BleDeviceDetailVo extends BleDeviceVo {
  bleDeviceUuidList: BleDeviceUuidVo[]
}

/** /bleDevice/selectPage 的查询参数，对应 BleDevicePageBo */
export interface BleDevicePageQuery {
  pageNum: number
  pageSize: number
  deviceName?: string
  deviceMac?: string
  /** 不传或传 null 表示不过滤；true/false 分别过滤自动连接开关 */
  isAutoConnect?: boolean | null
}

/** /bleDevice/selectList 的查询参数，对应 BleDeviceBo */
export interface BleDeviceListQuery {
  deviceName?: string
  deviceMac?: string
  isAutoConnect?: boolean | null
}

/**
 * UUID 写回参数，对应 BleDeviceUuidBo。
 *
 * deviceId 设为可选（Long → string）：后端 add / update 都会用预设设备主键覆盖该字段
 * （见 BleDeviceService 中的 uuidList.forEach(uuid -> setDeviceId(...))），
 * 前端只需保证 uuid 与 uuidType 有值，无需关心归属关系。
 */
export interface BleDeviceUuidUpdatePayload {
  uuid: string
  deviceId?: string | null
  uuidType: string
  uuidDescription?: string | null
}

/**
 * /bleDevice/update 的写入参数，对应 BleDeviceDetailBo。
 *
 * 后端变更要点：
 * - id 为 Long（前端用 string 承接），且为空时接口直接返回 false；
 * - deviceMac 已去掉 @NotBlank，可作为选填项（例如尚未连接蓝牙设备、MAC 未回填时）；
 * - @NotBlank 移到 bleDeviceUuidList，提交时必须携带 UUID 列表，
 *   后端会先删除旧 UUID 再整批插入当前列表。
 */
export interface BleDeviceUpdatePayload {
  id: string
  deviceName: string
  deviceMac?: string | null
  isAutoConnect: boolean
  deviceDescription?: string | null
  bleDeviceUuidList: BleDeviceUuidUpdatePayload[]
}

/**
 * /bleDevice/insert 的新增参数，同样对应 BleDeviceDetailBo。
 *
 * 与 update 的唯一区别是不传 id（由数据库生成）。后端会把生成的主键回填到
 * UUID 子表，因此新增时可以一次性提交完整的预设设备 + UUID 配置。
 */
export type BleDeviceCreatePayload = Omit<BleDeviceUpdatePayload, 'id'>

/**
 * 预设设备接口使用的查询参数联合类型。
 * 仅用于约束 api 层函数调用，不参与后端序列化。
 */
export type DeviceQuery = BleDevicePageQuery | BleDeviceListQuery | Record<string, QueryValue>
