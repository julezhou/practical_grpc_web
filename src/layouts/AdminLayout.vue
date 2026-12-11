<template>
  <div class="app-shell">
    <!-- PC：左侧固定五项导航 -->
    <AppSidebar :nav-key="activeNavKey" />

    <div class="app-main">
      <!-- 顶栏显示当前二级页面标题，二级页面仍归属一级导航 -->
      <header class="app-topbar">
        <div>
          <div class="topbar-title">{{ currentTitle }}</div>
          <div class="topbar-subtitle">蓝牙代理控制台 · {{ environmentLabel }}</div>
        </div>
        <el-tag size="small" type="info" effect="plain">{{ appConfig.apiBaseUrl }}</el-tag>
      </header>

      <!-- 页面内容区，手机端预留底部标签栏空间 -->
      <main class="app-content">
        <RouterView />
      </main>
    </div>

    <!-- 手机：底部固定五项导航 -->
    <MobileTabBar :nav-key="activeNavKey" />

    <!-- 全局悬浮实时事件面板：任意页面可见，支持透明度调节与拖动 -->
    <FloatingEventPanel />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppSidebar from '@/components/AppSidebar.vue'
import MobileTabBar from '@/components/MobileTabBar.vue'
import FloatingEventPanel from '@/components/FloatingEventPanel.vue'
import appConfig from '@/config'

const route = useRoute()

/** 一级导航高亮 key：二级页面的 meta.navKey 会显式指向 extensions */
const activeNavKey = computed(() => String(route.meta.navKey ?? 'dashboard'))

/** 顶栏标题优先显示页面自身标题 */
const currentTitle = computed(() => String(route.meta.title ?? '控制台'))

/** 环境标签，便于区分开发/生产接口 */
const environmentLabel = computed(() => (appConfig.env === 'production' ? '生产环境' : '开发环境'))
</script>
