import axios from 'axios'
import { getToken, clearLogin } from '../utils/auth'
import { toast } from '../composables/useFeedback'

/** 由 main.js 注入路由跳转逻辑，避免 api 与 router 循环依赖 */
let unauthorizedHandler = () => { window.location.assign('/login') }

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn
}

const http = axios.create({
  baseURL: '/api',
  timeout: 10000
})

http.interceptors.request.use(config => {
  const token = getToken()
  if (token) config.headers.token = token
  return config
})

http.interceptors.response.use(
  res => {
    const body = res.data
    if (body && body.code === 401) {
      clearLogin()
      toast('登录状态已失效，请重新登录', 'warning')
      setTimeout(() => unauthorizedHandler(), 800)
      return Promise.reject(new Error(body.msg || '未登录'))
    }
    return body
  },
  err => {
    if (err.code === 'ECONNABORTED') {
      toast('请求超时，请检查后端服务是否正常', 'error')
    } else if (!err.response && /Network|Failed to fetch/i.test(err.message || '')) {
      toast('无法连接后端服务，请先启动 Node 后端（npm start）', 'error')
    }
    return Promise.reject(err)
  }
)

/** 与原 common.js 保持一致的调用方式：request('/bill/list', 'get', params) */
export function request(url, method = 'get', data = {}) {
  const m = method.toLowerCase()
  return m === 'get' ? http.get(url, { params: data }) : http.post(url, data)
}

export default http
