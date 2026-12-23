<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { request } from '../api'
import { setRememberedUser } from '../utils/auth'
import { toast } from '../composables/useFeedback'

const router = useRouter()

const username = ref('')
const password = ref('')
const password2 = ref('')
const agree = ref(true)
const showPwd1 = ref(false)
const showPwd2 = ref(false)
const errors = ref({ username: '', password: '', password2: '' })
const loading = ref(false)

const strengthLevel = computed(() => {
  const v = password.value
  if (v.length < 6) return 0
  let level = 1
  if (/[a-zA-Z]/.test(v) && /\d/.test(v)) level = 2
  if (level === 2 && (/[^a-zA-Z0-9]/.test(v) || v.length >= 10)) level = 3
  return level
})
const strengthText = computed(() => ['密码强度', '弱', '中', '强'][strengthLevel.value])

function validate() {
  errors.value = { username: '', password: '', password2: '' }
  let pass = true
  const u = username.value.trim()
  const p = password.value.trim()
  const p2 = password2.value.trim()

  if (!u) {
    errors.value.username = '请输入用户名'; pass = false
  } else if (u.length < 3 || u.length > 20) {
    errors.value.username = '用户名需为 3~20 个字符'; pass = false
  } else if (!/^[\u4e00-\u9fa5a-zA-Z0-9_]+$/.test(u)) {
    errors.value.username = '用户名只能包含中文、字母、数字和下划线'; pass = false
  }

  if (!p) {
    errors.value.password = '请输入密码'; pass = false
  } else if (p.length < 6) {
    errors.value.password = '密码长度不能少于 6 位'; pass = false
  }

  if (!p2) {
    errors.value.password2 = '请再次输入密码'; pass = false
  } else if (p !== p2) {
    errors.value.password2 = '两次输入的密码不一致'; pass = false
  }

  if (!agree.value) {
    toast('请先勾选同意用户协议', 'warning'); pass = false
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
    const res = await request('/user/register', 'post', {
      username: username.value.trim(),
      password: password.value.trim()
    })

    if (res.code === 200) {
      toast('注册成功，正在跳转登录页…', 'success', 1500)
      setRememberedUser(username.value.trim())
      setTimeout(() => router.replace({ name: 'login' }), 900)
    } else {
      toast(res.msg, 'error')
      errors.value.username = res.msg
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
      <span class="eyebrow">新用户注册</span>
      <h1>创建一个账号，<br>开始管理<em>你的钱袋子</em></h1>
      <p class="lead">注册后即可录入收入与支出、按日期筛选账单、查看月度收支趋势与分类占比。</p>

      <div class="auth-feature">
        <div class="fi">🔐</div>
        <div><div class="ft">密码加密存储</div><div class="fd">数据库中不保存明文密码</div></div>
      </div>
      <div class="auth-feature">
        <div class="fi">🧱</div>
        <div><div class="ft">数据持久化</div><div class="fd">账单写入 MySQL，刷新不丢失</div></div>
      </div>
      <div class="auth-feature">
        <div class="fi">🛡️</div>
        <div><div class="ft">登录鉴权</div><div class="fd">未登录无法访问记账业务页面</div></div>
      </div>
    </section>

    <section class="auth-card">
      <h2>注册新账号</h2>
      <p class="sub">只需用户名和密码，10 秒完成</p>

      <form novalidate @submit.prevent="submit">
        <div class="form-row">
          <label for="username">用户名<span class="req">*</span></label>
          <div class="input-icon">
            <span class="ico">👤</span>
            <input id="username" v-model="username" class="input" :class="{ error: errors.username }"
                   type="text" placeholder="3~20 个字符" autocomplete="username"
                   @input="errors.username = ''">
          </div>
          <div class="tip-error">{{ errors.username }}</div>
        </div>

        <div class="form-row">
          <label for="password">密码<span class="req">*</span></label>
          <div class="input-icon">
            <span class="ico">🔒</span>
            <input id="password" v-model="password" class="input" :class="{ error: errors.password }"
                   :type="showPwd1 ? 'text' : 'password'" placeholder="不少于 6 位" autocomplete="new-password"
                   @input="errors.password = ''">
            <button type="button" class="toggle-pwd" @click="showPwd1 = !showPwd1">{{ showPwd1 ? '隐藏' : '显示' }}</button>
          </div>
          <div class="pwd-strength" id="strength" :data-level="strengthLevel">
            <div class="bars"><i></i><i></i><i></i></div>
            <span class="txt">{{ strengthText }}</span>
          </div>
          <div class="tip-error">{{ errors.password }}</div>
        </div>

        <div class="form-row">
          <label for="password2">确认密码<span class="req">*</span></label>
          <div class="input-icon">
            <span class="ico">🔒</span>
            <input id="password2" v-model="password2" class="input" :class="{ error: errors.password2 }"
                   :type="showPwd2 ? 'text' : 'password'" placeholder="请再次输入密码" autocomplete="new-password"
                   @input="errors.password2 = ''">
            <button type="button" class="toggle-pwd" @click="showPwd2 = !showPwd2">{{ showPwd2 ? '隐藏' : '显示' }}</button>
          </div>
          <div class="tip-error">{{ errors.password2 }}</div>
        </div>

        <div class="auth-foot">
          <label><input v-model="agree" type="checkbox"> 我已阅读并同意《用户协议》</label>
        </div>

        <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
          {{ loading ? '注册中…' : '注 册' }}
        </button>
      </form>

      <div class="auth-switch">已有账号？<RouterLink to="/login">返回登录</RouterLink></div>
    </section>
  </main>
</template>
