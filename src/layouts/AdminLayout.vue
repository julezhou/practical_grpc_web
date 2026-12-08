<script setup lang="ts">
import { ref } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import { useResponsive } from '@/composables/useResponsive'

const { isMobile } = useResponsive()
const mobileMenuVisible = ref(false)
</script>

<template>
  <div class="app-shell">
    <AppSidebar v-if="!isMobile" />
    <el-drawer
      v-else
      v-model="mobileMenuVisible"
      title="导航菜单"
      direction="ltr"
      size=" min(82vw, 300px)"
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
