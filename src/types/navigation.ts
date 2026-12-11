/** 导航项统一描述，PC 侧边栏与手机底部标签共用同一份配置 */
export interface NavItem {
  /** 路由名称，同时作为 active 判断依据 */
  key: string
  /** 路由地址 */
  path: string
  /** 显示标题 */
  title: string
  /** Element Plus 图标组件名 */
  icon: string
  /** 拓展功能九宫格中的说明文字 */
  description?: string
}
