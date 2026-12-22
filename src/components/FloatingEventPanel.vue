<template>
  <!--
    全局悬浮实时事件面板：
    - 固定在视口右下角，不随页面滚动，任何页面都能看到最新事件；
    - 支持折叠 / 展开、拖动位置、调节背景透明度；
    - 事件数据来自 useAgentStore 共享状态（原生 WebSocket events 通道推送）。
  -->
  <div
    v-if="visible"
    class="floating-events"
    :style="panelStyle"
    @mousedown="startDrag"
  >
    <!-- 标题栏：可拖动，含折叠/透明度控制 -->
    <div class="float-head">
      <span class="float-title">
        <span class="status-dot is-connected" />
        实时事件
        <el-badge :value="agentState.events.length" :max="99" type="info" class="float-badge" />
      </span>
      <div class="float-actions" @mousedown.stop>
        <span class="float-opacity-label">透明度</span>
        <el-slider
          v-model="opacity"
          :min="20"
          :max="100"
          :step="5"
          style="width: 100px"
        />
        <el-button link size="small" @click="toggleCollapse">
          {{ collapsed ? '展开' : '折叠' }}
        </el-button>
        <el-button link size="small" @click="visible = false">关闭</el-button>
      </div>
    </div>

    <!-- 事件列表 -->
    <div v-show="!collapsed" class="float-body">
      <div v-for="event in agentState.events" :key="event.id" class="float-line">
        <span class="float-time">[{{ formatEventTime(event.sentAt) }}]</span>
        {{ event.summary }}
      </div>
      <div v-if="agentState.events.length === 0" class="empty-hint">
        暂无事件，命令下发或扫描后会实时刷新
      </div>
    </div>
  </div>

  <!-- 折叠时的悬浮按钮：面板关闭后可重新打开 -->
  <el-button
    v-else
    class="floating-trigger"
    type="primary"
    circle
    @click="visible = true"
  >
    <el-icon><DataLine /></el-icon>
  </el-button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useAgentStore } from '@/composables/useAgentStore'
import { formatDateTime } from '@/utils/format'

const { state: agentState, ensureEventSubscription } = useAgentStore()

/** 面板是否可见 */
const visible = ref(true)
/** 是否折叠（只显示标题栏） */
const collapsed = ref(false)
/** 背景透明度（0-100，值越大越不透明） */
const opacity = ref(92)

/** 面板位置（相对视口，单位为 px） */
const position = reactive({ x: 0, y: 0 })
/** 是否已初始化位置（首屏默认放在右下角） */
const positioned = ref(false)

/** 面板样式：背景使用 rgba 透明度 + 绝对定位 */
const panelStyle = computed(() => ({
  opacity: opacity.value / 100,
  right: position.x === 0 && !positioned.value ? '24px' : undefined,
  bottom: position.y === 0 && !positioned.value ? '24px' : undefined,
  left: positioned.value ? `${position.x}px` : undefined,
  top: positioned.value ? `${position.y}px` : undefined,
  transform: positioned.value ? 'none' : undefined,
}))

/** 拖动状态 */
const dragging = ref(false)
let dragOffset = { x: 0, y: 0 }

/** 开始拖动：记录鼠标相对面板左上角的偏移 */
function startDrag(event: MouseEvent): void {
  // 标题栏内的操作区（按钮/滑块）不触发拖动
  if ((event.target as HTMLElement).closest('.float-actions')) return

  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  dragOffset = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  }
  // 首次拖动时用当前视口坐标初始化位置，避免 CSS right/bottom 与 left/top 混用
  position.x = rect.left
  position.y = rect.top
  positioned.value = true
  dragging.value = true

  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
}

function onDrag(event: MouseEvent): void {
  if (!dragging.value) return
  position.x = event.clientX - dragOffset.x
  position.y = event.clientY - dragOffset.y
  // 限制在视口内，避免拖出屏幕
  position.x = Math.max(0, Math.min(position.x, window.innerWidth - 320))
  position.y = Math.max(0, Math.min(position.y, window.innerHeight - 40))
}

function stopDrag(): void {
  dragging.value = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
}

/** 折叠 / 展开 */
function toggleCollapse(): void {
  collapsed.value = !collapsed.value
}

/** 事件时间格式化（ISO-8601 → 本地可读） */
function formatEventTime(iso: string): string {
  if (!iso) return '—'
  return formatDateTime(iso)
}

onMounted(() => {
  // 确保事件订阅已建立（幂等）
  ensureEventSubscription()
})

onBeforeUnmount(() => {
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
})
</script>

<style scoped>
/* 悬浮面板：固定定位 + 阴影 + 圆角，右下方默认位置 */
.floating-events {
  position: fixed;
  z-index: 1000;
  width: 380px;
  max-width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0f172a;
  border: 1px solid rgb(148 163 184 / 30%);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgb(15 23 42 / 35%);
  user-select: none;
  transition: opacity 0.15s ease;
}

/* 标题栏：可拖动手柄 */
.float-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  background: rgb(30 41 59 / 90%);
  cursor: move;
}

.float-title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #e2e8f0;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.float-badge {
  transform: translateY(-1px);
}

.float-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: default;
}

.float-opacity-label {
  color: #94a3b8;
  font-size: 11px;
  white-space: nowrap;
}

/* 透明度滑块：浅色主题下保证可辨识 */
.float-actions :deep(.el-slider__bar) {
  background-color: #93c5fd;
}
.float-actions :deep(.el-slider__button) {
  border-color: #93c5fd;
}

/* 事件列表：滚动 + 等宽字体 */
.float-body {
  max-height: 260px;
  padding: 10px 12px;
  overflow: auto;
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  color: #e2e8f0;
  cursor: default;
  user-select: text;
}

.float-line {
  margin-bottom: 4px;
  color: #86efac;
  word-break: break-all;
}

.float-time {
  color: #94a3b8;
}

/* 关闭后的悬浮触发按钮 */
.floating-trigger {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1000;
  box-shadow: 0 8px 24px rgb(15 23 42 / 25%);
}

/* 手机端收窄宽度 */
@media (max-width: 768px) {
  .floating-events {
    width: 300px;
  }
}
</style>
