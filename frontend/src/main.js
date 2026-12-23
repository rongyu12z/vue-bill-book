import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { setUnauthorizedHandler } from './api'

import './styles/common.css'
import './styles/login.css'
import './styles/index.css'
import './styles/billList.css'
import './styles/addBill.css'
import './styles/statistic.css'

setUnauthorizedHandler(() => {
  router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
})

createApp(App).use(router).mount('#app')
