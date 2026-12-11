<template>
  <!-- PC 端一级导航：只渲染固定的 5 个入口 -->
  <aside class="app-sidebar">
    <div class="sidebar-brand">
      <el-icon><Connection /></el-icon>
      <span>蓝牙代理控制台</span>
    </div>

    <nav class="sidebar-nav">
      <RouterLink
        v-for="item in PRIMARY_NAV"
        :key="item.key"
        :to="item.path"
        class="sidebar-item"
        :class="{ 'is-active': item.key === navKey }"
      >
        <el-icon><component :is="item.icon" /></el-icon>
        <span>{{ item.title }}</span>
      </RouterLink>
    </nav>

    <div class="sidebar-footer">
      Web → Java → MQTT → Python Agent
      <br />
      当前版本 v2.0
    </div>
  </aside>
</template>

<script setup lang="ts">
import { PRIMARY_NAV } from '@/constants/navigation'

/** 由布局层传入当前高亮的一级导航 key */
defineProps<{ navKey: string }>()
</script>
