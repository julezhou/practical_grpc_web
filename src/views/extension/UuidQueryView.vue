<template>
  <div>
    <PageHeader
      title="UUID 查询"
      description="按预设设备 ID 与 UUID 类型查询单条配置，直接调用 BleDeviceUuidController。"
    />

    <section class="panel">
      <div class="toolbar">
        <el-select
          v-model="selectedDeviceId"
          filterable
          clearable
          placeholder="选择预设设备自动填入 ID"
          style="width: 260px"
          @change="handleDeviceChange"
        >
          <el-option
            v-for="device in state.allItems"
            :key="device.id"
            :label="`${device.deviceName}（#${device.id}）`"
            :value="device.id"
          />
        </el-select>
        <!-- 预设设备 ID 是雪花 Long，必须用文本框；el-input-number 会丢精度 -->
        <el-input v-model="form.deviceId" placeholder="预设设备 ID" style="width: 180px" />
        <el-select
          v-model="form.uuidType"
          filterable
          allow-create
          default-first-option
          style="width: 180px"
        >
          <el-option
            v-for="preset in UUID_TYPE_PRESETS"
            :key="preset.value"
            :label="preset.label"
            :value="preset.value"
          />
        </el-select>
        <el-button type="primary" :loading="loading" @click="handleQuery">查询 UUID</el-button>
      </div>

      <el-alert
        v-if="error"
        :title="error"
        type="error"
        show-icon
        class="mt-md"
        @close="error = ''"
      />

      <div v-if="result" class="kv-list mt-lg">
        <div class="kv-row">
          <span class="kv-label">UUID</span>
          <span class="kv-value mono">{{ result.uuid }}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">预设设备 ID</span>
          <span class="kv-value">{{ result.deviceId }}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">类型</span>
          <span class="kv-value">{{ uuidTypeLabel(result.uuidType) }}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">说明</span>
          <span class="kv-value">{{ result.uuidDescription || '—' }}</span>
        </div>
      </div>
      <div v-else class="empty-hint">输入条件后点击查询</div>

      <p class="page-desc mt-lg">
        注意：后端使用 selectJoinOne，同一预设设备 ID + UUID
        类型存在多条记录时会抛异常，请保证组合唯一。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'
import { ApiError, uuidApi } from '@/api'
import { UUID_TYPE_PRESETS, uuidTypeLabel } from '@/constants/dictionaries'
import { useDeviceStore } from '@/composables/useDeviceStore'
import type { BleDeviceUuidVo } from '@/types/device'

const { state, loadAll } = useDeviceStore()

/** 下拉选中的预设设备 ID（Long → string） */
const selectedDeviceId = ref<string | null>(null)
const loading = ref(false)
const error = ref('')
const result = ref<BleDeviceUuidVo | null>(null)

const form = reactive({
  /** 预设设备 ID（Long 主键的字符串形式），由下拉或手工填写 */
  deviceId: '',
  uuidType: 'service',
})

function handleDeviceChange(id: string | null): void {
  if (id) form.deviceId = id
}

async function handleQuery(): Promise<void> {
  loading.value = true
  error.value = ''
  result.value = null
  try {
    result.value = await uuidApi.selectByDeviceAndType(form.deviceId, form.uuidType)
    if (!result.value) ElMessage.info('未找到匹配的 UUID 配置')
  } catch (requestError) {
    error.value = requestError instanceof ApiError ? requestError.message : 'UUID 查询失败'
  } finally {
    loading.value = false
  }
}

onMounted(loadAll)
</script>
