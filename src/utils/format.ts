/** 展示格式化工具：只负责把后端原始值转成中文可读文本 */

/**
 * 格式化后端返回的时间字符串。
 * Java Date 经 Jackson 序列化后通常是 ISO-8601，例如 2026-12-11T10:12:30.000+00:00。
 */
export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)

  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

/** 布尔值转中文，空值统一显示“未知” */
export function formatBoolean(value: boolean | null | undefined): string {
  if (value === null || value === undefined) return '未知'
  return value ? '是' : '否'
}

/** 空字符串转占位符，避免表格出现空白单元格 */
export function formatText(value: string | null | undefined, placeholder = '—'): string {
  return value === null || value === undefined || value === '' ? placeholder : value
}
