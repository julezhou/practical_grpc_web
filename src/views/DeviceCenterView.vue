<template>
  <div>
    <PageHeader
      title="设备中心"
      description="分页浏览台账中已登记的预设设备，可展开查看其 UUID 配置。"
    >
      <template #actions>
        <el-button :loading="state.loading" @click="loadPage">刷新列表</el-button>
      </template>
    </PageHeader>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="本页为预设设备的只读浏览视图；新增、编辑、删除请前往一级导航「设备管理」。"
      class="mt-md"
    />

    <el-alert
      v-if="state.error"
      :title="state.error"
      type="error"
      show-icon
      class="mt-md"
      @close="state.error = ''"
    />

    <section class="panel">
      <!-- 查询条件直接绑定到共享状态，切换筛选后由 loadPage 决定走哪个接口 -->
      <div class="toolbar">
        <el-input
          v-model="state.query.deviceName"
          placeholder="预设设备名称"
          clearable
          style="width: 180px"
          @keyup.enter="handleSearch"
        />
        <el-input
          v-model="state.query.deviceMac"
          placeholder="MAC 地址"
          clearable
          style="width: 180px"
          @keyup.enter="handleSearch"
        />
        <el-select v-model="state.query.isAutoConnect" style="width: 140px">
          <el-option label="全部连接模式" :value="null" />
          <el-option label="自动连接" :value="true" />
          <el-option label="手动连接" :value="false" />
        </el-select>
        <el-button type="primary" :loading="state.loading" @click="handleSearch">查询</el-button>
        <el-button @click="handleReset">重置</el-button>
      </div>

      <el-table
        v-loading="state.loading"
        :data="state.pageItems"
        empty-text="没有符合条件的预设设备"
        stripe
        style="width: 100%"
      >
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="deviceName" label="预设设备名称" min-width="150" />
        <el-table-column prop="deviceMac" label="MAC 地址" min-width="160">
          <template #default="{ row }">
            <span class="mono">{{ formatText(row.deviceMac) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="连接模式" width="110">
          <template #default="{ row }">
            <el-tag :type="row.isAutoConnect ? 'success' : 'info'" size="small">
              {{ autoConnectLabel(row.isAutoConnect) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="deviceDescription" label="描述" min-width="180">
          <template #default="{ row }">{{ formatText(row.deviceDescription) }}</template>
        </el-table-column>
        <el-table-column label="更新时间" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.updateTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row.id)">详情</el-button>
            <el-button link type="primary" @click="goManage(row.id)">管理</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="toolbar" style="margin: 16px 0 0; justify-content: flex-end">
        <el-pagination
          v-model:current-page="state.query.pageNum"
          v-model:page-size="state.query.pageSize"
          :total="state.total"
          :page-sizes="[10, 20, 50]"
          layout="total, prev, pager, next"
          @current-change="loadPage"
          @size-change="loadPage"
        />
      </div>
    </section>

    <!-- 预设设备详情抽屉：展示 selectById 返回的设备主表 + UUID 子表 -->
    <el-drawer v-model="detailVisible" title="预设设备详情" :size="drawerSize" destroy-on-close>
      <div v-if="state.detailLoading" class="empty-hint">正在加载详情…</div>
      <template v-else-if="state.detail">
        <h3 class="panel-title">{{ state.detail.deviceName }}</h3>
        <div class="kv-list">
          <div class="kv-row">
            <span class="kv-label">预设设备 ID</span>
            <span class="kv-value">{{ state.detail.id }}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">MAC 地址</span>
            <span class="kv-value mono">{{ formatText(state.detail.deviceMac) }}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">连接模式</span>
            <span class="kv-value">{{ autoConnectLabel(state.detail.isAutoConnect) }}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">描述</span>
            <span class="kv-value">{{ formatText(state.detail.deviceDescription) }}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">创建时间</span>
            <span class="kv-value">{{ formatDateTime(state.detail.createTime) }}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">更新时间</span>
            <span class="kv-value">{{ formatDateTime(state.detail.updateTime) }}</span>
          </div>
        </div>

        <h3 class="panel-title mt-lg">UUID 配置</h3>
        <el-table
          :data="state.detail.bleDeviceUuidList"
          size="small"
          empty-text="该预设设备尚未配置 UUID"
        >
          <el-table-column prop="uuidType" label="类型" width="120">
            <template #default="{ row }">{{ uuidTypeLabel(row.uuidType) }}</template>
          </el-table-column>
          <el-table-column prop="uuid" label="UUID" min-width="180" />
          <el-table-column prop="uuidDescription" label="说明" min-width="150">
            <template #default="{ row }">{{ formatText(row.uuidDescription) }}</template>
          </el-table-column>
        </el-table>

        <div class="toolbar mt-lg" style="justify-content: flex-end">
          <el-button type="primary" @click="goManage(state.detail.id)">前往设备管理</el-button>
        </div>
      </template>
      <div v-else class="empty-hint">未找到该预设设备</div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { autoConnectLabel, uuidTypeLabel } from '@/constants/dictionaries'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { useResponsive } from '@/composables/useResponsive'
import { formatDateTime, formatText } from '@/utils/format'

const router = useRouter()
const { state, loadPage, loadDetail, resetQuery } = useDeviceStore()
const { isMobile } = useResponsive()

const detailVisible = ref(false)
const drawerSize = computed(() => (isMobile.value ? '92%' : '46%'))

/** 查询按钮始终回到第一页，避免停留在越界页码 */
function handleSearch(): void {
  state.query.pageNum = 1
  void loadPage()
}

function handleReset(): void {
  resetQuery()
  void loadPage()
}

async function openDetail(id: string): Promise<void> {
  detailVisible.value = true
  await loadDetail(id)
}

/** 跳转到设备管理并打开编辑弹窗；id 保持字符串，避免 Long 精度丢失 */
function goManage(id: string): void {
  detailVisible.value = false
  void router.push({ path: '/management', query: { id } })
}

onMounted(loadPage)
</script>
