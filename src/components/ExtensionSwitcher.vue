<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const tabs = [
  { path: '/extensions', label: '功能总览' },
  { path: '/extensions/architecture', label: '架构设计' },
  { path: '/extensions/api', label: '接口映射' },
]

const activePath = computed(() =>
  tabs.some((tab) => tab.path === route.path) ? route.path : '/extensions',
)
</script>

<template>
  <el-tabs :model-value="activePath" class="extension-switcher" @tab-change="router.push">
    <el-tab-pane v-for="tab in tabs" :key="tab.path" :name="tab.path" :label="tab.label" />
  </el-tabs>
</template>

<style scoped>
.extension-switcher {
  margin-bottom: 16px;
}
</style>
