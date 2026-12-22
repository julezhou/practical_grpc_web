<template>
  <div>
    <PageHeader
      title="关于项目"
      description="本次为完全重构：旧导航、旧 API 假设与旧文档已全部移除。"
    />

    <section class="panel">
      <h3 class="panel-title">技术栈</h3>
      <div class="toolbar" style="margin-bottom: 0">
        <el-tag v-for="item in techStack" :key="item" effect="plain">{{ item }}</el-tag>
      </div>
    </section>

    <section class="panel">
      <h3 class="panel-title">目录结构</h3>
      <pre class="code-block">{{ directoryTree }}</pre>
    </section>

    <section class="panel">
      <h3 class="panel-title">重构要点</h3>
      <ul class="page-desc" style="line-height: 2">
        <li>一级导航固定 5 项，手机端底部标签与 PC 侧边栏共用同一份配置。</li>
        <li>所有工具型页面统一放入拓展功能九宫格，二级路由自动发现。</li>
        <li>API 层严格按 Java 控制器建模，不再调用后端不存在的接口。</li>
        <li>预设设备状态、请求日志与 WebSocket 连接均为模块级单例，跨页面共享且职责单一。</li>
        <li>
          名词约定：预设设备是台账配置（归属设备管理），蓝牙设备是 Agent
          扫描发现的真实设备（归属「蓝牙设备」页与通信控制）。
        </li>
        <li>通信链路已打通：Web → Java（protobuf over MQTT）→ Python Agent，事件经原生 WebSocket events 通道实时回推。</li>
        <li>详细调用关系与数据交互见 docs/架构与数据交互.md。</li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'

const techStack = [
  'Vue 3',
  'TypeScript 5',
  'Vite 6',
  'Element Plus',
  'vue-router 4',
  '原生 WebSocket（JSON 帧）',
]

const directoryTree = `src/
├── api/             # HTTP 接口层（URL、信封、日志）
├── components/      # 无业务的通用展示组件
├── composables/     # 共享状态与连接管理
├── config/          # 环境配置集中入口
├── constants/       # 导航、字典、接口说明
├── layouts/         # 响应式页面外壳
├── plugins/         # UI 组件注册
├── router/          # 一级路由 + 拓展路由自动装配
├── styles/          # 变量、重置、全局布局
├── types/           # 后端契约的 TS 类型
├── utils/           # HEX、格式化等纯函数
└── views/           # 页面组件（含 extension/ 九宫格页面）`
</script>
