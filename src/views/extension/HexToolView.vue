<template>
  <div>
    <PageHeader
      title="HEX 工具"
      description="十六进制字符串与字节数组互转，供特征值写入命令使用。"
    />

    <section class="panel">
      <el-form label-position="top">
        <el-form-item label="输入 HEX 字符串（支持空格、逗号、0x 前缀）">
          <el-input
            v-model="input"
            type="textarea"
            :rows="4"
            placeholder="例如：01 A3 FF 或 0x01,0xA3,0xFF"
          />
        </el-form-item>
      </el-form>

      <el-alert
        v-if="input && !isValid"
        title="HEX 格式不合法：请确保只包含 0-9 / A-F，且字符总数为偶数。"
        type="error"
        show-icon
        class="mt-md"
      />

      <h3 class="panel-title mt-lg">转换结果</h3>
      <div class="kv-list">
        <div class="kv-row">
          <span class="kv-label">规范化 HEX</span>
          <span class="kv-value mono">{{ normalized }}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">字节数</span>
          <span class="kv-value">{{ bytes.length }}</span>
        </div>
      </div>

      <pre class="code-block mt-md">{{ byteArrayText }}</pre>

      <div class="toolbar mt-md">
        <el-button :disabled="!isValid" @click="copy(normalized)">复制 HEX</el-button>
        <el-button :disabled="!isValid" @click="copy(byteArrayText)">复制字节数组</el-button>
      </div>

      <p class="page-desc mt-lg">
        在“通信控制 / 特征值”中执行写入时，前端会把这里的字节数组作为 Java byte[] 的 JSON 表示提交。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'
import { hexToBytes, isValidHex, normalizeHex } from '@/utils/hex'

const input = ref('01 A3 FF')

const isValid = computed(() => isValidHex(input.value))
const normalized = computed(() => normalizeHex(input.value))
const bytes = computed(() => hexToBytes(input.value))
const byteArrayText = computed(() => JSON.stringify(bytes.value))

async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制到剪贴板')
  } catch {
    ElMessage.error('复制失败，请手动选择文本复制')
  }
}
</script>
