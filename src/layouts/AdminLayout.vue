<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import MobileTabBar from '@/components/MobileTabBar.vue'
import { useResponsive } from '@/composables/useResponsive'

const { isMobile } = useResponsive()
</script>

<template>
  <div class="app-shell">
    <AppSidebar v-if="!isMobile" />
    <div class="app-main">
      <AppHeader />
      <main class="page-container">
        <RouterView />
      </main>
    </div>
    <MobileTabBar v-if="isMobile" />
  </div>
</template>
