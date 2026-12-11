<template>
  <div>
    <PageHeader
      title="设备管理"
      description="维护 Java 网关中的预设设备台账：新增、编辑、删除预设设备及其 UUID 配置。"
    >
      <template #actions>
        <el-button :loading="state.loading" @click="loadPage">刷新列表</el-button>
        <el-button type="primary" @click="openCreate">新增预设设备</el-button>
      </template>
    </PageHeader>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="后端已支持 insert / update 一次性写入预设设备与 UUID，主键为 Long 类型，UUID 的 device_id 由后端自动关联；MAC 为选填，UUID 列表为必填。"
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

    <!-- 预设设备台账：查询 + 分页表格 + 行操作 -->
    <section class="panel">
      <div class="toolbar">
        <el-input
          v-model="state.query.deviceName"
          placeholder="预设设备名称"
          clearable
          style="width: 170px"
          @keyup.enter="handleSearch"
        />
        <el-input
          v-model="state.query.deviceMac"
          placeholder="MAC 地址"
          clearable
          style="width: 170px"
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
        stripe
        empty-text="没有符合条件的预设设备"
        style="width: 100%"
      >
        <el-table-column prop="id" label="ID" width="90" />
        <el-table-column prop="deviceName" label="预设设备名称" min-width="140" />
        <el-table-column label="MAC 地址" min-width="170">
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
        <el-table-column label="描述" min-width="150">
          <template #default="{ row }">{{ formatText(row.deviceDescription) }}</template>
        </el-table-column>
        <el-table-column label="更新时间" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.updateTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row.id)">编辑</el-button>
            <el-popconfirm title="确认删除该预设设备及其 UUID？" @confirm="handleDelete(row.id)">
              <template #reference>
                <el-button link type="danger">删除</el-button>
              </template>
            </el-popconfirm>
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
        />
      </div>
    </section>

    <!--
      新增 / 编辑共用弹窗：页面只负责决定 deviceId 与刷新列表，
      表单字段、UUID 行编辑、连接回填 MAC 全部由弹窗组件内部管理。
      UUID 单项查询不放在本页，统一归入“拓展功能 / UUID 查询”。
    -->
    <DeviceFormDialog v-model="formVisible" :device-id="editingId" @saved="handleSaved" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import DeviceFormDialog from '@/components/DeviceFormDialog.vue'
import PageHeader from '@/components/PageHeader.vue'
import { autoConnectLabel } from '@/constants/dictionaries'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { formatDateTime, formatText } from '@/utils/format'

const route = useRoute()
const { state, loadPage, removeDevice, resetQuery } = useDeviceStore()

const formVisible = ref(false)
/** 正在编辑的预设设备 ID（Long 主键的字符串形式）；null 表示新增 */
const editingId = ref<string | null>(null)

/** 新增：不传 deviceId，弹窗进入新增模式 */
function openCreate(): void {
  editingId.value = null
  formVisible.value = true
}

/** 编辑：传入预设设备 ID，弹窗自动拉取详情回填 */
function openEdit(id: string): void {
  editingId.value = id
  formVisible.value = true
}

/** 写入成功后关闭弹窗并刷新列表，不保留上一次的编辑 ID */
function handleSaved(): void {
  editingId.value = null
  void loadPage()
}

function handleSearch(): void {
  state.query.pageNum = 1
  void loadPage()
}

function handleReset(): void {
  resetQuery()
  void loadPage()
}

async function handleDelete(id: string): Promise<void> {
  const success = await removeDevice(id)
  if (!success) {
    // 后端 delete 在 UUID 表无记录时仍可能返回 false，提示刷新核实而非武断判定失败
    ElMessage.warning('删除接口返回失败，请刷新列表确认预设设备是否已删除')
    return
  }
  ElMessage.success('删除成功')
}

onMounted(async () => {
  await loadPage()

  // 蓝牙设备页点击“管理”跳转过来时带 id，自动打开编辑弹窗。
  // 注意：id 是雪花 Long 的字符串，禁止 Number() 转换，否则会丢精度。
  const rawId = route.query.id
  const routeId = Array.isArray(rawId) ? rawId[0] : rawId
  if (routeId) {
    openEdit(String(routeId))
  }
})
</script>
