<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { Connection, Document, House, Operation, Setting } from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()

const items = [
  { path: '/', label: '工作台', icon: House },
  { path: '/devices', label: '设备中心', icon: Connection },
  { path: '/communication', label: '通信控制', icon: Operation },
  { path: '/events', label: '事件日志', icon: Document },
  { path: '/extensions', label: '拓展功能', icon: Setting },
]

function isActive(path: string): boolean {
  return path === '/' ? route.path === '/' : route.path.startsWith(path)
}
</script>

<template>
  <nav class="mobile-tab-bar" aria-label="底部导航">
    <button
      v-for="item in items"
      :key="item.path"
      type="button"
      class="tab-item"
      :class="{ active: isActive(item.path) }"
      :aria-current="isActive(item.path) ? 'page' : undefined"
      @click="router.push(item.path)"
    >
      <el-icon :size="20"><component :is="item.icon" /></el-icon>
      <span>{{ item.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.mobile-tab-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 2000;
  display: flex;
  height: calc(60px + env(safe-area-inset-bottom, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: #fff;
  border-top: 1px solid #ebeef5;
  box-shadow: 0 -2px 12px rgb(0 0 0 / 5%);
}

.tab-item {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  padding: 0 2px;
  border: none;
  background: transparent;
  color: var(--color-muted);
  font-size: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.tab-item.active {
  color: var(--el-color-primary);
  font-weight: 600;
}

.tab-item span {
  white-space: nowrap;
}
</style>
