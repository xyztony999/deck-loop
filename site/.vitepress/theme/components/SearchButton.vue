<script setup lang="ts">
withDefaults(defineProps<{ label?: string }>(), { label: '搜索' })

// 打开 VitePress 内置搜索弹层：与顶栏同一入口（全局 / 快捷键监听）
function openSearch(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
}
</script>

<template>
  <button type="button" class="dl-search-button" @click="openSearch">{{ label }}</button>
</template>
