import { ref } from 'vue'

/** 与 CSS 断点 768px 保持一致的响应式状态 */
const MOBILE_BREAKPOINT = 768

const isMobile = ref(typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT)

if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    isMobile.value = window.innerWidth <= MOBILE_BREAKPOINT
  })
}

/**
 * 组件需要按屏幕尺寸切换布局时读取该状态。
 * 简单样式优先用 CSS 媒体查询，只有 JS 必须知道尺寸时才使用它。
 */
export function useResponsive() {
  return { isMobile }
}
