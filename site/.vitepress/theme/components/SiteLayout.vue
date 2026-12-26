<script setup lang="ts">
import DefaultTheme from 'vitepress/theme-without-fonts'
import { useData } from 'vitepress'
import GeneratedNotice from './GeneratedNotice.vue'
import NotFoundView from './NotFoundView.vue'
import SiteFooter from './SiteFooter.vue'

const DefaultLayout = DefaultTheme.Layout
const { frontmatter } = useData()
</script>

<template>
  <DefaultLayout>
    <template #doc-before>
      <GeneratedNotice v-if="frontmatter.generated === true" />
    </template>
    <template #not-found>
      <NotFoundView />
    </template>
    <template #layout-bottom>
      <SiteFooter />
    </template>
  </DefaultLayout>
</template>
