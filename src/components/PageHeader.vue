<template>
  <!-- 所有页面统一的标题区，右侧操作区通过具名插槽注入 -->
  <div class="page-heading">
    <div>
      <h1 class="page-title">{{ title }}</h1>
      <p v-if="description" class="page-desc">{{ description }}</p>
    </div>
    <div class="toolbar" style="margin-bottom: 0">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>
