/**
 * HEX 与字节数组互转工具。
 *
 * 典型用途：通信控制的“写入特征值”需要把用户输入的 HEX 字符串
 * 转成 Java byte[] 可接收的 JSON 数字数组，例如 "01 A3 FF" -> [1, 163, 255]。
 */

/** 清除常见分隔符与 0x 前缀，并统一转为大写 */
export function normalizeHex(input: string): string {
  return input
    .replace(/0x/gi, '')
    .replace(/[\s,，:：_-]/g, '')
    .toUpperCase()
}

/** 校验是否为合法 HEX 字符串：仅包含 0-9A-F 且长度为偶数 */
export function isValidHex(input: string): boolean {
  const hex = normalizeHex(input)
  return hex.length > 0 && hex.length % 2 === 0 && /^[0-9A-F]+$/.test(hex)
}

/** HEX 字符串转无符号字节数组；非法输入返回空数组 */
export function hexToBytes(input: string): number[] {
  if (!isValidHex(input)) return []
  const hex = normalizeHex(input)
  const bytes: number[] = []
  for (let index = 0; index < hex.length; index += 2) {
    bytes.push(Number.parseInt(hex.slice(index, index + 2), 16))
  }
  return bytes
}

/** 字节数组转带空格分隔的 HEX 字符串 */
export function bytesToHex(bytes: ArrayLike<number>): string {
  return Array.from(bytes)
    .map((byte) => (byte & 0xff).toString(16).padStart(2, '0').toUpperCase())
    .join(' ')
}

/** 把用户输入格式化为每两位一组，便于阅读 */
export function prettyHex(input: string): string {
  const hex = normalizeHex(input)
  return hex.match(/.{1,2}/g)?.join(' ') ?? ''
}
