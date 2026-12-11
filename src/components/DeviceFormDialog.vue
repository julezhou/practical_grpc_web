<template>
  <!--
    预设设备统一表单弹窗：新增与编辑共用同一套界面。
    - 新增（deviceId 为空）：调用 /bleDevice/insert，可一次性提交预设设备 + UUID 配置；
    - 编辑（deviceId 有值）：先拉取 selectById 回填，再调用 /bleDevice/update 覆盖保存。
    后端在 insert / update 时都会用预设设备主键覆盖 UUID 行的 device_id，
    因此界面只维护 uuid、uuidType、uuidDescription，不需要关心归属字段。
    下方“连接蓝牙设备并回填 MAC”操作的是扫描发现的蓝牙设备，与预设设备台账是两个概念。
  -->
  <el-dialog
    :model-value="modelValue"
    :title="isCreate ? '新增预设设备' : '编辑预设设备'"
    :fullscreen="isMobile"
    width="760px"
    :close-on-click-modal="false"
    destroy-on-close
    @update:model-value="handleVisibleChange"
  >
    <div v-if="loadingDetail" class="empty-hint">正在加载预设设备详情…</div>

    <template v-else>
      <el-alert
        type="info"
        show-icon
        :closable="false"
        title="MAC 地址在后端已改为选填；UUID 列表为必填，保存时会整批覆盖，主键关联由后端自动完成。"
        class="mb-md"
      />

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <!-- 预设设备主表字段 -->
        <div class="form-grid">
          <el-form-item label="预设设备名称" prop="deviceName">
            <el-input v-model="form.deviceName" placeholder="例如：手环 A1" maxlength="64" />
          </el-form-item>
          <el-form-item label="MAC 地址（选填，可连接后回填）">
            <el-input v-model="form.deviceMac" placeholder="例如：AA:BB:CC:DD:EE:FF" class="mono" />
          </el-form-item>
          <el-form-item label="连接模式">
            <el-switch
              v-model="form.isAutoConnect"
              active-text="自动连接"
              inactive-text="手动连接"
            />
          </el-form-item>
          <el-form-item label="预设设备描述">
            <el-input v-model="form.deviceDescription" placeholder="用途或备注（可选）" />
          </el-form-item>
        </div>

        <!-- UUID 子表字段：动态行，整批提交 -->
        <div class="section-heading">
          <span class="panel-title" style="margin: 0">UUID 配置</span>
          <el-button size="small" @click="addUuidRow">新增一行</el-button>
        </div>
        <p class="page-desc">
          保存时后端先删除该预设设备原有 UUID，再插入当前列表；请确保 uuid 与类型填写完整。
        </p>

        <div v-if="form.uuidRows.length === 0" class="empty-hint">
          暂无 UUID 配置，请点击“新增一行”至少添加一条
        </div>

        <div v-for="(row, index) in form.uuidRows" :key="index" class="uuid-row mt-md">
          <el-input
            v-model="row.uuid"
            placeholder="UUID，例如 0000180F-0000-1000-8000-00805F9B34FB"
          />
          <el-select
            v-model="row.uuidType"
            filterable
            allow-create
            default-first-option
            placeholder="UUID 类型"
          >
            <el-option
              v-for="preset in UUID_TYPE_PRESETS"
              :key="preset.value"
              :label="preset.label"
              :value="preset.value"
            />
          </el-select>
          <el-input v-model="row.uuidDescription" placeholder="说明（可选）" />
          <el-button type="danger" plain @click="removeUuidRow(index)">删除</el-button>
        </div>

        <!-- 连接回填：作为编辑辅助，结果只写入上面的 MAC 输入框 -->
        <div class="mac-fill-panel mt-lg">
          <div class="panel-title">连接蓝牙设备并回填 MAC</div>
          <div class="toolbar" style="margin-bottom: 0">
            <el-input
              v-model="connection.deviceId"
              placeholder="蓝牙设备标识（通常为 MAC）"
              style="width: 240px"
            />
            <el-input-number
              v-model="connection.timeoutMs"
              :min="1000"
              :step="1000"
              controls-position="right"
              style="width: 130px"
            />
            <el-switch v-model="connection.autoSubscribe" active-text="连接后订阅通知" />
            <el-button :loading="connectionState.connecting" @click="handleFillMac">
              连接并回填
            </el-button>
          </div>
          <p v-if="connectionState.connectedMac" class="page-desc mt-md">
            已回填 {{ connectionState.connectedMac }}（来源：{{ connectionState.source }}）
          </p>
          <p v-else class="page-desc mt-md">
            尚未获取到 MAC；未收到连接事件时会退化为蓝牙设备标识或当前台账 MAC。
          </p>
        </div>
      </el-form>
    </template>

    <template #footer>
      <el-button @click="closeDialog">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submitForm">
        {{ isCreate ? '创建预设设备' : '保存修改' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useDeviceStore } from '@/composables/useDeviceStore'
import { useDeviceConnection } from '@/composables/useDeviceConnection'
import { useResponsive } from '@/composables/useResponsive'
import { UUID_TYPE_PRESETS } from '@/constants/dictionaries'
import type { BleDeviceUuidUpdatePayload } from '@/types/device'

/**
 * 组件契约：
 * - modelValue 控制弹窗显隐；
 * - deviceId 有值表示编辑，为空表示新增；
 *   deviceId 是 Long 主键的字符串形式（雪花 ID 超出 JS 安全整数，禁止转 number）；
 * - saved 在写入成功后通知父页面刷新列表。
 */
const props = defineProps<{
  modelValue: boolean
  deviceId?: string | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const { state, loadDetail, createDevice, saveDetail } = useDeviceStore()
const { state: connectionState, connectAndFillMac } = useDeviceConnection()
const { isMobile } = useResponsive()

const formRef = ref<FormInstance>()
const loadingDetail = ref(false)
const submitting = ref(false)

/** deviceId 决定是新增还是编辑，避免父页面再传一个重复的 mode 参数 */
const isCreate = computed(() => !props.deviceId)

interface UuidRow {
  uuid: string
  uuidType: string
  uuidDescription: string
}

interface DeviceForm {
  deviceName: string
  deviceMac: string
  isAutoConnect: boolean
  deviceDescription: string
  uuidRows: UuidRow[]
}

/** 每次打开都返回全新对象，避免上一次编辑内容残留 */
function emptyForm(): DeviceForm {
  return {
    deviceName: '',
    deviceMac: '',
    isAutoConnect: false,
    deviceDescription: '',
    uuidRows: [],
  }
}

const form = reactive<DeviceForm>(emptyForm())

/** 连接区域独立维护，不污染表单，直到用户点击“连接并回填” */
const connection = reactive({
  deviceId: '',
  timeoutMs: 5000,
  autoSubscribe: true,
})

const rules: FormRules<DeviceForm> = {
  deviceName: [{ required: true, message: '请输入预设设备名称', trigger: 'blur' }],
}

/** 打开弹窗时按模式初始化：编辑拉详情，新增给一行空白 UUID 预设 */
watch(
  () => props.modelValue,
  async (visible) => {
    if (!visible) return

    Object.assign(form, emptyForm())
    formRef.value?.clearValidate()
    connection.deviceId = ''

    if (!props.deviceId) {
      form.uuidRows.push({ uuid: '', uuidType: 'service', uuidDescription: '' })
      return
    }

    loadingDetail.value = true
    try {
      const detail = await loadDetail(props.deviceId)
      if (!detail) {
        ElMessage.warning('未找到该预设设备，请刷新列表后重试')
        return
      }

      form.deviceName = detail.deviceName
      form.deviceMac = detail.deviceMac ?? ''
      form.isAutoConnect = detail.isAutoConnect
      form.deviceDescription = detail.deviceDescription ?? ''
      form.uuidRows = detail.bleDeviceUuidList.map((item) => ({
        uuid: item.uuid,
        uuidType: item.uuidType,
        uuidDescription: item.uuidDescription ?? '',
      }))
      connection.deviceId = detail.deviceMac || String(detail.id)
    } finally {
      loadingDetail.value = false
    }
  },
)

function addUuidRow(): void {
  form.uuidRows.push({ uuid: '', uuidType: 'service', uuidDescription: '' })
}

function removeUuidRow(index: number): void {
  form.uuidRows.splice(index, 1)
}

/** 连接结果只写入 MAC 输入框，是否保存仍由用户点击“保存修改”决定 */
async function handleFillMac(): Promise<void> {
  const result = await connectAndFillMac(
    connection.deviceId,
    connection.timeoutMs,
    form.deviceMac,
    connection.autoSubscribe,
  )

  if (!result?.mac) {
    ElMessage.warning(connectionState.message || '未获取到 MAC，请手工填写')
    return
  }

  form.deviceMac = result.mac
  ElMessage.success(`已回填 MAC：${result.mac}（来源：${result.source}）`)
}

/** 校验 UUID 行：后端把列表视为必填，且每行 uuid / uuidType 都不能为空 */
function validateUuidRows(): boolean {
  if (form.uuidRows.length === 0) {
    ElMessage.warning('请至少添加一条 UUID 配置')
    return false
  }
  if (form.uuidRows.some((row) => !row.uuid.trim() || !row.uuidType.trim())) {
    ElMessage.warning('UUID 与类型不能为空，请检查填写内容')
    return false
  }
  return true
}

/** 组装 BleDeviceDetailBo：新增不带 id，编辑带上 Long 主键（string 形式） */
async function submitForm(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid || !validateUuidRows()) return

  // 编辑时带上 deviceId 保持契约完整；新增时省略，后端会回填生成的主键
  const bleDeviceUuidList: BleDeviceUuidUpdatePayload[] = form.uuidRows.map((row) => ({
    uuid: row.uuid.trim(),
    uuidType: row.uuidType.trim(),
    uuidDescription: row.uuidDescription.trim(),
    ...(props.deviceId ? { deviceId: props.deviceId } : {}),
  }))

  const basePayload = {
    deviceName: form.deviceName.trim(),
    deviceMac: form.deviceMac.trim() || null,
    isAutoConnect: form.isAutoConnect,
    deviceDescription: form.deviceDescription.trim(),
    bleDeviceUuidList,
  }

  submitting.value = true
  try {
    const success = isCreate.value
      ? await createDevice(basePayload)
      : await saveDetail({ id: props.deviceId as string, ...basePayload })

    if (!success) {
      ElMessage.error(state.error || '保存失败，请查看错误信息')
      return
    }

    ElMessage.success(isCreate.value ? '预设设备已新增' : '预设设备信息已保存')
    emit('saved')
    closeDialog()
  } finally {
    submitting.value = false
  }
}

function handleVisibleChange(value: boolean): void {
  emit('update:modelValue', value)
}

function closeDialog(): void {
  emit('update:modelValue', false)
}
</script>
