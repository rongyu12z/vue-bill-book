/**
 * mock-server.js —— 无数据库演示服务（可选，纯 Node 内置模块，零依赖）
 * ---------------------------------------------------------------------
 * 用途：本机没有安装 MySQL 时，也能把整站跑起来预览效果，
 *       方便同学在答辩/演示前检查页面样式与交互。
 *
 * 特点：
 *   - 提供与真实后端完全一致的 RESTful 接口（路径、参数、返回结构都相同）
 *   - 数据存放在内存 + mock-db.json 文件，重启不丢
 *   - 同时托管 frontend 目录的静态页面
 *
 * 启动：node mock-server.js        然后浏览器打开 http://127.0.0.1:3000/login
 * 测试账号：admin / 123456
 *
 * 注意：正式提交与验收请使用 backend 目录下基于 Express + MySQL 的真实后端。
 * ===================================================================== */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 3000;
const FRONTEND_DIR = path.join(__dirname, 'frontend', 'dist');
const DB_FILE = path.join(__dirname, 'mock-db.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

/* ---------------- 数据层 ---------------- */

const hash = pwd => crypto.createHash('sha256').update(String(pwd) + '|bill_book').digest('hex');

/** 生成示例账单：最近 6 个月的收支数据 */
function seedBills() {
  const bills = [];
  let id = 1;
  const push = (userId, type, money, category, remark, monthOffset, day) => {
    const d = new Date();
    const dt = new Date(d.getFullYear(), d.getMonth() + monthOffset, day);
    bills.push({
      id: id++,
      user_id: userId,
      type,
      money,
      category,
      remark,
      bill_date: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`,
      create_time: new Date().toISOString()
    });
  };

  const plan = [
    [-4, 8600, 1800, 920.5, 260],
    [-3, 8600, 1800, 1120, 430],
    [-2, 8800, 1800, 880, 310],
    [-1, 8800, 1800, 1080, 520],
    [0, 8900, 1800, 640, 268]
  ];

  plan.forEach(([off, income, rent, food, shop]) => {
    push(1, 1, income, '工资', '本月工资', off, Math.min(10, 28));
    push(1, 2, rent, '居住', '房租', off, Math.min(11, 28));
    push(1, 2, food, '餐饮', '日常吃饭', off, 20);
    push(1, 2, shop, '购物', '生活用品', off, 18);
    push(1, 2, 150 + Math.round(Math.random() * 60), '交通', '地铁公交充值', off, 16);
    if (off >= -2) {
      push(1, 2, 128, '娱乐', '电影 + 视频会员', off, 22);
      push(1, 1, 300, '兼职', '周末接单', off, 15);
      push(1, 2, 79, '学习', '技术书籍', off, 19);
    }
  });

  // demo 用户
  push(2, 1, 5000, '工资', '实习工资', 0, 5);
  push(2, 2, 600, '居住', '合租房租', 0, 6);

  return bills;
}

/** 读取本地演示数据；不存在则初始化 */
let DB;
function loadDB() {
  try {
    DB = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    DB = {
      users: [
        { id: 1, username: 'admin', password: hash('123456'), create_time: new Date().toISOString() },
        { id: 2, username: 'demo', password: hash('123456'), create_time: new Date().toISOString() }
      ],
      bills: seedBills(),
      nextUserId: 3,
      nextBillId: 0
    };
    DB.nextBillId = DB.bills.length + 1;
    saveDB();
  }
}
function saveDB() {
  try { fs.writeFileSync(DB_FILE, JSON.stringify(DB, null, 2), 'utf8'); } catch (e) { /* ignore */ }
}

/* ---------------- 业务工具 ---------------- */

const ok = (data = null, msg = '操作成功') => ({ code: 200, msg, data });
const fail = (msg = '操作失败', code = 400) => ({ code, msg, data: null });

/** 演示用简易 token：base64(用户id) */
function makeToken(user) {
  return Buffer.from(JSON.stringify({ id: user.id, username: user.username })).toString('base64');
}
function parseToken(req) {
  const t = req.headers.token;
  if (!t) return null;
  try { return JSON.parse(Buffer.from(t, 'base64').toString('utf8')); } catch (e) { return null; }
}

function readBody(req) {
  return new Promise(resolve => {
    let buf = '';
    req.on('data', c => (buf += c));
    req.on('end', () => {
      try { resolve(buf ? JSON.parse(buf) : {}); } catch (e) { resolve({}); }
    });
  });
}

/** 判断账单是否属于筛选范围 */
function inRange(b, year, month) {
  const d = String(b.bill_date).slice(0, 7);
  const key = `${year}-${String(month + 1).padStart(2, '0')}`;
  return d === key;
}

/* ---------------- 路由表 ---------------- */

const routes = {
  /* ---- 用户模块 ---- */
  'POST /api/user/register': async (req, body) => {
    const { username, password } = body;
    if (!username || !password) return fail('用户名和密码不能为空');
    if (String(username).trim().length < 3) return fail('用户名需为 3~20 个字符');
    if (String(password).length < 6) return fail('密码长度不能少于 6 位');
    if (DB.users.some(u => u.username === String(username).trim())) return fail('该用户名已被注册，请更换');

    DB.users.push({
      id: DB.nextUserId++,
      username: String(username).trim(),
      password: hash(password),
      create_time: new Date().toISOString()
    });
    saveDB();
    return ok(null, '注册成功');
  },

  'POST /api/user/login': async (req, body) => {
    const { username, password } = body;
    if (!username || !password) return fail('用户名和密码不能为空');
    const user = DB.users.find(u => u.username === String(username).trim() && u.password === hash(password));
    if (!user) return fail('账号或密码错误');
    return ok({ token: makeToken(user), userId: user.id, username: user.username }, '登录成功');
  },

  'GET /api/user/info': async req => {
    const info = parseToken(req);
    if (!info) return fail('未登录，请先登录', 401);
    const user = DB.users.find(u => u.id === info.id);
    if (!user) return fail('用户不存在', 401);
    return ok({ id: user.id, username: user.username, create_time: user.create_time });
  },

  /* ---- 账单模块 ---- */
  'POST /api/bill/add': async (req, body) => {
    const info = parseToken(req);
    if (!info) return fail('未登录，请先登录', 401);

    const { type, money, category = '其他', remark = '', bill_date } = body;
    if (![1, 2].includes(Number(type))) return fail('账单类型不合法');
    if (!money || Number(money) <= 0) return fail('金额必须是大于 0 的数字');
    if (!bill_date) return fail('请选择账单日期');

    const bill = {
      id: DB.nextBillId++,
      user_id: info.id,
      type: Number(type),
      money: Number(money),
      category,
      remark,
      bill_date,
      create_time: new Date().toISOString()
    };
    DB.bills.push(bill);
    saveDB();
    return ok({ id: bill.id }, '记账成功');
  },

  'GET /api/bill/list': async (req, body, query) => {
    const info = parseToken(req);
    if (!info) return fail('未登录，请先登录', 401);

    let list = DB.bills.filter(b => b.user_id === info.id);
    if (query.startDate) list = list.filter(b => b.bill_date >= query.startDate);
    if (query.endDate) list = list.filter(b => b.bill_date <= query.endDate);
    if (query.type === '1' || query.type === '2') list = list.filter(b => Number(b.type) === Number(query.type));
    if (query.keyword) {
      const k = query.keyword.toLowerCase();
      list = list.filter(b =>
        String(b.remark || '').toLowerCase().includes(k) ||
        String(b.category || '').toLowerCase().includes(k));
    }

    list.sort((a, b) => (a.bill_date === b.bill_date ? b.id - a.id : (a.bill_date < b.bill_date ? 1 : -1)));

    const total = list.length;
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 10));
    const paged = list.slice((page - 1) * pageSize, page * pageSize);

    return ok({ list: paged, total, page, pageSize });
  },

  'GET /api/bill/stat': async req => {
    const info = parseToken(req);
    if (!info) return fail('未登录，请先登录', 401);

    const list = DB.bills.filter(b => b.user_id === info.id);
    const now = new Date();
    const monthList = list.filter(b => inRange(b, now.getFullYear(), now.getMonth()));

    const sum = (arr, type) => arr.filter(b => Number(b.type) === type)
      .reduce((s, b) => s + Number(b.money), 0);

    const totalIncome = sum(list, 1), totalPay = sum(list, 2);
    const monthIncome = sum(monthList, 1), monthPay = sum(monthList, 2);

    return ok({
      totalIncome, totalPay, balance: totalIncome - totalPay, totalCount: list.length,
      monthIncome, monthPay, monthBalance: monthIncome - monthPay, monthCount: monthList.length
    });
  },

  'GET /api/bill/stat/monthly': async (req, body, query) => {
    const info = parseToken(req);
    if (!info) return fail('未登录，请先登录', 401);

    const months = Math.min(24, Math.max(3, Number(query.months) || 6));
    const list = DB.bills.filter(b => b.user_id === info.id);
    const result = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const inMonth = list.filter(b => inRange(b, d.getFullYear(), d.getMonth()));
      result.push({
        month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        income: inMonth.filter(b => Number(b.type) === 1).reduce((s, b) => s + Number(b.money), 0),
        pay: inMonth.filter(b => Number(b.type) === 2).reduce((s, b) => s + Number(b.money), 0)
      });
    }
    return ok(result);
  },

  'GET /api/bill/stat/category': async (req, body, query) => {
    const info = parseToken(req);
    if (!info) return fail('未登录，请先登录', 401);

    const type = query.type === '1' ? 1 : 2;
    const map = {};
    DB.bills
      .filter(b => b.user_id === info.id && Number(b.type) === type)
      .forEach(b => {
        map[b.category] = map[b.category] || { category: b.category, money: 0, count: 0 };
        map[b.category].money += Number(b.money);
        map[b.category].count += 1;
      });

    return ok(Object.values(map).sort((a, b) => b.money - a.money));
  }
};

/* ---- 需要单独处理路径参数的接口 ---- */
async function handleDynamic(req, res, pathname, send) {
  const detail = pathname.match(/^\/api\/bill\/detail\/(\d+)$/);
  if (detail && req.method === 'GET') {
    const info = parseToken(req);
    if (!info) return send(fail('未登录，请先登录', 401));
    const bill = DB.bills.find(b => b.id === Number(detail[1]) && b.user_id === info.id);
    if (!bill) return send(fail('账单不存在或无权查看'));
    return send(ok(bill));
  }
  return false;
}

/* ---------------- HTTP 服务 ---------------- */

function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? '/login' : pathname;
  const filePath = path.join(FRONTEND_DIR, decodeURIComponent(rel));

  // 防目录穿越
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  // Vue Router history 模式：无扩展名的路由回退到 index.html，缺失的静态资源返回 404
  const isAsset = !!path.extname(filePath);
  const target = fs.existsSync(filePath) && fs.statSync(filePath).isFile()
    ? filePath
    : (isAsset ? null : path.join(FRONTEND_DIR, 'index.html'));

  fs.readFile(target, (err, data) => {
    if (err || !target) {
      res.writeHead(err ? 503 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(err
        ? '<h3>前端尚未构建，请先在 frontend 目录执行 npm install && npm run build</h3>'
        : '<h3>404 - 页面不存在</h3>');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(target)] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // 统一附加跨域头，方便前端用 file:// 直接打开页面调试
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }

  const send = payload => {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
  };

  // 1. 接口请求
  if (pathname.startsWith('/api/')) {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${pathname}${url.search}`);

    if (pathname === '/api/health') return send(ok(null, '服务运行正常'));

    const key = `${req.method} ${pathname}`;
    const handler = routes[key];

    if (handler) {
      const query = Object.fromEntries(url.searchParams.entries());
      const body = req.method === 'POST' ? await readBody(req) : {};
      return send(await handler(req, body, query));
    }

    const handled = await handleDynamic(req, res, pathname, send);
    if (handled !== false) return;

    return send({ code: 404, msg: `接口不存在：${pathname}`, data: null });
  }

  // 2. 静态页面
  serveStatic(req, res, pathname);
});

loadDB();
server.listen(PORT, () => {
  console.log('==============================================');
  console.log('  个人记账本 · 演示服务（无需 MySQL）已启动');
  console.log(`  访问地址：http://127.0.0.1:${PORT}/login`);
  console.log('  测试账号：admin / 123456');
  console.log('==============================================');
});
