<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useAgentStore } from '@/composables/useAgentStore'

const { bootstrap, dispose } = useAgentStore()

onMounted(() => {
  void bootstrap()
})

onUnmounted(() => {
  dispose()
})
</script>

<template>
  <RouterView />
</template>
