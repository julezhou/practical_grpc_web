<template>
  <!-- 手机端常驻底部导航：与 PC 侧边栏读取同一份配置，始终只有 5 项 -->
  <nav class="mobile-tabbar">
    <RouterLink
      v-for="item in PRIMARY_NAV"
      :key="item.key"
      :to="item.path"
      class="tabbar-item"
      :class="{ 'is-active': item.key === navKey }"
    >
      <el-icon :size="18"><component :is="item.icon" /></el-icon>
      <span>{{ item.title }}</span>
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import { PRIMARY_NAV } from '@/constants/navigation'

defineProps<{ navKey: string }>()
</script>
