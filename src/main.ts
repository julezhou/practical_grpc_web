import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { registerElementPlus } from './plugins/elementPlus'

// 样式按“重置 -> 变量 -> 全局布局”的顺序引入，后者可覆盖前者
import './styles/reset.css'
import './styles/variables.css'
import './styles/index.css'

const app = createApp(App)

// UI 组件与图标集中注册，页面模板无需重复 import
registerElementPlus(app)

// 路由必须在挂载前注册，否则首屏 <router-view> 无法解析
app.use(router)
app.mount('#app')
