import type { NavItem } from '@/types/navigation'

/**
 * 一级导航：固定 5 项，PC 侧边栏与手机底部标签都读取这里。
 * 新增页面时不要直接改导航组件，而应在这里登记，保证两端一致。
 */
export const PRIMARY_NAV: NavItem[] = [
  {
    key: 'dashboard',
    path: '/dashboard',
    title: '工作台',
    icon: 'House',
  },
  {
    key: 'bluetooth-scan',
    path: '/bluetooth-scan',
    title: '蓝牙扫描',
    icon: 'Monitor',
  },
  {
    key: 'management',
    path: '/management',
    title: '设备管理',
    icon: 'Setting',
  },
  {
    key: 'communication',
    path: '/communication',
    title: '通信控制',
    icon: 'Connection',
  },
  {
    key: 'extensions',
    path: '/extensions',
    title: '拓展功能',
    icon: 'Grid',
  },
]

/**
 * 拓展功能九宫格：固定 9 个二级入口。
 * 这些页面在信息架构上都属于“拓展功能”，不占用一级导航。
 */
export const EXTENSION_NAV: NavItem[] = [
  {
    key: 'uuid-query',
    path: '/extensions/uuid-query',
    title: 'UUID 查询',
    icon: 'Search',
    description: '按预设设备与类型查询单条 UUID 配置',
  },
  {
    key: 'api-map',
    path: '/extensions/api-map',
    title: '接口映射',
    icon: 'Link',
    description: '查看前端调用与 Java 控制器的对应关系',
  },
  {
    key: 'architecture',
    path: '/extensions/architecture',
    title: '架构设计',
    icon: 'Document',
    description: '理解 Web、Java、Agent 的分层与数据流',
  },
  {
    key: 'event-log',
    path: '/extensions/event-log',
    title: '事件日志',
    icon: 'DataLine',
    description: '查看原生 WebSocket JSON 帧实时收发记录',
  },
  {
    key: 'hex-tool',
    path: '/extensions/hex-tool',
    title: 'HEX 工具',
    icon: 'Odometer',
    description: '十六进制字符串与字节数组互转',
  },
  {
    key: 'env-config',
    path: '/extensions/env-config',
    title: '环境配置',
    icon: 'Setting',
    description: '查看当前 API 基地址与 WebSocket 地址',
  },
  {
    key: 'request-log',
    path: '/extensions/request-log',
    title: '请求记录',
    icon: 'List',
    description: '回顾最近一次 HTTP 请求的状态与耗时',
  },
  {
    key: 'dictionary',
    path: '/extensions/dictionary',
    title: '字段字典',
    icon: 'Reading',
    description: '查看名词定义、预设设备字段与 UUID 类型释义',
  },
  {
    key: 'about',
    path: '/extensions/about',
    title: '关于项目',
    icon: 'InfoFilled',
    description: '技术栈、目录结构与重构说明',
  },
]

/** 根据一级导航 key 取标题，供布局标题栏复用 */
export function primaryTitle(key: string): string {
  return PRIMARY_NAV.find((item) => item.key === key)?.title ?? '控制台'
}

/** 判断当前路由是否属于拓展功能分组 */
export function isExtensionPath(path: string): boolean {
  return EXTENSION_NAV.some((item) => item.path === path) || path === '/extensions'
}
