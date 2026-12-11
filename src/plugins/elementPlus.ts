import type { App } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'

/**
 * UI 组件统一注册入口。
 *
 * 使用 Element Plus 全量注册，牺牲少量包体积换取各页面零样板代码；
 * 图标也一次性注册，页面通过 <el-icon><component :is="icon" /></el-icon> 直接使用。
 */
export function registerElementPlus(app: App): void {
  app.use(ElementPlus, { locale: zhCn })

  Object.entries(ElementPlusIconsVue).forEach(([name, component]) => {
    app.component(name, component)
  })
}
