/** 登录态管理（localStorage 键名与原版保持一致） */
export const TOKEN_KEY = 'bill_token'
export const USER_KEY = 'bill_username'
export const REMEMBER_KEY = 'bill_remember_user'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function getUsername() {
  return localStorage.getItem(USER_KEY) || ''
}

export function setLogin(token, username) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, username || '')
}

export function clearLogin() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getRememberedUser() {
  return localStorage.getItem(REMEMBER_KEY) || ''
}

export function setRememberedUser(username) {
  if (username) localStorage.setItem(REMEMBER_KEY, username)
  else localStorage.removeItem(REMEMBER_KEY)
}
