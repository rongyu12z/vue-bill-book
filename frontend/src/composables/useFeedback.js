import { reactive } from 'vue'

const TOAST_ICON = { success: '✓', error: '!', warning: '!', info: 'i' }

/** 全局单例反馈状态 */
export const feedback = reactive({
  toasts: [],
  confirm: null
})

let seed = 0

export function toast(msg, type = 'info', duration = 2000) {
  const item = { id: ++seed, msg: String(msg), type, icon: TOAST_ICON[type] || 'i', hiding: false }
  feedback.toasts.push(item)
  setTimeout(() => {
    item.hiding = true
    setTimeout(() => {
      const i = feedback.toasts.findIndex(t => t.id === item.id)
      if (i > -1) feedback.toasts.splice(i, 1)
    }, 240)
  }, duration)
}

export function confirmBox(msg, title = '操作确认') {
  return new Promise(resolve => {
    feedback.confirm = {
      msg: String(msg),
      title,
      resolve: yes => {
        feedback.confirm = null
        resolve(yes)
      }
    }
  })
}
