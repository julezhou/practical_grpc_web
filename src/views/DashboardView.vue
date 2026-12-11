<template>
  <div>
    <PageHeader
      title="工作台"
      description="预设设备台账、Agent 会话与蓝牙扫描设备的综合概览，数据来自 Java 网关接口与实时事件。"
    >
      <template #actions>
        <el-button :loading="state.loading || agentState.loading" @click="loadAllData">
          刷新概览
        </el-button>
      </template>
    </PageHeader>

    <el-alert
      v-if="state.error"
      :title="state.error"
      type="error"
      show-icon
      class="mt-md"
      @close="state.error = ''"
    />

    <el-alert
      v-if="agentState.error"
      :title="agentState.error"
      type="error"
      show-icon
      class="mt-md"
      @close="agentState.error = ''"
    />

    <!-- 统计卡片：预设设备 + Agent/蓝牙设备概览 -->
    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-label">预设设备总数</div>
        <div class="stat-value">{{ deviceCount }}</div>
        <div class="stat-hint">来源于 selectList</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">自动连接预设设备</div>
        <div class="stat-value">{{ autoConnectCount }}</div>
        <div class="stat-hint">isAutoConnect = true</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">在线 Agent</div>
        <div class="stat-value">{{ onlineCount }}</div>
        <div class="stat-hint">共 {{ agentState.agents.length }} 个会话</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">已发现蓝牙设备</div>
        <div class="stat-value">{{ agentState.peripherals.length }}</div>
        <div class="stat-hint">扫描发现的真实周边设备</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">已连接设备</div>
        <div class="stat-value">{{ connectedCount }}</div>
        <div class="stat-hint">当前保持连接的设备数量</div>
      </div>
    </div>

    <!-- 快捷入口：通过路由跳转，不耦合具体业务组件 -->
    <section class="panel">
      <h2 class="panel-title">快捷入口</h2>
      <div class="toolbar" style="margin-bottom: 0">
        <el-button
          v-for="entry in quickEntries"
          :key="entry.path"
          type="primary"
          plain
          @click="router.push(entry.path)"
        >
          <el-icon style="margin-right: 6px"><component :is="entry.icon" /></el-icon>
          {{ entry.title }}
        </el-button>
      </div>
    </section>

    <!-- Agent 会话 -->
    <section class="panel">
      <h2 class="panel-title">Agent 会话</h2>
      <el-table
        v-loading="agentState.loading"
        :data="agentState.agents"
        size="small"
        empty-text="暂无 Agent 会话，请确认 Python Agent 已连接 MQTT"
      >
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.online ? 'success' : 'info'" size="small">
              {{ row.online ? '在线' : '离线' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Agent ID" min-width="150">
          <template #default="{ row }">
            <span class="mono">{{ row.agentId || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="主机" min-width="130">
          <template #default="{ row }">{{ row.hostname || '—' }}</template>
        </el-table-column>
        <el-table-column label="连接设备" width="100">
          <template #default="{ row }">{{ row.connectedDeviceCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="扫描任务" width="100">
          <template #default="{ row }">{{ row.activeScanCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="最近活跃" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.lastSeenAt) }}</template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 最近预设设备：帮助使用者快速判断后端是否有数据 -->
    <section class="panel">
      <h2 class="panel-title">最近预设设备</h2>
      <el-table :data="recentDevices" size="small" empty-text="暂无预设设备数据">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="deviceName" label="预设设备名称" min-width="140" />
        <el-table-column prop="deviceMac" label="MAC" min-width="150" />
        <el-table-column label="自动连接" width="100">
          <template #default="{ row }">
            <el-tag :type="row.isAutoConnect ? 'success' : 'info'" size="small">
              {{ row.isAutoConnect ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.updateTime) }}</template>
        </el-table-column>
      </el-table>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { PRIMARY_NAV } from '@/constants/navigation'
import { useAgentStore } from '@/composables/useAgentStore'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { formatDateTime } from '@/utils/format'

const router = useRouter()
const { state, deviceCount, autoConnectCount, loadAll } = useDeviceStore()
const { state: agentState, onlineCount, connectedCount, loadAgents } = useAgentStore()

/** 快捷入口直接复用一级导航配置，避免重复维护文案 */
const quickEntries = PRIMARY_NAV.filter((item) => item.key !== 'dashboard').map((item) => ({
  path: item.path,
  title: item.title,
  icon: item.icon,
}))

const recentDevices = computed(() => state.allItems.slice(0, 5))

/** 一次性刷新预设设备与 Agent 会话 */
async function loadAllData(): Promise<void> {
  await Promise.all([loadAll(), loadAgents()])
}

onMounted(() => {
  void loadAllData()
})
</script>
