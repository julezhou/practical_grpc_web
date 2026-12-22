/**
 * BLE MAC 地址标准化工具。
 *
 * Web 端连接目标可能来自手动输入、预设设备台账或蓝牙扫描事件，写法各异
 * （如 aabbccddeeff、AA-BB-CC-DD-EE-FF、AA:BB:CC:DD:EE:FF）；
 * Java 网关会把下发命令中的 MAC 统一成「大写冒号」格式，
 * 因此前端也必须按同一规则归一化，才能把实时事件精确关联到对应连接目标。
 */

/**
 * 把常见 MAC 写法统一为 AA:BB:CC:DD:EE:FF。
 *
 * @param value 原始输入（通常是 string）
 * @returns 标准化 MAC；不合法时返回 null
 */
export function normalizeMac(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const hex = value
    .trim()
    .replace(/^0x/i, '')
    .replace(/[\s:._-]/g, '')
    .toUpperCase()

  if (!/^[0-9A-F]{12}$/.test(hex)) return null
  return hex.match(/.{2}/g)?.join(':') ?? null
}

/**
 * 返回连接目标的归一化键：MAC 统一格式，非 MAC 标识仅去除首尾空白。
 *
 * @param value 设备标识（MAC 或其他 deviceId）
 * @returns 用于状态表查找与事件归因的键
 */
export function normalizeDeviceKey(value: unknown): string {
  const normalized = normalizeMac(value)
  if (normalized) return normalized
  return typeof value === 'string' ? value.trim() : ''
}
