<script setup lang="ts">
import {
  Connection,
  Cpu,
  DataLine,
  Document,
  House,
  Operation,
  Setting,
} from '@element-plus/icons-vue'
</script>

<template>
  <aside class="app-sidebar">
    <div class="sidebar-brand">
      <el-icon><Cpu /></el-icon>
      <span>蓝牙代理控制台</span>
    </div>
    <el-menu :default-active="$route.path" :default-openeds="['extensions']" router>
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
      <el-sub-menu index="extensions">
        <template #title>
          <el-icon><Setting /></el-icon>
          <span>拓展功能</span>
        </template>
        <el-menu-item index="/extensions">
          <el-icon><DataLine /></el-icon>
          <span>功能总览</span>
        </el-menu-item>
        <el-menu-item index="/extensions/architecture">
          <el-icon><Document /></el-icon>
          <span>架构设计</span>
        </el-menu-item>
        <el-menu-item index="/extensions/api">
          <el-icon><Connection /></el-icon>
          <span>接口映射</span>
        </el-menu-item>
        <el-menu-item index="/extensions/events">
          <el-icon><DataLine /></el-icon>
          <span>事件日志</span>
        </el-menu-item>
      </el-sub-menu>
    </el-menu>
  </aside>
</template>
