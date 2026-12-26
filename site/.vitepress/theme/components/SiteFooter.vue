<script setup lang="ts">
import PluginVersion from './PluginVersion.vue'
</script>

<template>
  <footer class="dl-footer">
    <div class="dl-footer-inner">
      <nav class="dl-footer-links" aria-label="页脚">
        <a href="/about.html#许可">许可证</a>
        <span aria-hidden="true">·</span>
        <a href="https://github.com/xyztony999/deck-loop" target="_blank" rel="noopener">源码仓库</a>
        <span aria-hidden="true">·</span>
        <a href="https://github.com/xyztony999/deck-loop/issues" target="_blank" rel="noopener">问题反馈</a>
      </nav>
      <p class="dl-footer-version"><PluginVersion /></p>
    </div>
  </footer>
</template>
