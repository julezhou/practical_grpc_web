<!-- 接口映射 -->
<template>
  <section class="page-heading">
    <div>
      <h1>接口映射</h1>
      <p>网关把网页请求转换为蓝牙代理服务可识别的调用，并回传统一格式的数据。</p>
    </div>
  </section>

  <ExtensionSwitcher />

  <el-card class="panel">
    <template #header><strong>网关接口清单</strong></template>
    <el-table :data="endpoints" border style="width: 100%">
      <el-table-column prop="method" label="请求方式" width="110" />
      <el-table-column prop="path" label="接口路径" min-width="280" show-overflow-tooltip />
      <el-table-column prop="usage" label="用途" min-width="200" />
    </el-table>
  </el-card>

  <el-card class="panel">
    <template #header><strong>实时事件约定</strong></template>
    <el-alert
      title="实时通道端点：/ws（网页套接字长连接）"
      description="客户端订阅 /receive/events；网关可把代理服务的事件流转发到该主题。未配置时前端会回退到演示事件。"
      type="info"
      :closable="false"
    />
  </el-card>
</template>
<script setup lang="ts">
import ExtensionSwitcher from '@/components/ExtensionSwitcher.vue'

const endpoints = [
  { method: '查询', path: '/agent/info/health', usage: '健康检查与蓝牙状态' },
  { method: '查询', path: '/agent/device/startScan?timeout=10', usage: '扫描设备' },
  { method: '提交', path: '/agent/device/connectDevice', usage: '连接设备' },
  { method: '提交', path: '/agent/device/disconnectDevice', usage: '断开设备' },
  { method: '提交', path: '/agent/device/writeCharacteristic', usage: '写入特征值' },
  { method: '提交', path: '/agent/device/subscribeCharacteristic', usage: '订阅通知' },
  { method: '提交', path: '/agent/device/unsubscribeCharacteristic', usage: '取消订阅' },
]
</script>
<style scoped>
.panel {
  margin-bottom: 16px;
}
</style>
