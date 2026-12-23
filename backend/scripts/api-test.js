#!/usr/bin/env node
/**
 * scripts/api-test.js —— 后端接口自检脚本（联调冒烟测试）
 *
 * 用法：先启动后端（npm start），另开一个终端执行
 *   node scripts/api-test.js
 * 或自定义地址：
 *   node scripts/api-test.js --base=http://127.0.0.1:3000
 *
 * 覆盖：健康检查 / 注册 / 重复注册 / 登录 / 用户信息 / 账单增删改查 /
 *       收支统计 / 月度趋势 / 分类统计 / 未登录鉴权 / 404
 * 全部通过退出码 0，有失败则退出码 1，可用于交付前的一键自检。
 */
const http = require('http');

const BASE = (process.argv.find(a => a.startsWith('--base=')) || '--base=http://127.0.0.1:3000').split('=')[1];
const host = BASE.split('//')[1].split(':')[0];
const port = Number(BASE.split(':').pop());

/** 发起一个 HTTP 请求，返回 { status, body } */
function call(method, path, body = null, token = '') {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.token = token;
    if (data) headers['Content-Length'] = Buffer.byteLength(data);

    const req = http.request({ host, port, path, method, headers }, res => {
      let buf = '';
      res.on('data', c => (buf += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(buf) }); }
        catch { resolve({ status: res.statusCode, body: buf }); }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

/** 断言：记录一条用例结果 */
let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' —— ' + extra : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? ' —— ' + extra : ''}`); }
}

(async () => {
  console.log('==============================================');
  console.log(`  个人记账本 —— 后端接口自检   目标：${BASE}`);
  console.log('==============================================');

  /* 1. 健康检查 */
  console.log('\n▶ 1. 服务与数据库');
  const health = await call('GET', '/api/health');
  check('GET /api/health 返回 200', health.body.code === 200, health.body.msg);
  check('数据库连接正常', health.body.data && health.body.data.database.connected === true,
    health.body.data ? `库 ${health.body.data.database.database} / MySQL ${health.body.data.database.version}` : '');

  /* 2. 用户模块 */
  console.log('\n▶ 2. 用户模块');
  const uname = 'test_' + Date.now().toString().slice(-6);
  const reg = await call('POST', '/api/user/register', { username: uname, password: '123456' });
  check('POST /api/user/register 注册成功', reg.body.code === 200, reg.body.msg);

  const regDup = await call('POST', '/api/user/register', { username: uname, password: '123456' });
  check('重复注册被拦截', regDup.body.code !== 200, regDup.body.msg);

  const regShort = await call('POST', '/api/user/register', { username: 'ab', password: '123456' });
  check('用户名过短被拦截', regShort.body.code !== 200, regShort.body.msg);

  const login = await call('POST', '/api/user/login', { username: 'admin', password: '123456' });
  check('POST /api/user/login 登录成功', login.body.code === 200 && !!login.body.data.token, login.body.msg);
  const token = login.body.data ? login.body.data.token : '';

  const loginBad = await call('POST', '/api/user/login', { username: 'admin', password: 'wrongpwd' });
  check('错误密码被拒绝', loginBad.body.code !== 200, loginBad.body.msg);

  const info = await call('GET', '/api/user/info', null, token);
  check('GET /api/user/info 读取当前用户', info.body.code === 200 && info.body.data.username === 'admin',
    info.body.data ? info.body.data.username : info.body.msg);

  /* 3. 账单 CRUD */
  console.log('\n▶ 3. 账单增删改查');
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const add = await call('POST', '/api/bill/add',
    { type: 2, money: 66.66, category: '餐饮', remark: '接口自检测试', bill_date: date }, token);
  check('POST /api/bill/add 新增成功', add.body.code === 200, add.body.msg);
  const billId = add.body.data && add.body.data.id;

  const addBad = await call('POST', '/api/bill/add', { type: 2, money: -5, bill_date: date }, token);
  check('非法金额被拦截', addBad.body.code !== 200, addBad.body.msg);

  const detail = await call('GET', `/api/bill/detail/${billId}`, null, token);
  check('GET /api/bill/detail 详情正确', detail.body.code === 200 && Number(detail.body.data.money) === 66.66,
    detail.body.data ? `${detail.body.data.category} ${detail.body.data.money}` : detail.body.msg);

  const upd = await call('POST', '/api/bill/update',
    { id: billId, type: 2, money: 88.88, category: '购物', remark: '接口自检测试（已改）', bill_date: date }, token);
  check('POST /api/bill/update 修改成功', upd.body.code === 200, upd.body.msg);

  const detail2 = await call('GET', `/api/bill/detail/${billId}`, null, token);
  check('修改后数据已生效', detail2.body.data && Number(detail2.body.data.money) === 88.88,
    detail2.body.data ? String(detail2.body.data.money) : '');

  const list = await call('GET', '/api/bill/list?page=1&pageSize=5&type=2', null, token);
  check('GET /api/bill/list 列表分页', list.body.code === 200 && list.body.data.list.length > 0,
    `共 ${list.body.data.total} 条`);

  const kw = await call('GET', '/api/bill/list?keyword=' + encodeURIComponent('自检'), null, token);
  check('关键字筛选可用', kw.body.code === 200 && kw.body.data.total >= 1, `命中 ${kw.body.data.total} 条`);

  const del = await call('POST', '/api/bill/delete', { id: billId }, token);
  check('POST /api/bill/delete 删除成功', del.body.code === 200, del.body.msg);

  /* 4. 统计 */
  console.log('\n▶ 4. 统计分析');
  const stat = await call('GET', '/api/bill/stat', null, token);
  check('GET /api/bill/stat 收支总览', stat.body.code === 200,
    stat.body.data ? `收入 ${stat.body.data.totalIncome} / 支出 ${stat.body.data.totalPay} / ${stat.body.data.totalCount} 笔` : '');

  const monthly = await call('GET', '/api/bill/stat/monthly?months=3', null, token);
  check('GET /api/bill/stat/monthly 月度趋势', monthly.body.code === 200 && monthly.body.data.length === 3,
    monthly.body.data ? monthly.body.data.map(r => r.month).join(' ') : '');

  const cat = await call('GET', '/api/bill/stat/category?type=2', null, token);
  check('GET /api/bill/stat/category 分类统计', cat.body.code === 200 && cat.body.data.length > 0,
    cat.body.data ? `${cat.body.data.length} 个分类，最大：${cat.body.data[0].category}` : '');

  /* 5. 鉴权与兜底 */
  console.log('\n▶ 5. 鉴权与异常处理');
  const noAuth = await call('GET', '/api/bill/list');
  check('未带 token 访问返回 401', noAuth.body.code === 401, noAuth.body.msg);

  const badToken = await call('GET', '/api/bill/list', null, 'this.is.a.wrong.token');
  check('非法 token 返回 401', badToken.body.code === 401, badToken.body.msg);

  const notFound = await call('GET', '/api/not-exists');
  check('不存在的接口返回 404', notFound.body.code === 404, notFound.body.msg);

  const page = await call('GET', '/login.html');
  check('静态前端页面可访问', page.status === 200, `HTTP ${page.status}`);

  console.log('\n==============================================');
  console.log(`  自检结果：通过 ${pass} 项，失败 ${fail} 项`);
  console.log('==============================================');
  process.exit(fail ? 1 : 0);
})().catch(e => {
  console.error('\n[自检无法进行]', e.code || e.message);
  console.error('  请先启动后端：cd backend && npm start');
  process.exit(1);
});
