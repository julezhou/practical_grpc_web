<template>
  <div>
    <PageHeader
      title="字段字典"
      description="名词定义、预设设备字段与 UUID 类型释义，统一前端展示口径。"
    />

    <section class="panel">
      <h3 class="panel-title">名词定义</h3>
      <el-table :data="terms" stripe>
        <el-table-column prop="term" label="名词" width="140" />
        <el-table-column prop="meaning" label="含义" min-width="320" />
        <el-table-column prop="scope" label="界面归属" min-width="220" />
      </el-table>
    </section>

    <section class="panel">
      <h3 class="panel-title">UUID 类型建议值</h3>
      <p class="page-desc">后端按普通字符串存储，以下值仅用于下拉建议与中文展示。</p>
      <el-table :data="UUID_TYPE_PRESETS" stripe class="mt-md">
        <el-table-column prop="value" label="后端值" min-width="180">
          <template #default="{ row }">
            <span class="mono">{{ row.value }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="label" label="中文名称" min-width="220" />
      </el-table>
      <el-alert
        type="info"
        show-icon
        :closable="false"
        class="mt-md"
        title="四种核心用途：服务 UUID 用于扫描过滤与 mac+服务精准定位；读取 UUID 用于接收设备数据；写入 UUID 用于向设备发送数据；特征值 UUID 为兼容旧配置的通用项。"
      />
    </section>

    <section class="panel">
      <h3 class="panel-title">预设设备字段</h3>
      <el-table :data="deviceFields" stripe>
        <el-table-column prop="field" label="字段" width="180">
          <template #default="{ row }">
            <span class="mono">{{ row.field }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="label" label="含义" min-width="160" />
        <el-table-column prop="note" label="说明" min-width="300" />
      </el-table>
    </section>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import { UUID_TYPE_PRESETS } from '@/constants/dictionaries'

/**
 * 名词定义：全站统一口径，避免“预设设备”与“蓝牙设备”混用。
 * - 预设设备：BleDeviceController / BleDeviceUuidController 管理的台账配置，归属「设备管理」；
 * - 蓝牙设备：Python Agent 扫描发现的真实周边设备，是「蓝牙设备」页与通信控制命令的操作对象。
 */
const terms = [
  {
    term: '预设设备',
    meaning:
      'Java 网关 SQLite 台账中预先登记的设备配置（名称、MAC、UUID、连接模式），由 BleDeviceController / BleDeviceUuidController 管理。',
    scope: '设备管理（增删改）、工作台统计、字段字典、UUID 查询',
  },
  {
    term: '蓝牙设备',
    meaning:
      'Python Agent 通过 BLE 扫描发现的真实周边设备，以 MAC/蓝牙设备 ID 标识；扫描、连接、断开与 GATT 读写均针对它。',
    scope: '蓝牙设备（实时浏览）、通信控制（扫描控制、连接管理、特征值）',
  },
]

/** 预设设备字段字典，字段含义对齐 Java BleDeviceVo / BleDeviceDetailVo */
const deviceFields = [
  { field: 'id', label: '预设设备 ID', note: '数据库主键（Long），UUID 表通过 device_id 关联' },
  { field: 'deviceName', label: '预设设备名称', note: '支持按名称模糊查询' },
  {
    field: 'deviceMac',
    label: 'MAC 地址',
    note: '支持按地址模糊查询；作为目标蓝牙设备的 deviceId 使用',
  },
  { field: 'isAutoConnect', label: '自动连接', note: '布尔值，展示时转为“自动连接/手动连接”' },
  { field: 'deviceDescription', label: '预设设备描述', note: '备注信息，可为空' },
  {
    field: 'createTime',
    label: '创建时间',
    note: '后端 Date，前端统一格式化为 yyyy-MM-dd HH:mm:ss',
  },
  { field: 'updateTime', label: '更新时间', note: '保存预设设备后由数据库或后端更新' },
  { field: 'bleDeviceUuidList', label: 'UUID 列表', note: '仅详情接口返回；保存时覆盖式写回' },
]
</script>
