<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Chart, registerables } from 'chart.js'
import { request } from '../api'
import { fmtMoney } from '../utils/format'
import { categoryIcon } from '../utils/categories'
import { toast } from '../composables/useFeedback'

Chart.register(...registerables)
Chart.defaults.font.family = '"PingFang SC","Microsoft YaHei",Arial,sans-serif'
Chart.defaults.color = '#5b6474'
Chart.defaults.plugins.legend.labels.boxWidth = 12
Chart.defaults.plugins.legend.labels.boxHeight = 12
Chart.defaults.plugins.legend.labels.usePointStyle = true

const INCOME_COLOR = '#e0433a'
const PAY_COLOR = '#00a870'
const PALETTE = ['#4f6ef7', '#f59e0b', '#00a870', '#e0433a', '#8b5cf6',
                 '#06b6d4', '#ec4899', '#84cc16', '#64748b', '#f97316']

const months = ref(6)
const stat = ref({
  totalIncome: 0, totalPay: 0, balance: 0, totalCount: 0,
  monthIncome: 0, monthPay: 0, monthCount: 0, monthBalance: 0
})
const avgPay = ref('0.00')
const subAvg = ref('按统计区间计算')
const catRows = ref([])
const catTotal = computed(() => catRows.value.reduce((s, r) => s + Number(r.money), 0))
const catCountTotal = computed(() => catRows.value.reduce((s, r) => s + Number(r.count), 0))
const maxCategory = computed(() => catRows.value.length ? catRows.value[0].category : '')
const rate = computed(() => {
  const d = stat.value
  if (d.totalIncome > 0) return Math.round((d.totalPay / d.totalIncome) * 100)
  return d.totalPay > 0 ? 100 : 0
})

const trendCanvas = ref(null)
const ratioCanvas = ref(null)
const catCanvas = ref(null)
const trendLoading = ref(true)
const catLoading = ref(true)
const charts = {}

function yTick(v) {
  if (v >= 10000) return (v / 10000).toFixed(1).replace('.0', '') + '万'
  return v
}

function drawRatio(income, pay) {
  if (!ratioCanvas.value) return
  if (charts.ratio) charts.ratio.destroy()
  const total = Number(income) + Number(pay)
  charts.ratio = new Chart(ratioCanvas.value, {
    type: 'doughnut',
    data: {
      labels: ['收入', '支出'],
      datasets: [{
        data: [Number(income), Number(pay)],
        backgroundColor: [INCOME_COLOR, PAY_COLOR],
        borderWidth: 3,
        borderColor: '#fff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: c => {
              const percent = total > 0 ? ((c.parsed / total) * 100).toFixed(1) : '0.0'
              return ` ${c.label}：${fmtMoney(c.parsed)} 元（${percent}%）`
            }
          }
        }
      }
    }
  })
}

async function loadStat() {
  try {
    const res = await request('/bill/stat', 'get')
    if (res.code !== 200) return toast(res.msg, 'error')
    stat.value = res.data
    drawRatio(res.data.totalIncome, res.data.totalPay)
  } catch (e) {
    // 统一错误已在请求层提示
  }
}

async function loadTrend() {
  trendLoading.value = true
  try {
    const res = await request('/bill/stat/monthly', 'get', { months: months.value })
    if (res.code !== 200) return
    const rows = res.data || []
    const labels = rows.map(r => r.month.slice(5) + ' 月')
    avgPay.value = fmtMoney(rows.length ? rows.reduce((s, r) => s + Number(r.pay), 0) / rows.length : 0)

    if (charts.trend) charts.trend.destroy()
    if (!trendCanvas.value) return
    charts.trend = new Chart(trendCanvas.value, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: '收入',
            data: rows.map(r => r.income),
            backgroundColor: 'rgba(224, 67, 58, 0.85)',
            borderRadius: 6,
            maxBarThickness: 26
          },
          {
            label: '支出',
            data: rows.map(r => r.pay),
            backgroundColor: 'rgba(0, 168, 112, 0.85)',
            borderRadius: 6,
            maxBarThickness: 26
          },
          {
            label: '结余',
            type: 'line',
            data: rows.map(r => Number(r.income) - Number(r.pay)),
            borderColor: '#4f6ef7',
            backgroundColor: '#4f6ef7',
            borderWidth: 2,
            tension: 0.35,
            pointRadius: 3,
            pointBackgroundColor: '#fff',
            pointBorderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: c => ` ${c.dataset.label}：${fmtMoney(c.parsed.y)} 元` } }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#eef1f7' }, ticks: { callback: yTick } },
          x: { grid: { display: false } }
        }
      }
    })
  } catch (e) {
    // 统一错误已在请求层提示
  } finally {
    trendLoading.value = false
  }
}

async function loadCategory() {
  catLoading.value = true
  try {
    const res = await request('/bill/stat/category', 'get', { type: 2 })
    if (res.code !== 200) return
    const rows = res.data || []
    catRows.value = rows
    subAvg.value = rows.length ? `最大开销：${rows[0].category}` : '按统计区间计算'

    if (charts.cat) charts.cat.destroy()
    if (!rows.length || !catCanvas.value) return
    const total = rows.reduce((s, r) => s + Number(r.money), 0)

    charts.cat = new Chart(catCanvas.value, {
      type: 'bar',
      data: {
        labels: rows.map(r => r.category),
        datasets: [{
          label: '支出金额',
          data: rows.map(r => r.money),
          backgroundColor: rows.map((r, i) => PALETTE[i % PALETTE.length] + 'd9'),
          borderRadius: 6,
          maxBarThickness: 22
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: c => ` ${fmtMoney(c.parsed.x)} 元 · 占比 ${((c.parsed.x / total) * 100).toFixed(1)}%`
            }
          }
        },
        scales: {
          x: { beginAtZero: true, grid: { color: '#eef1f7' }, ticks: { callback: yTick } },
          y: { grid: { display: false } }
        }
      }
    })
  } catch (e) {
    // 统一错误已在请求层提示
  } finally {
    catLoading.value = false
  }
}

function loadAll() {
  loadStat()
  loadTrend()
  loadCategory()
}

onMounted(() => loadAll())
onUnmounted(() => {
  Object.values(charts).forEach(c => c?.destroy())
})
</script>

<template>
  <main class="main">
    <div class="container">
      <div class="page-head">
        <div>
          <h2>统计分析</h2>
          <div class="desc">查看收支总览、月度变化趋势与支出分类构成</div>
        </div>
        <div class="range-picker">
          <span class="label">统计区间</span>
          <select v-model.number="months" class="select" @change="loadAll">
            <option :value="3">近 3 个月</option>
            <option :value="6">近 6 个月</option>
            <option :value="12">近 12 个月</option>
          </select>
        </div>
      </div>

      <section class="grid grid-4">
        <div class="stat-card income">
          <div class="label">累计收入</div>
          <div class="value">{{ fmtMoney(stat.totalIncome) }}<span class="unit">元</span></div>
          <div class="sub">本月 {{ fmtMoney(stat.monthIncome) }} 元</div>
        </div>
        <div class="stat-card expense">
          <div class="label">累计支出</div>
          <div class="value">{{ fmtMoney(stat.totalPay) }}<span class="unit">元</span></div>
          <div class="sub">本月 {{ fmtMoney(stat.monthPay) }} 元</div>
        </div>
        <div class="stat-card">
          <div class="label">净结余</div>
          <div class="value">{{ fmtMoney(stat.balance) }}<span class="unit">元</span></div>
          <div class="sub">收入 − 支出</div>
        </div>
        <div class="stat-card">
          <div class="label">月均支出</div>
          <div class="value">{{ avgPay }}<span class="unit">元</span></div>
          <div class="sub">{{ subAvg }}</div>
        </div>
      </section>

      <section class="grid grid-2-1 section-gap">
        <div class="card">
          <div class="card-head">
            <h3>月度收支趋势</h3>
            <span class="badge gray">近 {{ months }} 个月</span>
          </div>
          <div class="chart-box" :class="{ loading: trendLoading }">
            <canvas ref="trendCanvas"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>收入 / 支出占比</h3></div>
          <div class="chart-box"><canvas ref="ratioCanvas"></canvas></div>
        </div>
      </section>

      <section class="grid grid-2 section-gap">
        <div class="card">
          <div class="card-head">
            <h3>支出分类构成</h3>
            <span class="badge gray">全部时间</span>
          </div>
          <div class="chart-box sm" :class="{ loading: catLoading }">
            <canvas ref="catCanvas"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>支出分类明细</h3></div>
          <div class="cat-table">
            <div v-if="catLoading" class="loading">加载中…</div>
            <div v-else-if="!catRows.length" class="empty">
              <div class="ico">📊</div>
              <div>暂无支出记录</div>
            </div>
            <div v-else class="table-wrap">
              <table class="table" style="min-width:auto">
                <thead>
                  <tr>
                    <th>分类</th>
                    <th style="width:110px">金额（元）</th>
                    <th style="width:90px">笔数</th>
                    <th style="width:80px">占比</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in catRows" :key="r.category">
                    <td><span class="badge cat">{{ categoryIcon(2, r.category) }} {{ r.category }}</span></td>
                    <td class="col-money expense">{{ fmtMoney(r.money) }}</td>
                    <td>{{ r.count }}</td>
                    <td><b>{{ ((r.money / catTotal) * 100).toFixed(1) }}%</b></td>
                  </tr>
                  <tr>
                    <td><b>合计</b></td>
                    <td class="col-money expense"><b>{{ fmtMoney(catTotal) }}</b></td>
                    <td><b>{{ catCountTotal }}</b></td>
                    <td><b>100%</b></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <div class="card section-gap">
        <div class="card-head"><h3>记账小结</h3></div>
        <div class="summary-list">
          <template v-if="stat.totalCount === 0">
            还没有任何账单记录，先去「记一笔」录入数据，这里就会自动生成统计图表。
          </template>
          <template v-else>
            <div>
              · 你累计记录了 <b>{{ stat.totalCount }}</b> 笔账单，累计收入
              <b :style="{ color: INCOME_COLOR }">{{ fmtMoney(stat.totalIncome) }}</b> 元，累计支出
              <b :style="{ color: PAY_COLOR }">{{ fmtMoney(stat.totalPay) }}</b> 元，净结余
              <b>{{ fmtMoney(stat.balance) }}</b> 元。
            </div>
            <div>
              · 支出占收入的 <b>{{ rate }}%</b>，{{ rate > 80 ? '支出比例偏高，建议关注不必要的开销。' : '整体收支结构比较健康。' }}
            </div>
            <div>· 本月已记录 <b>{{ stat.monthCount }}</b> 笔，本月结余 <b>{{ fmtMoney(stat.monthBalance) }}</b> 元。</div>
          </template>
        </div>
      </div>
    </div>
  </main>
</template>
