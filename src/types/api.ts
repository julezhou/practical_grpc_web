/**
 * HTTP 通用类型定义。
 *
 * Java 后端有两种响应包装：
 * 1. R<T>：{ code, message, data }，用于单对象、列表和布尔结果；
 * 2. PageVo<T>：{ total, data }，code/message 可为空，用于分页结果。
 * 这里只描述结构，具体解包逻辑集中在 api/http.ts。
 */
export interface ApiEnvelope<T> {
  /** 业务状态码，200 表示成功；分页接口可能不返回该字段 */
  code?: number | null
  /** 后端提示信息 */
  message?: string | null
  /** 业务数据 */
  data?: T | null
}

/** 分页响应结构，对应 Java 的 PageVo<T> */
export interface PageEnvelope<T> {
  code?: number | null
  message?: string | null
  /**
   * 总记录数。
   * 后端字段类型是 Long，会序列化为字符串，因此这里同时接受 number 与 string；
   * 解包时统一用 Number() 归一化。
   */
  total?: number | string | null
  /** 当前页数据 */
  data?: T[] | null
}

/** GET 查询参数允许的基础类型；对象和数组由序列化工具展开 */
export type QueryLeaf = string | number | boolean | null | undefined
export type QueryValue = QueryLeaf | QueryValue[] | { [key: string]: QueryValue }
