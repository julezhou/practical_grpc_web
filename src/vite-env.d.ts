/// <reference types="vite/client" />

// 让编辑器在 project references 模式下也能解析 .vue 模块，
// 避免出现 “Cannot find module '@/views/xxx.vue'” 的误报。
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
