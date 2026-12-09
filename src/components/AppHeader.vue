<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Refresh } from '@element-plus/icons-vue'
import { useAgentStore } from '@/composables/useAgentStore'
import { dataSourceLabel, streamModeLabel } from '@/utils/labels'

const route = useRoute()
const { state, refreshHealth } = useAgentStore()

const title = computed(() => String(route.meta.title ?? '工作台'))

const sourceLabel = computed(() => dataSourceLabel(state.dataSource))

const streamLabel = computed(() => streamModeLabel(state.streamMode))
</script>

<template>
  <header class="app-header">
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
    <el-avatar :size="32" class="hide-mobile">控</el-avatar>
  </header>
</template>
