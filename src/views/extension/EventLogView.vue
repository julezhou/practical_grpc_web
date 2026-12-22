<template>
  <div>
    <PageHeader title="事件日志" description="记录原生 WebSocket /ws 的 JSON 帧收发，不使用 STOMP 协议。">
      <template #actions>
        <el-tag :type="wsState.status === 'connected' ? 'success' : 'info'" size="small">
          {{ statusText }}
        </el-tag>
      </template>
    </PageHeader>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="channel=events 实时推送 Agent 蓝牙事件（扫描/设备/通知/命令回执）；channel=echo 为文本回声；channel=system 为连接状态。"
      class="mt-md"
    />

    <section class="panel">
      <div class="toolbar">
        <el-button v-if="wsState.status !== 'connected'" type="primary" @click="handleConnect">
          连接 WebSocket
        </el-button>
        <el-button v-else @click="disconnect">断开连接</el-button>
        <el-input
          v-model="customChannel"
          placeholder="附加监听通道，例如 events"
          style="width: 280px"
        />
        <el-button @click="handleListen">登记监听</el-button>
        <el-button @click="clearMessages">清空日志</el-button>
      </div>

      <div v-if="extraChannels.length > 0" class="toolbar">
        <span class="page-desc">已附加监听：</span>
        <el-tag v-for="channel in extraChannels" :key="channel" size="small" effect="plain">
          {{ channel }}
        </el-tag>
      </div>

      <div class="log-console">
        <div
          v-for="message in wsState.messages"
          :key="message.id"
          class="log-line"
          :class="`is-${message.direction}`"
        >
          [{{ message.time }}] {{ message.direction.toUpperCase() }}
          {{ message.channel }}/{{ message.type }} {{ message.body }}
        </div>
        <div v-if="wsState.messages.length === 0" class="empty-hint">
          暂无消息，请先连接并发送
        </div>
      </div>

      <div class="toolbar mt-md">
        <el-input v-model="messageText" placeholder="发送 type=message 的 JSON 帧" style="width: 360px" />
        <el-button type="primary" @click="handleSend">发送</el-button>
      </div>

      <el-alert
        v-if="wsState.error"
        :title="wsState.error"
        type="error"
        show-icon
        class="mt-md"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'
import { useAgentStore } from '@/composables/useAgentStore'
import { useWebSocket } from '@/composables/useWebSocket'

const { state: wsState, connect, disconnect, subscribe, send, clearMessages } = useWebSocket()
const { ensureEventSubscription } = useAgentStore()

const customChannel = ref('events')
const messageText = ref('')
const extraChannels = ref<string[]>([])

const statusText = computed(() => {
  const labels = {
    idle: '未连接',
    connecting: '连接中',
    connected: '已连接',
    error: '连接异常',
  } as const
  return labels[wsState.status]
})

function handleConnect(): void {
  ensureEventSubscription()
  connect()
}

/**
 * 原生 WebSocket 不需要 SUBSCRIBE 帧，这里仅在前端登记一个通道回调，
 * 便于按自定义 channel 观察或扩展处理逻辑；日志本身由 useWebSocket 统一记录。
 */
function handleListen(): void {
  const channel = customChannel.value.trim()
  if (!channel) {
    ElMessage.warning('请输入通道名')
    return
  }
  subscribe(channel, () => {})
  if (!extraChannels.value.includes(channel)) {
    extraChannels.value.push(channel)
  }
  ElMessage.success(`已登记本地监听：${channel}`)
}

function handleSend(): void {
  if (!send('message', messageText.value)) {
    ElMessage.warning('WebSocket 尚未连接')
  }
}

onMounted(() => {
  ensureEventSubscription()
  connect()
})
</script>
