<template>
  <!-- 根组件只承载路由出口，布局由 AdminLayout 统一处理 -->
  <RouterView />
</template>

<script setup lang="ts">
// 这里不放业务逻辑：所有页面共享的外壳都集中在 layouts/AdminLayout.vue。
</script>
