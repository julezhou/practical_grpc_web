<!-- 架构设计 -->
<template>
  <section class="page-heading">
    <div>
      <h1>架构设计</h1>
      <p>网页不直接连接后端服务，而是通过网关统一访问蓝牙代理能力。</p>
    </div>
  </section>

  <ExtensionSwitcher />

  <section class="arch-grid">
    <el-card>
      <template #header><strong>调用链</strong></template>
      <el-timeline>
        <el-timeline-item type="primary" timestamp="浏览器">
          页面发起数据请求，并建立实时通道连接。
        </el-timeline-item>
        <el-timeline-item type="success" timestamp="业务网关">
          网关接收请求并转发给后端服务，把数据转换为页面可识别的格式。
        </el-timeline-item>
        <el-timeline-item type="warning" timestamp="蓝牙代理服务">
          代理服务接收请求，通过蓝牙运行时在独立线程中操作蓝牙设备。
        </el-timeline-item>
        <el-timeline-item type="danger" timestamp="蓝牙设备">
          设备完成扫描、连接、读写与通知订阅，并上报蓝牙事件。
        </el-timeline-item>
      </el-timeline>
    </el-card>

    <el-card>
      <template #header><strong>前端模块</strong></template>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="接口封装层">
          统一封装网关请求与数据格式归一化
        </el-descriptions-item>
        <el-descriptions-item label="演示数据层">后端不可用时提供演示数据</el-descriptions-item>
        <el-descriptions-item label="事件通道层">负责实时连接、订阅与断线重连</el-descriptions-item>
        <el-descriptions-item label="状态共享层">
          跨页面共享设备、健康状态、事件与日志
        </el-descriptions-item>
      </el-descriptions>
    </el-card>
  </section>

  <el-card class="panel">
    <template #header><strong>数据流向</strong></template>
    <p class="flow-text">
      页面发起操作后，请求经由网关转发至代理服务；代理服务通过蓝牙适配器与设备交互，
      再把结果与事件沿原路返回，最终在页面统一展示为中文状态与日志。
    </p>
  </el-card>
</template>
<script setup lang="ts">
import ExtensionSwitcher from '@/components/ExtensionSwitcher.vue'
</script>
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
.flow-text {
  margin: 0;
  color: var(--color-muted);
  font-size: 13px;
  line-height: 1.8;
}
@media (max-width: 1023px) {
  .arch-grid {
    grid-template-columns: 1fr;
  }
}
</style>
