<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from './components/AppHeader.vue'
import AppFooter from './components/AppFooter.vue'
import FeedbackHost from './components/FeedbackHost.vue'

const route = useRoute()
const showLayout = computed(() => !route.meta.public)
</script>

<template>
  <AppHeader v-if="showLayout" />
  <RouterView />
  <AppFooter v-if="showLayout" />
  <FeedbackHost />
</template>
