import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '../utils/auth'
import { toast } from '../composables/useFeedback'

const routes = [
  { path: '/', redirect: '/index' },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: '用户登录', public: true }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../views/RegisterView.vue'),
    meta: { title: '用户注册', public: true }
  },
  {
    path: '/index',
    name: 'index',
    component: () => import('../views/IndexView.vue'),
    meta: { title: '首页总览', nav: 'index', requiresAuth: true }
  },
  {
    path: '/addBill',
    name: 'addBill',
    component: () => import('../views/AddBillView.vue'),
    meta: { title: '记账录入', nav: 'addBill', requiresAuth: true }
  },
  {
    path: '/billList',
    name: 'billList',
    component: () => import('../views/BillListView.vue'),
    meta: { title: '账单列表', nav: 'billList', requiresAuth: true }
  },
  {
    path: '/statistic',
    name: 'statistic',
    component: () => import('../views/StatisticView.vue'),
    meta: { title: '统计分析', nav: 'statistic', requiresAuth: true }
  },
  { path: '/:pathMatch(.*)*', redirect: '/index' }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

router.beforeEach((to, from, next) => {
  document.title = (to.meta.title ? to.meta.title + ' - ' : '') + '个人记账本'
  if (to.meta.requiresAuth && !getToken()) {
    toast('请先登录后再访问', 'warning')
    next({ name: 'login', query: { redirect: to.fullPath } })
    return
  }
  next()
})

export default router
