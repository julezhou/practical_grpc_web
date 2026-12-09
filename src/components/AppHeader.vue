<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Refresh, Menu } from '@element-plus/icons-vue'
import { useAgentStore } from '@/composables/useAgentStore'

defineEmits<{ (event: 'toggle-menu'): void }>()

const route = useRoute()
const { state, refreshHealth } = useAgentStore()

const title = computed(() => String(route.meta.title ?? '工作台'))

const sourceLabel = computed(() => {
  if (state.dataSource === 'mock') return '演示数据'
  if (state.dataSource === 'live') return '实时网关'
  return '连接中'
})

const streamLabel = computed(() => {
  const labels: Record<string, string> = {
    connecting: '事件连接中',
    live: '实时事件',
    mock: '模拟事件',
    offline: '事件离线',
  }
  return labels[state.streamMode] ?? state.streamMode
})
</script>

<template>
  <header class="app-header">
    <el-button class="mobile-menu-button" text @click="$emit('toggle-menu')">
      <el-icon><Menu /></el-icon>
    </el-button>
    <strong class="brand">{{ title }}</strong>
    <span class="header-spacer" />
    <el-tag size="small" :type="state.dataSource === 'live' ? 'success' : 'warning'" effect="plain">
      {{ sourceLabel }}
    </el-tag>
    <el-tag size="small" type="info" effect="plain" class="hide-mobile">{{ streamLabel }}</el-tag>
    <el-tooltip content="刷新健康状态">
      <el-button text circle @click="refreshHealth">
        <el-icon><Refresh /></el-icon>
      </el-button>
    </el-tooltip>
    <el-avatar :size="32" class="hide-mobile">BA</el-avatar>
  </header>
</template>
