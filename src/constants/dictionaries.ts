/**
 * 前端展示字典。
 *
 * 后端把 uuidType 当作普通字符串存储，没有固定枚举。
 * 这里提供约定语义的建议值，仅用于下拉框和中文展示，不会限制用户输入。
 *
 * 四种核心用途（用户约定的语义契约）：
 * - service      服务 UUID：用于扫描过滤设备、mac + service 精准定位、连接校验；
 * - read         读取 UUID：接收蓝牙设备发送的数据（读取/订阅通知）；
 * - write        写入 UUID：向蓝牙设备发送数据；
 * - characteristic 通用特征值 UUID（兼容旧配置，无专属语义）。
 */
export const UUID_TYPE_PRESETS = [
  { value: 'service', label: '服务 UUID（扫描/定位）' },
  { value: 'read', label: '读取 UUID（接收数据）' },
  { value: 'write', label: '写入 UUID（发送数据）' },
  { value: 'characteristic', label: '特征值 UUID' },
  { value: 'notify', label: '通知 UUID' },
  { value: 'indicate', label: '指示 UUID' },
] as const

/** 将后端 uuidType 转成中文标签；未知值原样显示 */
export function uuidTypeLabel(value: string | null | undefined): string {
  if (!value) return '未分类'
  return UUID_TYPE_PRESETS.find((item) => item.value === value)?.label ?? value
}

/**
 * 从 UUID 列表中提取指定类型的 UUID 值。
 * 用于扫描过滤（service）与 GATT 收发（read/write）。
 */
export function extractUuidByType(
  list: Array<{ uuid: string; uuidType: string }>,
  type: string,
): string[] {
  return list
    .filter((item) => item.uuidType === type && item.uuid.trim())
    .map((item) => item.uuid.trim())
}

/** 自动连接开关的中文展示 */
export function autoConnectLabel(value: boolean | null | undefined): string {
  if (value === null || value === undefined) return '未知'
  return value ? '自动连接' : '手动连接'
}
