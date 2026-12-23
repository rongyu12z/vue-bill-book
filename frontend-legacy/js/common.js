/* =====================================================================
   common.js —— 全站公共脚本
   内容包括：
   1. 接口基础配置与 Axios 统一封装
   2. 登录鉴权拦截
   3. 弹窗提示 toast / 确认框 confirmBox
   4. 公共导航栏、页脚动态注入（复用）
   5. 通用工具函数（金额格式化、日期、转义、防抖等）
   6. 账单分类字典
   ===================================================================== */

/* ---------------- 1. 接口基础配置 ---------------- */

/** 后端接口基础地址：与后端 app.js 中监听的端口保持一致 */
const BASE_URL = 'http://127.0.0.1:3000/api';

/** token / 用户名在 localStorage 中的键名 */
const TOKEN_KEY = 'bill_token';
const USER_KEY = 'bill_username';

/**
 * Axios 统一封装（网络请求层）
 * 好处：所有请求自动带 token、自动统一处理 401、统一剥离 res.data
 * @param {string} url    以 / 开头的接口路径，如 '/bill/list'
 * @param {string} method 请求方式 get / post
 * @param {object} data   请求参数（get 会自动转成 query）
 */
function request(url, method = 'get', data = {}) {
  const config = {
    url: BASE_URL + url,
    method: method.toLowerCase(),
    headers: { token: getToken() },
    timeout: 10000
  };

  if (config.method === 'get') {
    config.params = data;      // GET 走 query string
  } else {
    config.data = data;        // POST 走 JSON body
  }

  return axios(config)
    .then(res => {
      const body = res.data;
      // 统一拦截登录失效：清空本地登录态并跳回登录页
      if (body.code === 401) {
        clearLogin();
        toast('登录状态已失效，请重新登录', 'warning');
        setTimeout(() => goLogin(), 800);
        return Promise.reject(new Error(body.msg || '未登录'));
      }
      return body;
    })
    .catch(err => {
      // 网络层错误（后端没启动 / 跨域失败 / 超时）
      if (err.code === 'ECONNABORTED') {
        toast('请求超时，请检查后端服务是否正常', 'error');
      } else if (!err.response && err.message && err.message.includes('Network')) {
        toast('无法连接后端服务，请先启动 Node 后端（npm start）', 'error');
      }
      return Promise.reject(err);
    });
}

/* ---------------- 2. 登录鉴权 ---------------- */

function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
function getUsername() { return localStorage.getItem(USER_KEY) || ''; }
function setLogin(token, username) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, username || '');
}
function clearLogin() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * 登录拦截：未登录直接跳转登录页，并记录来源地址，登录后可跳回
 * 所有业务页面在初始化时都必须调用一次
 * @returns {boolean} 是否已登录
 */
function checkLogin() {
  if (getToken()) return true;
  toast('请先登录后再访问', 'warning');
  setTimeout(() => goLogin(), 600);
  return false;
}

function goLogin() {
  const back = location.pathname.split('/').pop();
  const keep = back && back !== 'login.html' ? `?redirect=${encodeURIComponent(back)}` : '';
  location.replace('login.html' + keep);
}

function logout() {
  confirmBox('确定要退出登录吗？').then(yes => {
    if (!yes) return;
    clearLogin();
    toast('已安全退出', 'success');
    setTimeout(() => location.replace('login.html'), 500);
  });
}

/* ---------------- 3. 弹窗提示 ---------------- */

const TOAST_ICON = { success: '✓', error: '!', warning: '!', info: 'i' };

/**
 * 轻提示（对应实训要求中的「弹窗提示」交互效果）
 * @param {string} msg  提示文字
 * @param {string} type success | error | warning | info
 * @param {number} duration 显示时长（毫秒）
 */
function toast(msg, type = 'info', duration = 2000) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
  }

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="ico">${TOAST_ICON[type] || 'i'}</span><span>${escapeHtml(msg)}</span>`;
  wrap.appendChild(el);

  setTimeout(() => {
    el.classList.add('hide');
    setTimeout(() => el.remove(), 240);
  }, duration);
}

/**
 * 确认对话框（替代原生 confirm，样式与站点统一）
 * @returns {Promise<boolean>}
 */
function confirmBox(msg, title = '操作确认') {
  return new Promise(resolve => {
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `
      <div class="modal">
        <h4>${escapeHtml(title)}</h4>
        <p>${escapeHtml(msg)}</p>
        <div class="modal-actions">
          <button class="btn" data-act="no">取消</button>
          <button class="btn btn-primary" data-act="yes">确定</button>
        </div>
      </div>`;

    function close(result) {
      mask.remove();
      resolve(result);
    }

    mask.addEventListener('click', e => {
      const act = e.target.dataset.act;
      if (act === 'yes') close(true);
      else if (act === 'no' || e.target === mask) close(false);
    });
    document.body.appendChild(mask);
  });
}

/* ---------------- 4. 公共导航栏 / 页脚（复用） ---------------- */

const NAV_ITEMS = [
  { key: 'index',      href: 'index.html',      text: '首页总览' },
  { key: 'addBill',    href: 'addBill.html',    text: '记一笔' },
  { key: 'billList',   href: 'billList.html',   text: '账单列表' },
  { key: 'statistic',  href: 'statistic.html',  text: '统计分析' }
];

/** 生成顶部导航 HTML 并插入 body 顶部 */
function renderHeader(activeKey) {
  const links = NAV_ITEMS.map(item =>
    `<a href="${item.href}" class="${item.key === activeKey ? 'active' : ''}">${item.text}</a>`
  ).join('');

  const name = getUsername() || '同学';
  const header = document.createElement('header');
  header.className = 'app-header';
  header.innerHTML = `
    <div class="inner">
      <a class="brand" href="index.html">
        <span class="logo">记</span>
        <span>个人记账本<small>BILL BOOK</small></span>
      </a>
      <nav class="nav-menu">${links}</nav>
      <div class="header-user">
        <span class="avatar">${escapeHtml(name.slice(0, 1).toUpperCase())}</span>
        <span class="name">${escapeHtml(name)}</span>
        <button class="btn btn-sm" onclick="logout()">退出</button>
      </div>
    </div>`;
  document.body.insertBefore(header, document.body.firstChild);
}

/** 生成页脚 HTML 并插入 body 末尾 */
function renderFooter() {
  const footer = document.createElement('footer');
  footer.className = 'app-footer';
  footer.innerHTML = `
    <div class="links">
      <span>个人记账本系统</span>
      <span>Web 前端开发项目案例</span>
      <span>技术栈：HTML5 / CSS3 / JavaScript / Axios / Node.js-Express / MySQL</span>
    </div>
    <div>© ${new Date().getFullYear()} Web 前端开发项目案例</div>`;
  document.body.appendChild(footer);
}

/** 页面加载完成后统一注入公共结构 */
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page || '';
  // 登录页、注册页属于「未登录」页面，不显示业务导航
  if (page === 'login' || page === 'register' || document.body.dataset.noLayout === 'true') return;
  renderHeader(page);
  renderFooter();
});

/* ---------------- 5. 通用工具函数 ---------------- */

/** 金额格式化：1234.5 → 1,234.50 */
function fmtMoney(num) {
  const n = Number(num) || 0;
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 带符号的金额：收入 +100.00 / 支出 -100.00 */
function fmtSigned(num, type) {
  return (Number(type) === 1 ? '+' : '-') + fmtMoney(Math.abs(Number(num)));
}

/** 取今天日期 YYYY-MM-DD */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 取本月第一天 / 最后一天 */
function monthRange(offset = 0) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  const f = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { start: f(first), end: f(last) };
}

/** 数字补零 */
function pad(n) { return String(n).padStart(2, '0'); }

/** 日期显示为 05-18 形式 */
function shortDate(dateStr) {
  return String(dateStr || '').slice(5);
}

/** HTML 转义，防止 XSS（用户输入的备注直接拼进 innerHTML 时必须转义） */
function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 取 URL 查询参数 */
function getQuery(key) {
  return new URLSearchParams(location.search).get(key);
}

/** 防抖：连续触发时只在停止操作后执行一次（筛选输入框用） */
function debounce(fn, delay = 350) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/** 渲染空状态 */
function emptyHtml(text = '暂无数据', icon = '📭') {
  return `<div class="empty"><div class="ico">${icon}</div><div>${escapeHtml(text)}</div></div>`;
}

/* ---------------- 6. 账单分类字典 ---------------- */

/** 收入分类 */
const INCOME_CATEGORIES = [
  { name: '工资', icon: '💰' },
  { name: '兼职', icon: '🧾' },
  { name: '理财', icon: '📈' },
  { name: '红包', icon: '🧧' },
  { name: '其他', icon: '✨' }
];

/** 支出分类 */
const PAY_CATEGORIES = [
  { name: '餐饮', icon: '🍜' },
  { name: '交通', icon: '🚌' },
  { name: '购物', icon: '🛍️' },
  { name: '居住', icon: '🏠' },
  { name: '娱乐', icon: '🎮' },
  { name: '医疗', icon: '💊' },
  { name: '学习', icon: '📚' },
  { name: '其他', icon: '✨' }
];

/** 按账单类型取分类列表 */
function categoriesOf(type) {
  return Number(type) === 1 ? INCOME_CATEGORIES : PAY_CATEGORIES;
}

/** 按分类名取图标 */
function categoryIcon(type, name) {
  const hit = categoriesOf(type).find(c => c.name === name);
  return hit ? hit.icon : '✨';
}
