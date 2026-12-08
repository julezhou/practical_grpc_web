<script setup lang="ts">
import { computed } from 'vue'
import { useResponsive } from '@/composables/useResponsive'

defineProps<{ modelValue: boolean; title?: string }>()
defineEmits<{ (event: 'update:modelValue', value: boolean): void }>()
const { isMobile } = useResponsive()
const dialogWidth = computed(() => (isMobile.value ? 'calc(100vw - 24px)' : '600px'))
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    :width="dialogWidth"
    :close-on-click-modal="false"
    :append-to-body="true"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <slot />
    <template #footer>
      <slot name="footer" />
    </template>
  </el-dialog>
</template>
