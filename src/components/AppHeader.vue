<script setup lang="ts">
import { Menu } from '@element-plus/icons-vue'

defineEmits<{ (event: 'toggle-menu'): void }>()
</script>

<template>
  <header class="app-header">
    <el-button class="mobile-menu-button" text @click="$emit('toggle-menu')">
      <el-icon><Menu /></el-icon>
    </el-button>
    <strong class="brand">管理控制台</strong>
    <span class="header-spacer" />
    <el-button text>帮助</el-button>
    <el-avatar :size="32">U</el-avatar>
  </header>
</template>
