<template>
  <div>
    <PageHeader title="请求记录" description="自动记录最近 50 次 HTTP 调用，便于排查接口问题。">
      <template #actions>
        <el-button @click="clearLogs">清空记录</el-button>
      </template>
    </PageHeader>

    <section class="panel">
      <el-table :data="logs" stripe empty-text="暂无请求记录" style="width: 100%">
        <el-table-column prop="time" label="时间" width="110" />
        <el-table-column prop="method" label="方法" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="row.method === 'POST' ? 'primary' : 'success'">
              {{ row.method }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="结果" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'success' ? 'success' : 'danger'">
              {{ row.status === 'success' ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="code" label="状态码" width="90" />
        <el-table-column prop="durationMs" label="耗时" width="90">
          <template #default="{ row }">{{ row.durationMs }} ms</template>
        </el-table-column>
        <el-table-column prop="url" label="请求地址" min-width="320">
          <template #default="{ row }">
            <span class="mono">{{ row.url }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="message" label="说明" min-width="160" />
      </el-table>
    </section>

    <p class="page-desc mt-md">
      记录由 api/http.ts 统一写入；页面只读取，不参与请求过程，因此调试逻辑与业务代码是解耦的。
    </p>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import { useRequestLog } from '@/composables/useRequestLog'

const { logs, clearLogs } = useRequestLog()
</script>
