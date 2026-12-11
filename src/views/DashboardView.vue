<template>
  <div>
    <PageHeader
      title="工作台"
      description="预设设备概览与常用入口，数据来自 Java 网关的预设设备接口。"
    >
      <template #actions>
        <el-button :loading="state.loading" @click="loadAll">刷新概览</el-button>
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

    <!-- 统计卡片：全部来自共享预设设备状态，不额外发请求 -->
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
        <div class="stat-label">已登记接口</div>
        <div class="stat-value">{{ endpointCount }}</div>
        <div class="stat-hint">详见“拓展功能 / 接口映射”</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">一级导航</div>
        <div class="stat-value">{{ primaryCount }}</div>
        <div class="stat-hint">PC 与手机端保持一致</div>
      </div>
    </div>

    <!-- 常用入口：通过路由跳转，不耦合具体业务组件 -->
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
import { ENDPOINT_DOCS } from '@/constants/apiEndpoints'
import { PRIMARY_NAV } from '@/constants/navigation'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { formatDateTime } from '@/utils/format'

const router = useRouter()
const { state, deviceCount, autoConnectCount, loadAll } = useDeviceStore()

/** 快捷入口直接复用一级导航配置，避免重复维护文案 */
const quickEntries = PRIMARY_NAV.filter((item) => item.key !== 'dashboard').map((item) => ({
  path: item.path,
  title: item.title,
  icon: item.icon,
}))

const endpointCount = computed(() => ENDPOINT_DOCS.length)
const primaryCount = computed(() => PRIMARY_NAV.length)
const recentDevices = computed(() => state.allItems.slice(0, 5))

onMounted(loadAll)
</script>
