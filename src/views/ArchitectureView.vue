<script setup lang="ts">
const endpoints = [
  { method: 'GET', path: '/agent/info/health', usage: '健康检查与蓝牙状态' },
  { method: 'GET', path: '/agent/device/startScan?timeout=10', usage: '扫描设备' },
  { method: 'POST', path: '/agent/device/connectDevice', usage: '连接设备' },
  { method: 'POST', path: '/agent/device/disconnectDevice', usage: '断开设备' },
  { method: 'POST', path: '/agent/device/writeCharacteristic', usage: '写入特征值' },
  { method: 'POST', path: '/agent/device/subscribeCharacteristic', usage: '订阅通知' },
  { method: 'POST', path: '/agent/device/unsubscribeCharacteristic', usage: '取消订阅' },
]
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>架构设计</h1>
      <p>Web 不直接连接 Python gRPC，而是通过 Java Spring Boot 网关访问后端能力。</p>
    </div>
  </section>

  <section class="arch-grid">
    <el-card>
      <template #header><strong>调用链</strong></template>
      <el-timeline>
        <el-timeline-item type="primary" timestamp="浏览器">
          Vue 3 页面发起 REST 请求并建立 WebSocket 连接。
        </el-timeline-item>
        <el-timeline-item type="success" timestamp="Java 网关">
          Spring Controller 调用 gRPC Stub，把 Protobuf 消息序列化为 JSON。
        </el-timeline-item>
        <el-timeline-item type="warning" timestamp="Python Agent">
          gRPC Server 接收请求，通过 BluetoothRuntime 在独立事件循环中操作 BLE。
        </el-timeline-item>
        <el-timeline-item type="danger" timestamp="BLE 设备">
          bleak 完成扫描、连接、读写与通知订阅，并发布蓝牙事件。
        </el-timeline-item>
      </el-timeline>
    </el-card>

    <el-card>
      <template #header><strong>前端模块</strong></template>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="api/agent.ts">
          封装 REST 调用与 Protobuf JSON 归一化
        </el-descriptions-item>
        <el-descriptions-item label="api/mock.ts">后端不可用时提供演示数据</el-descriptions-item>
        <el-descriptions-item label="useEventStream.ts">
          原生 WebSocket + 轻量 STOMP 客户端
        </el-descriptions-item>
        <el-descriptions-item label="useAgentStore.ts">
          跨页面共享设备、健康状态、事件与日志
        </el-descriptions-item>
      </el-descriptions>
    </el-card>
  </section>

  <el-card class="panel">
    <template #header><strong>Java 网关 REST 映射</strong></template>
    <el-table :data="endpoints" border style="width: 100%">
      <el-table-column prop="method" label="方法" width="100" />
      <el-table-column prop="path" label="路径" min-width="280" show-overflow-tooltip />
      <el-table-column prop="usage" label="用途" min-width="200" />
    </el-table>
  </el-card>

  <el-card class="panel">
    <template #header><strong>事件通道约定</strong></template>
    <el-alert
      title="WebSocket 端点：/ws（STOMP over WebSocket）"
      description="客户端订阅 /receive/events；Java 网关可把 Python EventService 的事件流转发到该主题。未配置时前端会回退到演示事件。"
      type="info"
      :closable="false"
    />
  </el-card>
</template>

<style scoped>
.arch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.panel {
  margin-bottom: 16px;
}
@media (max-width: 1023px) {
  .arch-grid {
    grid-template-columns: 1fr;
  }
}
</style>
