export function fmtMoney(num) {
  const n = Number(num) || 0
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function fmtSigned(num, type) {
  return (Number(type) === 1 ? '+' : '-') + fmtMoney(Math.abs(Number(num)))
}

export function pad(n) {
  return String(n).padStart(2, '0')
}

export function formatDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function today() {
  return formatDate(new Date())
}

export function shiftDay(n) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return formatDate(d)
}

export function monthRange(offset = 0) {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const last = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0)
  return { start: formatDate(first), end: formatDate(last) }
}

export function shortDate(dateStr) {
  return String(dateStr || '').slice(5)
}

export function debounce(fn, delay = 350) {
  let timer = null
  return function (...args) {
    clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}
