/**
 * 前端展示字典。
 *
 * 后端把 uuidType 当作普通字符串存储，没有固定枚举。
 * 这里提供常用建议值，仅用于下拉框和中文展示，不会限制用户输入。
 */
export const UUID_TYPE_PRESETS = [
  { value: 'service', label: '服务 UUID' },
  { value: 'characteristic', label: '特征值 UUID' },
  { value: 'read', label: '读取 UUID' },
  { value: 'write', label: '写入 UUID' },
  { value: 'notify', label: '通知 UUID' },
  { value: 'indicate', label: '指示 UUID' },
] as const

/** 将后端 uuidType 转成中文标签；未知值原样显示 */
export function uuidTypeLabel(value: string | null | undefined): string {
  if (!value) return '未分类'
  return UUID_TYPE_PRESETS.find((item) => item.value === value)?.label ?? value
}

/** 自动连接开关的中文展示 */
export function autoConnectLabel(value: boolean | null | undefined): string {
  if (value === null || value === undefined) return '未知'
  return value ? '自动连接' : '手动连接'
}
