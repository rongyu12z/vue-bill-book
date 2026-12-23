export const INCOME_CATEGORIES = [
  { name: '工资', icon: '💰' },
  { name: '兼职', icon: '🧾' },
  { name: '理财', icon: '📈' },
  { name: '红包', icon: '🧧' },
  { name: '其他', icon: '✨' }
]

export const PAY_CATEGORIES = [
  { name: '餐饮', icon: '🍜' },
  { name: '交通', icon: '🚌' },
  { name: '购物', icon: '🛍️' },
  { name: '居住', icon: '🏠' },
  { name: '娱乐', icon: '🎮' },
  { name: '医疗', icon: '💊' },
  { name: '学习', icon: '📚' },
  { name: '其他', icon: '✨' }
]

export function categoriesOf(type) {
  return Number(type) === 1 ? INCOME_CATEGORIES : PAY_CATEGORIES
}

export function categoryIcon(type, name) {
  const hit = categoriesOf(type).find(c => c.name === name)
  return hit ? hit.icon : '✨'
}
