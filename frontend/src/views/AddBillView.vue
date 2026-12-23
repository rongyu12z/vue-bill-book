<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { request } from '../api'
import { today } from '../utils/format'
import { categoriesOf } from '../utils/categories'
import { toast } from '../composables/useFeedback'

const route = useRoute()
const router = useRouter()

const editId = computed(() => route.query.id ? String(route.query.id) : '')
const isEdit = computed(() => !!editId.value)

const type = ref(1)
const money = ref('')
const category = ref('')
const billDate = ref(today())
const remark = ref('')
const errors = ref({ money: '', cat: '', date: '' })
const saving = ref(false)

const categories = computed(() => categoriesOf(type.value))
const remarkCount = computed(() => `${remark.value.length} / 200`)

watch(type, t => {
  const names = categoriesOf(t).map(c => c.name)
  if (!names.includes(category.value)) category.value = names[0]
}, { immediate: true })

watch(money, () => { errors.value.money = '' })
watch(billDate, () => { errors.value.date = '' })

function validate() {
  errors.value = { money: '', cat: '', date: '' }
  let pass = true
  const m = String(money.value).trim()

  if (!m) {
    errors.value.money = '请输入金额'; pass = false
  } else if (Number(m) <= 0 || Number.isNaN(Number(m))) {
    errors.value.money = '金额必须是大于 0 的数字'; pass = false
  } else if (!/^\d+(\.\d{1,2})?$/.test(m)) {
    errors.value.money = '金额最多保留两位小数'; pass = false
  } else if (Number(m) > 99999999) {
    errors.value.money = '金额超出可录入范围'; pass = false
  }

  if (!category.value) {
    errors.value.cat = '请选择分类'; pass = false
  }

  if (!billDate.value) {
    errors.value.date = '请选择账单日期'; pass = false
  } else if (billDate.value > today()) {
    errors.value.date = '不能记录未来日期的账单'; pass = false
  }
  return pass
}

async function loadDetail(id) {
  try {
    const res = await request('/bill/detail/' + encodeURIComponent(id), 'get')
    if (res.code !== 200) {
      toast(res.msg, 'error')
      setTimeout(() => router.replace('/billList'), 900)
      return
    }
    const d = res.data
    type.value = Number(d.type)
    money.value = d.money
    billDate.value = String(d.bill_date).slice(0, 10)
    remark.value = d.remark || ''
    category.value = d.category
  } catch (e) {
    // 统一错误已在请求层提示
  }
}

function resetForm() {
  type.value = 1
  money.value = ''
  billDate.value = today()
  remark.value = ''
  category.value = categoriesOf(1)[0].name
  errors.value = { money: '', cat: '', date: '' }
}

async function submit() {
  if (!validate()) {
    toast('表单填写有误，请检查后提交', 'warning')
    return
  }

  const payload = {
    type: Number(type.value),
    money: Number(money.value),
    category: category.value,
    bill_date: billDate.value,
    remark: remark.value.trim()
  }

  saving.value = true
  try {
    const res = isEdit.value
      ? await request('/bill/update', 'post', { ...payload, id: Number(editId.value) })
      : await request('/bill/add', 'post', payload)

    if (res.code === 200) {
      toast(isEdit.value ? '修改成功' : '记账成功', 'success')
      setTimeout(() => router.replace('/billList'), 800)
    } else {
      toast(res.msg, 'error')
    }
  } catch (e) {
    // 统一错误已在请求层提示
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  const urlType = Number(route.query.type)
  if (urlType === 1 || urlType === 2) type.value = urlType
  if (isEdit.value) loadDetail(editId.value)
})
</script>

<template>
  <main class="main">
    <div class="container">
      <div class="page-head">
        <div>
          <h2>{{ isEdit ? '修改账单' : '记一笔' }}</h2>
          <div class="desc">选择收支类型，填写金额和分类即可完成记录</div>
        </div>
        <RouterLink class="btn" to="/billList">返回账单列表</RouterLink>
      </div>

      <section class="grid grid-1-2">
        <div class="card tips-card">
          <div class="card-head"><h3>填写小提示</h3></div>
          <ul class="tip-list">
            <li>金额必须为大于 0 的数字，最多两位小数</li>
            <li>日期默认为今天，可往前补记历史账单</li>
            <li>分类会作为统计分析页的统计维度</li>
            <li>备注选填，用于记录这笔钱花在哪里</li>
            <li>保存后数据写入 MySQL 数据库，刷新不丢失</li>
          </ul>
          <div class="auth-tip">
            <b>小技巧：</b>在首页点击「记收入 / 记支出」按钮进入本页时，收支类型会自动切换。
          </div>
        </div>

        <div class="card">
          <form novalidate @submit.prevent="submit">
            <div class="form-row">
              <label>收支类型<span class="req">*</span></label>
              <div class="radio-group">
                <label class="radio-item income" :class="{ on: type === 1 }">
                  <input v-model="type" type="radio" :value="1"> 收入
                </label>
                <label class="radio-item expense" :class="{ on: type === 2 }">
                  <input v-model="type" type="radio" :value="2"> 支出
                </label>
              </div>
            </div>

            <div class="form-row">
              <label for="money">金额（元）<span class="req">*</span></label>
              <input id="money" v-model="money" class="input money-input" :class="{ error: errors.money }"
                     type="number" step="0.01" min="0.01" placeholder="0.00">
              <div class="tip-error">{{ errors.money }}</div>
            </div>

            <div class="form-row">
              <label>分类<span class="req">*</span></label>
              <div class="tag-picker">
                <button v-for="c in categories" :key="c.name" type="button"
                        class="tag" :class="{ on: category === c.name }"
                        @click="category = c.name; errors.cat = ''">
                  {{ c.icon }} {{ c.name }}
                </button>
              </div>
              <div class="tip-error">{{ errors.cat }}</div>
            </div>

            <div class="form-row">
              <label for="billDate">账单日期<span class="req">*</span></label>
              <input id="billDate" v-model="billDate" class="input" type="date">
              <div class="tip-error">{{ errors.date }}</div>
            </div>

            <div class="form-row">
              <label for="remark">备注</label>
              <textarea id="remark" v-model="remark" class="textarea" maxlength="200"
                        placeholder="例如：早餐、地铁充值、本月房租（选填，最多 200 字）"></textarea>
              <div class="counter" :class="{ full: remark.length >= 200 }">{{ remarkCount }}</div>
            </div>

            <div class="form-actions">
              <button class="btn btn-primary" type="submit" :disabled="saving">
                {{ saving ? '保存中…' : (isEdit ? '保存修改' : '保存账单') }}
              </button>
              <button class="btn" type="reset" @click.prevent="resetForm">重 置</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  </main>
</template>
