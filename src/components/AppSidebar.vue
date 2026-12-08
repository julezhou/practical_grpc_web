<script setup lang="ts">
import { House } from '@element-plus/icons-vue'
</script>
<template>
  <aside class="app-sidebar">
    <div class="sidebar-brand">工作空间</div>
    <el-menu :default-active="$route.path" router>
      <el-menu-item index="/">
        <el-icon><House /></el-icon>
        <span>工作台</span>
      </el-menu-item>
    </el-menu>
  </aside>
</template>
