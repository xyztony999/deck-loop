<script setup lang="ts">
import SearchButton from './SearchButton.vue'
</script>

<template>
  <div class="dl-notfound">
    <p class="dl-notfound-code">404</p>
    <h1 class="dl-notfound-title">页面不存在</h1>
    <p class="dl-notfound-desc">这个地址没有对应页面。可以搜索，或从下面的入口重新开始。</p>
    <nav class="dl-notfound-links" aria-label="页面入口">
      <a href="/">返回首页</a>
      <a href="/guide/">打开指南</a>
      <a href="/api/">打开 API 参考</a>
    </nav>
    <SearchButton />
  </div>
</template>
