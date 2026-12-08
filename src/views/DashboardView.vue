<script setup lang="ts">
import { ref } from 'vue'
import ResponsiveTable from '@/components/ResponsiveTable.vue'
import ResponsiveDialog from '@/components/ResponsiveDialog.vue'

const dialogVisible = ref(false)
const rows = ref([
  { id: 1, name: '示例任务 A', status: '处理中', createdAt: '2026-12-08 10:00' },
  { id: 2, name: '示例任务 B', status: '已完成', createdAt: '2026-12-08 09:30' },
  { id: 3, name: '示例任务 C', status: '待处理', createdAt: '2026-12-08 09:00' },
])
const columns = [
  { prop: 'name', label: '任务名称' },
  { prop: 'status', label: '状态' },
  { prop: 'createdAt', label: '创建时间' },
] as const
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>工作台</h1>
      <p>这是一个可在手机、平板和电脑上自适应的示例页面。</p>
    </div>
    <el-button type="primary" @click="dialogVisible = true">新建任务</el-button>
  </section>

  <section class="stat-grid">
    <el-card>
      <div class="stat-label">任务总数</div>
      <div class="stat-value">128</div>
    </el-card>
    <el-card>
      <div class="stat-label">处理中</div>
      <div class="stat-value">12</div>
    </el-card>
    <el-card>
      <div class="stat-label">已完成</div>
      <div class="stat-value">108</div>
    </el-card>
  </section>

  <el-card class="table-panel">
    <template #header><strong>最近任务</strong></template>
    <ResponsiveTable :rows="rows" :columns="[...columns]" />
  </el-card>

  <ResponsiveDialog v-model="dialogVisible" title="新建任务">
    <el-form label-position="top">
      <el-form-item label="任务名称">
        <el-input placeholder="请输入任务名称" />
      </el-form-item>
      <el-form-item label="任务说明">
        <el-input type="textarea" :rows="3" placeholder="请输入任务说明" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="dialogVisible = false">确定</el-button>
    </template>
  </ResponsiveDialog>
</template>
