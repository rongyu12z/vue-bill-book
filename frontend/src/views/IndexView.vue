<script setup>
import { computed, onMounted, ref } from 'vue'
import { request } from '../api'
import { fmtMoney, fmtSigned } from '../utils/format'
import { categoryIcon } from '../utils/categories'
import { toast } from '../composables/useFeedback'

const stat = ref({
  totalIncome: 0, totalPay: 0, balance: 0, totalCount: 0,
  monthIncome: 0, monthPay: 0, monthCount: 0, monthBalance: 0
})
const recent = ref([])
const recentError = ref(false)
const loading = ref(true)

const now = new Date()
const greeting = `${now.getFullYear()}年${now.getMonth() + 1}月 · 以下是你的收支概况`
const monthLabel = `${now.getMonth() + 1} 月`

const monthRate = computed(() => {
  const d = stat.value
  if (d.monthIncome > 0) return Math.min(100, Math.round((d.monthPay / d.monthIncome) * 100))
  return d.monthPay > 0 ? 100 : 0
})

async function loadStat() {
  try {
    const res = await request('/bill/stat', 'get')
    if (res.code !== 200) return toast(res.msg, 'error')
    stat.value = res.data
  } catch (e) {
    recentError.value = true
  }
}

async function loadRecent() {
  try {
    const res = await request('/bill/list', 'get', { page: 1, pageSize: 6 })
    if (res.code === 200) recent.value = res.data.list || []
  } catch (e) {
    recentError.value = true
  }
}

onMounted(async () => {
  await Promise.all([loadStat(), loadRecent()])
  loading.value = false
})
</script>

<template>
  <main class="main">
    <div class="container">
      <div class="page-head">
        <div>
          <h2>记账总览</h2>
          <div class="desc">{{ greeting }}</div>
        </div>
        <RouterLink class="btn btn-primary" to="/addBill">+ 记一笔</RouterLink>
      </div>

      <section class="grid grid-4">
        <div class="stat-card income">
          <div class="label">总收入</div>
          <div class="value">{{ fmtMoney(stat.totalIncome) }}<span class="unit">元</span></div>
          <div class="sub">共 {{ stat.totalCount }} 笔记录</div>
        </div>
        <div class="stat-card expense">
          <div class="label">总支出</div>
          <div class="value">{{ fmtMoney(stat.totalPay) }}<span class="unit">元</span></div>
          <div class="sub">共 {{ stat.totalCount }} 笔记录</div>
        </div>
        <div class="stat-card">
          <div class="label">总结余</div>
          <div class="value">{{ fmtMoney(stat.balance) }}<span class="unit">元</span></div>
          <div class="sub">{{ stat.balance >= 0 ? '收支平衡，继续保持 👍' : '支出已超过收入' }}</div>
        </div>
        <div class="stat-card">
          <div class="label">累计账单</div>
          <div class="value">{{ stat.totalCount }}<span class="unit">笔</span></div>
          <div class="sub">收入与支出合计</div>
        </div>
      </section>

      <section class="grid grid-2-1 section-gap">
        <div class="card">
          <div class="card-head">
            <h3>最近账单</h3>
            <RouterLink class="more" to="/billList">查看全部 →</RouterLink>
          </div>
          <div class="recent-list">
            <div v-if="loading" class="loading">加载中…</div>
            <div v-else-if="recentError" class="empty">
              <div class="ico">⚠️</div>
              <div>数据加载失败，请确认后端服务已启动</div>
            </div>
            <template v-else-if="recent.length">
              <div v-for="item in recent" :key="item.id" class="bill-item">
                <div class="dot" :class="Number(item.type) === 1 ? 'income' : 'expense'">
                  {{ categoryIcon(item.type, item.category) }}
                </div>
                <div class="meta">
                  <div class="t1">{{ item.category }}{{ item.remark ? ' · ' + item.remark : '' }}</div>
                  <div class="t2">{{ item.bill_date }} · {{ Number(item.type) === 1 ? '收入' : '支出' }}</div>
                </div>
                <div class="amt" :class="Number(item.type) === 1 ? 'income' : 'expense'">
                  {{ fmtSigned(item.money, item.type) }}
                </div>
              </div>
            </template>
            <div v-else class="empty">
              <div class="ico">🗒️</div>
              <div>还没有任何账单，去记第一笔吧</div>
              <div class="empty-actions"><RouterLink class="btn btn-primary btn-sm" to="/addBill">立即记一笔</RouterLink></div>
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card-head">
              <h3>本月收支概览</h3>
              <span class="badge gray">{{ monthLabel }}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.88rem;color:var(--text-sub)">
              <span>收入 <b style="color:var(--income)">{{ fmtMoney(stat.monthIncome) }}</b></span>
              <span>支出 <b style="color:var(--expense)">{{ fmtMoney(stat.monthPay) }}</b></span>
            </div>
            <div class="progress"><i :style="{ width: monthRate + '%' }"></i></div>
            <div style="display:flex;justify-content:space-between;font-size:0.82rem;color:var(--text-muted)">
              <span>{{ stat.monthCount > 0 ? `本月已记 ${stat.monthCount} 笔，结余 ${fmtMoney(stat.monthBalance)} 元` : '本月还没有记账哦' }}</span>
              <span>支出占比 {{ monthRate }}%</span>
            </div>
          </div>

          <div class="card" style="margin-top:18px">
            <div class="card-head"><h3>快捷操作</h3></div>
            <div class="quick-actions">
              <RouterLink class="quick-btn" to="/addBill?type=1"><span class="ico">💰</span><span>记收入</span></RouterLink>
              <RouterLink class="quick-btn" to="/addBill?type=2"><span class="ico">🧾</span><span>记支出</span></RouterLink>
              <RouterLink class="quick-btn" to="/billList"><span class="ico">📋</span><span>账单列表</span></RouterLink>
              <RouterLink class="quick-btn" to="/statistic"><span class="ico">📊</span><span>统计分析</span></RouterLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  </main>
</template>
