<script setup lang="ts">
// 插件版本由 VitePress 配置在构建期从 marketplace.json 读取并注入；正文不写死版本号
const version: string = __DL_PLUGIN_VERSION__
</script>

<template>
  <span class="dl-plugin-version">插件版本 v{{ version }}</span>
</template>
