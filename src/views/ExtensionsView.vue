<template>
  <div>
    <PageHeader
      title="拓展功能"
      description="所有非一级功能都收纳在此，以九宫格形式呈现，PC 与手机端共用。"
    />

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="一级导航固定为 5 项；新增工具时请优先放到这里，避免破坏信息架构。"
      class="mt-md"
    />

    <!-- 九宫格：布局由 CSS grid 控制，配置来自 navigation.ts -->
    <div class="extension-grid mt-lg">
      <RouterLink
        v-for="item in EXTENSION_NAV"
        :key="item.key"
        :to="item.path"
        class="extension-card"
      >
        <span class="extension-icon">
          <el-icon><component :is="item.icon" /></el-icon>
        </span>
        <span class="extension-title">{{ item.title }}</span>
        <span class="extension-desc">{{ item.description }}</span>
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import { EXTENSION_NAV } from '@/constants/navigation'
</script>
