import { computed, onMounted, onUnmounted, ref } from 'vue'

export function useResponsive() {
  const width = ref(typeof window === 'undefined' ? 1024 : window.innerWidth)

  const updateWidth = () => {
    width.value = window.innerWidth
  }

  onMounted(() => window.addEventListener('resize', updateWidth, { passive: true }))
  onUnmounted(() => window.removeEventListener('resize', updateWidth))

  return {
    width,
    isMobile: computed(() => width.value < 768),
    isTablet: computed(() => width.value >= 768 && width.value < 1024),
    isDesktop: computed(() => width.value >= 1024),
    isLargeDesktop: computed(() => width.value >= 1600),
  }
}
