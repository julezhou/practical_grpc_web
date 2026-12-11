<template>
  <div>
    <PageHeader title="事件日志" description="订阅 STOMP 主题，记录 WebSocket 收发消息。">
      <template #actions>
        <el-tag :type="stompState.status === 'connected' ? 'success' : 'info'" size="small">
          {{ statusText }}
        </el-tag>
      </template>
    </PageHeader>

    <el-alert
      type="warning"
      show-icon
      :closable="false"
      title="Java 当前只实现 /receive/messages 回声；/receive/events 需要后端把 MQTT 蓝牙设备事件转发到 WebSocket 后才有数据。"
      class="mt-md"
    />

    <section class="panel">
      <div class="toolbar">
        <el-button v-if="stompState.status !== 'connected'" type="primary" @click="handleConnect">
          连接 WebSocket
        </el-button>
        <el-button v-else @click="disconnect">断开连接</el-button>
        <el-input
          v-model="customTopic"
          placeholder="附加订阅主题，例如 /receive/events"
          style="width: 280px"
        />
        <el-button @click="handleSubscribe">订阅主题</el-button>
        <el-button @click="clearMessages">清空日志</el-button>
      </div>

      <div v-if="subscribedTopics.length > 0" class="toolbar">
        <span class="page-desc">已附加订阅：</span>
        <el-tag v-for="topic in subscribedTopics" :key="topic" size="small" effect="plain">
          {{ topic }}
        </el-tag>
      </div>

      <div class="log-console">
        <div
          v-for="message in stompState.messages"
          :key="message.id"
          class="log-line"
          :class="`is-${message.direction}`"
        >
          [{{ message.time }}] {{ message.direction.toUpperCase() }}
          {{ message.destination || 'SYSTEM' }} {{ message.body }}
        </div>
        <div v-if="stompState.messages.length === 0" class="empty-hint">
          暂无消息，请先连接并发送
        </div>
      </div>

      <div class="toolbar mt-md">
        <el-input v-model="messageText" placeholder="发送到 /send/messages" style="width: 360px" />
        <el-button type="primary" @click="handleSend">发送</el-button>
      </div>

      <el-alert
        v-if="stompState.error"
        :title="stompState.error"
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
import appConfig from '@/config'
import { useStomp } from '@/composables/useStomp'

const { state: stompState, connect, disconnect, subscribe, send, clearMessages } = useStomp()

const customTopic = ref('/receive/events')
const messageText = ref('')
const subscribedTopics = ref<string[]>([])

const statusText = computed(() => {
  const labels = {
    idle: '未连接',
    connecting: '连接中',
    connected: '已连接',
    error: '连接异常',
  } as const
  return labels[stompState.status]
})

function handleConnect(): void {
  connect([appConfig.wsTopic])
}

/** 附加订阅：回调留空，因为消息记录由 useStomp 内部统一写入 */
function handleSubscribe(): void {
  const topic = customTopic.value.trim()
  if (!topic) {
    ElMessage.warning('请输入订阅主题')
    return
  }
  subscribe(topic, () => {})
  if (!subscribedTopics.value.includes(topic)) {
    subscribedTopics.value.push(topic)
  }
  ElMessage.success(`已登记订阅：${topic}`)
}

function handleSend(): void {
  if (!send('/messages', messageText.value)) {
    ElMessage.warning('WebSocket 尚未连接')
  }
}

onMounted(() => {
  // '*' 是 useStomp 约定的“监听全部消息”主题
  subscribe('*', () => {})
  connect([appConfig.wsTopic])
})
</script>
