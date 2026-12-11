<template>
  <div>
    <PageHeader title="接口映射" description="前端 API 方法与 Java 控制器端点的逐一对应关系。" />

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="开发环境的 /api 前缀由 Vite 代理移除；生产环境需由 Nginx 等网关做同样转发。"
      class="mt-md"
    />

    <section class="panel">
      <el-table :data="ENDPOINT_DOCS" stripe empty-text="暂无接口登记" style="width: 100%">
        <el-table-column prop="name" label="前端能力" min-width="140" />
        <el-table-column prop="controller" label="Java 控制器" min-width="180" />
        <el-table-column label="方法" width="90">
          <template #default="{ row }">
            <el-tag :type="methodTagType(row.method)" size="small">{{ row.method }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="后端路径" min-width="220">
          <template #default="{ row }">
            <span class="mono">{{ row.path }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="params" label="关键参数" min-width="220" />
        <el-table-column prop="result" label="返回" min-width="180" />
        <el-table-column prop="note" label="实现状态" min-width="220" />
      </el-table>
    </section>

    <section class="panel">
      <h3 class="panel-title">信封约定</h3>
      <pre class="code-block">{{ envelopeSample }}</pre>
    </section>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import { ENDPOINT_DOCS } from '@/constants/apiEndpoints'

/** 根据 HTTP 方法返回 Element Plus 标签类型 */
function methodTagType(method: string): 'success' | 'primary' | 'warning' {
  if (method === 'GET') return 'success'
  if (method === 'POST') return 'primary'
  return 'warning'
}

const envelopeSample = `// R<T>：单对象 / 列表 / 布尔结果
{
  "code": 200,
  "message": "操作成功",
  "data": { ... }
}

// PageVo<T>：分页结果，code 可为空
{
  "total": 26,
  "data": [ ... ]
}`
</script>
