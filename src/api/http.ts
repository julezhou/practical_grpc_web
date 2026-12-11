import appConfig from '@/config'
import type { ApiEnvelope, PageEnvelope, QueryValue } from '@/types/api'
import { useRequestLog } from '@/composables/useRequestLog'

/** 统一 API 异常：携带业务码或 HTTP 状态码，便于界面区分提示 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code = 0,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const { addLog } = useRequestLog()

/**
 * 把查询参数序列化为 Spring MVC 可绑定的 URL 参数。
 *
 * 示例：
 * { pageNum: 1, isAutoConnect: true }
 *   -> pageNum=1&isAutoConnect=true
 *
 * { bleDeviceUuidList: [{ uuid: '0002', deviceId: '2131270558720696322', uuidType: 'service' }] }
 *   -> bleDeviceUuidList[0].uuid=0002
 *   -> bleDeviceUuidList[0].deviceId=2131270558720696322
 *   -> bleDeviceUuidList[0].uuidType=service
 *
 * null / undefined 的参数会被直接跳过（例如“全部”筛选时不传 isAutoConnect）。
 * Long 型 ID 以字符串拼进查询串，精度与 JSON 响应保持一致。
 *
 * 之所以要手写展开，是因为后端 update 接口用 GET 直接接收 BleDeviceDetailBo，
 * 其中的 UUID 子列表必须以索引形式传入才能被 Spring 正确绑定。
 */
function appendQueryParam(key: string, value: QueryValue, parts: string[]): void {
  if (value === null || value === undefined) return

  if (Array.isArray(value)) {
    value.forEach((item, index) => appendQueryParam(`${key}[${index}]`, item, parts))
    return
  }

  if (typeof value === 'object') {
    Object.entries(value).forEach(([childKey, childValue]) => {
      appendQueryParam(`${key}.${childKey}`, childValue, parts)
    })
    return
  }

  parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
}

export function serializeQuery(params?: Record<string, QueryValue>): string {
  if (!params) return ''
  const parts: string[] = []
  Object.entries(params).forEach(([key, value]) => appendQueryParam(key, value, parts))
  return parts.join('&')
}

/** 拼接接口完整地址：/api + 控制器路径 + 查询串 */
export function buildUrl(path: string, params?: object): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  // 调用方传入的是具体 BO 对应的 TS 类型，这里统一收敛为可序列化字典
  const query = serializeQuery(params as Record<string, QueryValue> | undefined)
  return `${appConfig.apiBaseUrl}${normalizedPath}${query ? `?${query}` : ''}`
}

interface RequestOptions {
  method?: 'GET' | 'POST'
  params?: object
  body?: unknown
}

/**
 * 发起 HTTP 请求。
 *
 * 这里只做三件事：超时控制、HTTP 状态检查、请求日志。
 * 业务信封（R / PageVo）的解包交给 unwrapResult / unwrapPage，保证 API 层职责单一。
 */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const url = buildUrl(path, options.params)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), appConfig.timeout)
  const startedAt = performance.now()

  try {
    const response = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })

    if (!response.ok) {
      throw new ApiError(`请求失败（HTTP ${response.status}）`, response.status)
    }

    const text = await response.text()
    // 走安全解析，防止 Long 型 ID 在 JSON.parse 阶段丢精度
    const payload = text ? parseJsonSafely(text) : null
    addLog({
      method,
      url,
      status: 'success',
      code: response.status,
      durationMs: Math.round(performance.now() - startedAt),
      message: '请求成功',
    })
    return payload as T
  } catch (error) {
    const apiError =
      error instanceof ApiError
        ? error
        : new ApiError(
            error instanceof DOMException && error.name === 'AbortError'
              ? `请求超时（${appConfig.timeout}ms）`
              : error instanceof Error
                ? error.message
                : '网络异常',
            0,
          )

    addLog({
      method,
      url,
      status: 'error',
      code: apiError.code,
      durationMs: Math.round(performance.now() - startedAt),
      message: apiError.message,
    })
    throw apiError
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 解包 Java 的 R<T>。
 * code 为 200 时返回 data；code 缺失时按成功处理，兼容后端只返回 data 的情况。
 */
export function unwrapResult<T>(raw: ApiEnvelope<T> | null | undefined): T {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError('后端返回数据格式异常')
  }

  if (raw.code !== null && raw.code !== undefined && Number(raw.code) !== 200) {
    throw new ApiError(raw.message || '业务处理失败', Number(raw.code))
  }

  return raw.data as T
}

/**
 * 安全解析后端 JSON：先把超长整数加上引号，再交给 JSON.parse。
 *
 * 为什么需要：Java 的 Long（雪花 ID）可达 19 位，超过 JS 的 Number.MAX_SAFE_INTEGER。
 * 若后端按 JSON 数字输出，JSON.parse 会立刻丢精度（例如 ...6322 变成 ...6400），
 * 后续编辑 / 删除就会打到错误的记录上。
 *
 * 规则：只给「未加引号、且整数位数 ≥ 16 位」的数字加引号。
 * - 正常业务数字（pageNum、code、total 等）位数远小于 16，不受影响；
 * - 后端已把 Long 序列化为字符串时（"id":"213..."），数字在引号内，本正则不会命中；
 * - 因此该函数既兼容新后端，也能在旧后端未升级时兜底。
 */
function parseJsonSafely(text: string): unknown {
  // 只匹配“: / [ / 空白”后的超长整数，且后面紧跟 , } ] 或空白
  const guarded = text.replace(/([:\s[])(-?\d{16,})(?=[,\s}\]])/g, '$1"$2"')
  return JSON.parse(guarded)
}

/** 解包 Java 的 PageVo<T>，返回总数与列表 */
export function unwrapPage<T>(raw: PageEnvelope<T> | null | undefined): {
  total: number
  items: T[]
} {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError('后端返回分页数据格式异常')
  }

  if (raw.code !== null && raw.code !== undefined && Number(raw.code) !== 200) {
    throw new ApiError(raw.message || '分页查询失败', Number(raw.code))
  }

  return {
    // total 是 Java Long，后端已序列化为字符串，这里用 Number 归一化为数值
    total: Number(raw.total) || 0,
    items: Array.isArray(raw.data) ? raw.data : [],
  }
}

/** 对外暴露 GET/POST 语义化方法，API 模块不直接依赖 fetch */
export const http = {
  get<T>(path: string, params?: object): Promise<T> {
    return request<T>(path, { method: 'GET', params })
  },
  post<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, { method: 'POST', body })
  },
}
