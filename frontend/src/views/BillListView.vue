<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { request } from '../api'
import { fmtMoney, fmtSigned, today, monthRange, shiftDay, debounce } from '../utils/format'
import { categoryIcon } from '../utils/categories'
import { toast, confirmBox } from '../composables/useFeedback'

const router = useRouter()

const filters = ref({ startDate: '', endDate: '', type: '', keyword: '' })
const activeRange = ref('')
const page = ref(1)
const pageSize = 8
const total = ref(0)
const list = ref([])
const loading = ref(false)
const loadError = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const pageNumbers = computed(() => {
  const start = Math.max(1, Math.min(page.value - 2, totalPages.value - 4))
  const end = Math.min(totalPages.value, start + 4)
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
})
const filterIncome = computed(() =>
  list.value.filter(i => Number(i.type) === 1).reduce((s, i) => s + Number(i.money), 0)
)
const filterPay = computed(() =>
  list.value.filter(i => Number(i.type) === 2).reduce((s, i) => s + Number(i.money), 0)
)

async function loadList() {
  loading.value = true
  loadError.value = false
  try {
    const res = await request('/bill/list', 'get', { ...filters.value, page: page.value, pageSize })
    if (res.code !== 200) return toast(res.msg, 'error')
    list.value = res.data.list || []
    total.value = res.data.total || 0
    // 删除最后一页最后一条时自动回退一页
    if (page.value > totalPages.value) page.value = totalPages.value
  } catch (e) {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function collectFilters() {
  const { startDate: s, endDate: e } = filters.value
  if (s && e && s > e) {
    toast('开始日期不能晚于结束日期', 'warning')
    return false
  }
  return true
}

function search() {
  if (!collectFilters()) return
  activeRange.value = ''
  page.value = 1
  loadList()
}

function resetFilter() {
  filters.value = { startDate: '', endDate: '', type: '', keyword: '' }
  activeRange.value = ''
  page.value = 1
  loadList()
}

function applyRange(range) {
  const t = today()
  const m = monthRange(0)
  const lm = monthRange(-1)
  const map = {
    today: { startDate: t, endDate: t },
    week: { startDate: shiftDay(-6), endDate: t },
    month: { startDate: m.start, endDate: m.end },
    lastMonth: { startDate: lm.start, endDate: lm.end },
    all: { startDate: '', endDate: '' }
  }
  const r = map[range] || map.all
  filters.value.startDate = r.startDate
  filters.value.endDate = r.endDate
  activeRange.value = range
  if (!collectFilters()) return
  page.value = 1
  loadList()
}

const onKeywordInput = debounce(() => {
  if (!collectFilters()) return
  activeRange.value = ''
  page.value = 1
  loadList()
}, 400)

function goPage(p) {
  if (p < 1 || p > totalPages.value) return
  page.value = p
  loadList()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function editBill(id) {
  router.push({ path: '/addBill', query: { id } })
}

async function delBill(id) {
  const yes = await confirmBox('删除后无法恢复，确定要删除这条账单吗？', '删除确认')
  if (!yes) return
  try {
    const res = await request('/bill/delete', 'post', { id })
    if (res.code === 200) {
      toast('删除成功', 'success')
      loadList()
    } else {
      toast(res.msg, 'error')
    }
  } catch (e) {
    // 统一错误已在请求层提示
  }
}

onMounted(() => applyRange('month'))
</script>

<template>
  <main class="main">
    <div class="container">
      <div class="page-head">
        <div>
          <h2>账单列表</h2>
          <div class="desc">支持按日期区间、收支类型、关键字组合筛选，可修改或删除账单</div>
        </div>
        <RouterLink class="btn btn-primary" to="/addBill">+ 记一笔</RouterLink>
      </div>

      <div class="card filter-card">
        <div class="filter-bar">
          <div class="field">
            <label for="startDate">开始日期</label>
            <input id="startDate" v-model="filters.startDate" class="input" type="date" @keydown.enter="search">
          </div>
          <div class="field">
            <label for="endDate">结束日期</label>
            <input id="endDate" v-model="filters.endDate" class="input" type="date" @keydown.enter="search">
          </div>
          <div class="field">
            <label for="type">收支类型</label>
            <select id="type" v-model="filters.type" class="select" @change="search" @keydown.enter="search">
              <option value="">全部</option>
              <option value="1">收入</option>
              <option value="2">支出</option>
            </select>
          </div>
          <div class="field">
            <label for="keyword">关键字</label>
            <input id="keyword" v-model="filters.keyword" class="input wide" type="text"
                   placeholder="搜索备注 / 分类" @input="onKeywordInput" @keydown.enter="search">
          </div>
          <div class="actions">
            <button class="btn btn-primary" @click="search">查询</button>
            <button class="btn" @click="resetFilter">重置</button>
          </div>
        </div>

        <div class="quick-filter">
          <span class="label">快捷筛选：</span>
          <button v-for="r in [
            { key: 'today', text: '今天' },
            { key: 'week', text: '近 7 天' },
            { key: 'month', text: '本月' },
            { key: 'lastMonth', text: '上月' },
            { key: 'all', text: '全部' }
          ]" :key="r.key" class="btn btn-sm" :class="{ on: activeRange === r.key }"
             @click="applyRange(r.key)">{{ r.text }}</button>
        </div>
      </div>

      <section class="grid grid-3 list-stat" style="margin-top:18px">
        <div class="stat-card income">
          <div class="label">筛选结果 · 收入</div>
          <div class="value">{{ fmtMoney(filterIncome) }}<span class="unit">元</span></div>
        </div>
        <div class="stat-card expense">
          <div class="label">筛选结果 · 支出</div>
          <div class="value">{{ fmtMoney(filterPay) }}<span class="unit">元</span></div>
        </div>
        <div class="stat-card">
          <div class="label">筛选结果 · 结余</div>
          <div class="value">{{ fmtMoney(filterIncome - filterPay) }}<span class="unit">元</span></div>
        </div>
      </section>

      <div class="card section-gap list-card">
        <div class="card-head">
          <h3>账单明细</h3>
          <span class="badge gray">共 {{ total }} 条</span>
        </div>

        <div v-if="loading" class="loading">加载中…</div>
        <div v-else-if="loadError" class="empty">
          <div class="ico">⚠️</div>
          <div>数据加载失败，请确认后端服务已启动</div>
        </div>
        <div v-else-if="!list.length" class="empty">
          <div class="ico">🔍</div>
          <div>没有符合条件的账单，换个筛选条件试试</div>
        </div>
        <div v-else class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th style="width:120px">日期</th>
                <th style="width:90px">类型</th>
                <th style="width:120px">分类</th>
                <th style="width:130px">金额（元）</th>
                <th>备注</th>
                <th style="width:150px;text-align:right">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in list" :key="item.id">
                <td class="col-date">{{ item.bill_date }}</td>
                <td>
                  <span class="badge" :class="Number(item.type) === 1 ? 'income' : 'expense'">
                    {{ Number(item.type) === 1 ? '收入' : '支出' }}
                  </span>
                </td>
                <td><span class="badge cat">{{ categoryIcon(item.type, item.category) }} {{ item.category }}</span></td>
                <td class="col-money" :class="Number(item.type) === 1 ? 'income' : 'expense'">
                  {{ fmtSigned(item.money, item.type) }}
                </td>
                <td><span v-if="item.remark">{{ item.remark }}</span><span v-else style="color:var(--text-muted)">—</span></td>
                <td class="col-actions">
                  <button class="btn btn-sm" @click="editBill(item.id)">修改</button>
                  <button class="btn btn-sm btn-danger" @click="delBill(item.id)">删除</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="total > 0" class="pager">
          <div class="info">第 {{ page }} / {{ totalPages }} 页，共 {{ total }} 条记录</div>
          <div class="pages">
            <button :disabled="page === 1" @click="goPage(page - 1)">上一页</button>
            <button v-for="p in pageNumbers" :key="p" :class="{ on: p === page }" @click="goPage(p)">{{ p }}</button>
            <button :disabled="page === totalPages" @click="goPage(page + 1)">下一页</button>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
