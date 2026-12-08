<script setup lang="ts" generic="T extends { id: string | number }">
import { useResponsive } from '@/composables/useResponsive'

defineProps<{
  rows: T[]
  columns: { prop: keyof T & string; label: string }[]
}>()

const { isMobile } = useResponsive()
</script>

<template>
  <el-table v-if="!isMobile" :data="rows" border style="width: 100%">
    <el-table-column
      v-for="column in columns"
      :key="column.prop"
      :prop="column.prop"
      :label="column.label"
      min-width="120"
      show-overflow-tooltip
    />
  </el-table>

  <div v-else class="mobile-record-list">
    <el-card v-for="row in rows" :key="row.id" class="mobile-record">
      <div v-for="column in columns" :key="column.prop" class="record-field">
        <span class="record-label">{{ column.label }}</span>
        <span class="record-value">{{ row[column.prop] }}</span>
      </div>
      <slot name="mobile-actions" :row="row" />
    </el-card>
    <el-empty v-if="rows.length === 0" description="暂无数据" />
  </div>
</template>
