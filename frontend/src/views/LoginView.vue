<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { request } from '../api'
import { setLogin, getRememberedUser, setRememberedUser } from '../utils/auth'
import { toast } from '../composables/useFeedback'

const route = useRoute()
const router = useRouter()

const username = ref(getRememberedUser())
const password = ref('')
const remember = ref(true)
const showPwd = ref(false)
const errors = ref({ username: '', password: '' })
const loading = ref(false)

function validate() {
  errors.value = { username: '', password: '' }
  let pass = true
  const u = username.value.trim()
  const p = password.value.trim()

  if (!u) {
    errors.value.username = '请输入用户名'
    pass = false
  } else if (u.length < 3) {
    errors.value.username = '用户名至少 3 个字符'
    pass = false
  }

  if (!p) {
    errors.value.password = '请输入密码'
    pass = false
  } else if (p.length < 6) {
    errors.value.password = '密码长度不能少于 6 位'
    pass = false
  }
  return pass
}

async function submit() {
  if (!validate()) {
    toast('请检查表单填写是否正确', 'warning')
    return
  }

  loading.value = true
  try {
    const res = await request('/user/login', 'post', {
      username: username.value.trim(),
      password: password.value.trim()
    })

    if (res.code === 200) {
      setLogin(res.data.token, res.data.username)
      setRememberedUser(remember.value ? username.value.trim() : '')
      toast('登录成功，正在进入首页…', 'success', 1200)

      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
      const safeRedirect = redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/index'
      setTimeout(() => router.replace(safeRedirect), 600)
    } else {
      toast(res.msg, 'error')
    }
  } catch (e) {
    // 统一错误已在请求层提示
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-top">
    <RouterLink class="brand" to="/login">
      <span class="logo">记</span>
      <span>个人记账本<small>BILL BOOK</small></span>
    </RouterLink>
  </div>

  <main class="auth-main">
    <section class="auth-intro">
      <span class="eyebrow">作品展示</span>
      <h1>随手记一笔，<br>让每一分钱<em>都有迹可循</em></h1>
      <p class="lead">记录每天的收支、按月查看趋势、分析钱花在了哪里。所有数据保存在数据库中，刷新浏览器也不会丢失。</p>

      <div class="auth-feature">
        <div class="fi">📝</div>
        <div><div class="ft">快速记账</div><div class="fd">收入支出分类记录，3 秒记完一笔</div></div>
      </div>
      <div class="auth-feature">
        <div class="fi">📊</div>
        <div><div class="ft">收支统计</div><div class="fd">总览、月度趋势、分类占比一目了然</div></div>
      </div>
      <div class="auth-feature">
        <div class="fi">🔍</div>
        <div><div class="ft">条件筛选</div><div class="fd">按日期区间、收支类型、关键字查账单</div></div>
      </div>
    </section>

    <section class="auth-card">
      <h2>欢迎回来</h2>
      <p class="sub">登录后即可查看和记录你的账单</p>

      <form novalidate @submit.prevent="submit">
        <div class="form-row">
          <label for="username">用户名</label>
          <div class="input-icon">
            <span class="ico">👤</span>
            <input id="username" v-model="username" class="input" :class="{ error: errors.username }"
                   type="text" placeholder="请输入用户名" autocomplete="username"
                   @input="errors.username = ''">
          </div>
          <div class="tip-error">{{ errors.username }}</div>
        </div>

        <div class="form-row">
          <label for="password">密码</label>
          <div class="input-icon">
            <span class="ico">🔒</span>
            <input id="password" v-model="password" class="input" :class="{ error: errors.password }"
                   :type="showPwd ? 'text' : 'password'" placeholder="请输入密码" autocomplete="current-password"
                   @input="errors.password = ''">
            <button type="button" class="toggle-pwd" @click="showPwd = !showPwd">{{ showPwd ? '隐藏' : '显示' }}</button>
          </div>
          <div class="tip-error">{{ errors.password }}</div>
        </div>

        <div class="auth-foot">
          <label><input v-model="remember" type="checkbox"> 记住用户名</label>
          <RouterLink to="/register">忘记密码？</RouterLink>
        </div>

        <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
          {{ loading ? '登录中…' : '登 录' }}
        </button>
      </form>

      <div class="auth-switch">还没有账号？<RouterLink to="/register">立即注册</RouterLink></div>

      <div class="auth-tip">测试账号：<b>admin</b> / <b>123456</b></div>
    </section>
  </main>
</template>
