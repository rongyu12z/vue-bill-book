<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getUsername, clearLogin } from '../utils/auth'
import { toast, confirmBox } from '../composables/useFeedback'

const route = useRoute()
const router = useRouter()

const navItems = [
  { key: 'index', to: '/index', text: '首页总览' },
  { key: 'addBill', to: '/addBill', text: '记一笔' },
  { key: 'billList', to: '/billList', text: '账单列表' },
  { key: 'statistic', to: '/statistic', text: '统计分析' }
]

const username = computed(() => getUsername() || '同学')
const avatar = computed(() => username.value.slice(0, 1).toUpperCase())

async function logout() {
  const yes = await confirmBox('确定要退出登录吗？')
  if (!yes) return
  clearLogin()
  toast('已安全退出', 'success')
  setTimeout(() => router.replace({ name: 'login' }), 500)
}
</script>

<template>
  <header class="app-header">
    <div class="inner">
      <RouterLink class="brand" to="/index">
        <span class="logo">记</span>
        <span>个人记账本<small>BILL BOOK</small></span>
      </RouterLink>
      <nav class="nav-menu">
        <RouterLink
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          :class="{ active: route.meta.nav === item.key }"
        >{{ item.text }}</RouterLink>
      </nav>
      <div class="header-user">
        <span class="avatar">{{ avatar }}</span>
        <span class="name">{{ username }}</span>
        <button class="btn btn-sm" @click="logout">退出</button>
      </div>
    </div>
  </header>
</template>
