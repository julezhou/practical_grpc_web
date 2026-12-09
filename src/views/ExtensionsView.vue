<!-- 拓展功能 -->
<template>
  <section class="page-heading">
    <div>
      <h1>拓展功能</h1>
      <p>集中查看系统架构与接口约定，选择下方卡片进入对应功能，也可通过标签页切换。</p>
    </div>
  </section>

  <ExtensionSwitcher />

  <section class="extension-grid">
    <el-card
      v-for="item in items"
      :key="item.path"
      class="extension-card"
      shadow="hover"
      @click="router.push(item.path)"
    >
      <div class="extension-icon">
        <el-icon :size="26"><component :is="item.icon" /></el-icon>
      </div>
      <div class="extension-body">
        <strong>{{ item.title }}</strong>
        <p>{{ item.description }}</p>
        <el-button link type="primary">进入功能 →</el-button>
      </div>
    </el-card>
  </section>

  <el-card class="tip-card">
    <template #header><strong>使用说明</strong></template>
    <p>手机端底部导航只展示一级菜单，进入“拓展功能”后可直接切换各个子功能。</p>
  </el-card>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Document, Setting } from '@element-plus/icons-vue'
import ExtensionSwitcher from '@/components/ExtensionSwitcher.vue'

const router = useRouter()

const items = [
  {
    path: '/extensions/architecture',
    title: '架构设计',
    icon: Setting,
    description: '查看网页、网关、代理服务与蓝牙设备之间的调用关系。',
  },
  {
    path: '/extensions/api',
    title: '接口映射',
    icon: Document,
    description: '查看网关接口路径、请求方式与实时事件主题约定。',
  },
  {
    path: '/extensions/events',
    title: '事件日志',
    icon: Document,
    description: '查看系统生成的实时事件日志。',
  },
]
</script>
<style scoped>
.extension-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.extension-card {
  cursor: pointer;
}
.extension-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: 12px;
  border-radius: 12px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}
.extension-body strong {
  font-size: 16px;
}
.extension-body p {
  margin: 8px 0 12px;
  color: var(--color-muted);
  font-size: 13px;
  line-height: 1.6;
}
.tip-card p {
  margin: 0;
  color: var(--color-muted);
  font-size: 13px;
}
</style>
