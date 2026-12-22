<template>
  <div>
    <PageHeader title="架构设计" description="重构后的前端分层、系统调用链与消息契约。" />

    <section class="panel">
      <h3 class="panel-title">前端分层</h3>
      <el-timeline>
        <el-timeline-item
          v-for="layer in layers"
          :key="layer.name"
          :timestamp="layer.role"
          placement="top"
        >
          <strong>{{ layer.name }}</strong>
          <p class="page-desc">{{ layer.detail }}</p>
        </el-timeline-item>
      </el-timeline>
    </section>

    <section class="panel">
      <h3 class="panel-title">系统调用链</h3>
      <el-steps :active="5" align-center finish-status="success">
        <el-step title="Web" description="Vue 页面提交表单" />
        <el-step title="Java 网关" description="REST 校验与业务处理" />
        <el-step title="MQTT" description="Agent 上行/下行主题" />
        <el-step title="Python Agent" description="BLE 扫描与 GATT 操作" />
        <el-step title="事件回传" description="蓝牙设备事件实时推送" />
      </el-steps>
      <p class="page-desc mt-lg">
        预设设备台账的查询/修改链路、Agent 命令下发链路、蓝牙设备事件回传链路均已打通：
        Web 提交命令 → Java 转换为 protobuf 经 MQTT 下发 → Python Agent 执行 →
        上行 CommandAck / CommandResult / ScanEvent / DeviceEvent → Java 经原生 WebSocket（channel=events）推送。
      </p>
    </section>

    <section class="panel">
      <h3 class="panel-title">MQTT 主题契约</h3>
      <pre class="code-block">{{ topicContract }}</pre>
    </section>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'

const layers = [
  {
    name: 'views / layouts',
    role: '展示层',
    detail: '只负责页面结构与用户交互，不直接调用 fetch，也不拼接口地址。',
  },
  {
    name: 'composables',
    role: '状态层',
    detail: '以模块级单例共享预设设备列表与 WebSocket 连接，编排 API 调用和状态更新。',
  },
  {
    name: 'api',
    role: '接口层',
    detail: '集中处理 URL 拼接、查询参数序列化、R/PageVo 解包与请求日志。',
  },
  {
    name: 'types / constants / utils',
    role: '契约层',
    detail: '定义字段类型、导航配置、中文字典和 HEX 等纯函数，不依赖 Vue 组件。',
  },
]

const topicContract = `Agent -> Java   agent/{tenant_id}/{agent_id}/up
Java  -> Agent  agent/{tenant_id}/{agent_id}/down

Java 订阅：agent/+/+/up
消息体：agent.proto 中的 AgentMessage（protobuf 二进制）

原生 WebSocket（不使用 STOMP）：
  连接端点  /ws
  上行帧    {"type":"message","data":"..."} 或 {"type":"ping"}
  下行帧    {"channel":"events|echo|system","type":"...","data":{...}}
  events     Agent 上行事件（扫描/设备/通知/命令回执/会话）
  echo       文本回声；system 连接确认与心跳响应`
</script>
