<script setup lang="ts">
import { Connection, Cpu, Document, House, Operation, Setting } from '@element-plus/icons-vue'
</script>

<template>
  <aside class="app-sidebar">
    <div class="sidebar-brand">
      <el-icon><Cpu /></el-icon>
      <span>蓝牙代理控制台</span>
    </div>
    <el-menu :default-active="$route.path" router>
      <el-menu-item index="/">
        <el-icon><House /></el-icon>
        <span>工作台</span>
      </el-menu-item>
      <el-menu-item index="/devices">
        <el-icon><Connection /></el-icon>
        <span>设备中心</span>
      </el-menu-item>
      <el-menu-item index="/communication">
        <el-icon><Operation /></el-icon>
        <span>通信控制</span>
      </el-menu-item>
      <el-menu-item index="/events">
        <el-icon><Document /></el-icon>
        <span>事件日志</span>
      </el-menu-item>
      <el-menu-item index="/architecture">
        <el-icon><Setting /></el-icon>
        <span>架构设计</span>
      </el-menu-item>
    </el-menu>
  </aside>
</template>
