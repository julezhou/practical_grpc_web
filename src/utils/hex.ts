/** 把任意输入规范化为以空格分隔的大写 HEX 字符串。 */
export function normalizeHex(input: string): string {
  const clean = input
    .replace(/0x/gi, '')
    .replace(/[^0-9a-f]/gi, '')
    .toUpperCase()
  return clean.match(/.{1,2}/g)?.join(' ') ?? ''
}

/** 统计 HEX 字符串的字节数，非法字符会被忽略。 */
export function hexByteLength(input: string): number {
  return normalizeHex(input).replaceAll(' ', '').length / 2
}

/** 把 HEX 字符串转换为可读 ASCII，非可打印字符显示为点。 */
export function hexToAscii(input: string): string {
  const clean = normalizeHex(input).replaceAll(' ', '')
  const bytes = clean.match(/.{2}/g) ?? []
  return bytes
    .map((item) => {
      const code = parseInt(item, 16)
      return code >= 32 && code <= 126 ? String.fromCharCode(code) : '.'
    })
    .join('')
}
