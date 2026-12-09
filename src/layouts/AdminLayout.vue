<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import { useResponsive } from '@/composables/useResponsive'

const { isMobile } = useResponsive()
const route = useRoute()
const mobileMenuVisible = ref(false)

// 点击抽屉里的菜单完成跳转后自动收起导航
watch(
  () => route.path,
  () => {
    mobileMenuVisible.value = false
  },
)

// 横竖屏切换回桌面宽度时，抽屉也应关闭
watch(isMobile, (value) => {
  if (!value) mobileMenuVisible.value = false
})
</script>

<template>
  <div class="app-shell">
    <AppSidebar v-if="!isMobile" />
    <el-drawer
      v-else
      v-model="mobileMenuVisible"
      title="导航菜单"
      direction="ltr"
      size="min(82vw, 300px)"
      class="mobile-nav-drawer"
    >
      <AppSidebar />
    </el-drawer>

    <div class="app-main">
      <AppHeader @toggle-menu="mobileMenuVisible = true" />
      <main class="page-container">
        <RouterView />
      </main>
    </div>
  </div>
</template>
