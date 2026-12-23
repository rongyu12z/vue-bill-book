/**
 * app.js —— 项目入口（分层：应用层）
 * 负责：中间件装配、路由注册、静态资源托管、启动 HTTP 服务
 */
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const db = require('./config/db');
const userRouter = require('./router/userRouter');
const billRouter = require('./router/billRouter');

const app = express();
const PORT = process.env.PORT || 3000;

/* ---------------- 全局中间件 ---------------- */
app.use(cors());                          // 允许跨域，解决前端本地打开页面访问后端被拦截的问题
app.use(express.json());                  // 解析 application/json 请求体
app.use(express.urlencoded({ extended: true }));

// 简易请求日志，方便前后端联调时观察接口调用情况
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl}`);
  next();
});

/* ---------------- 业务路由 ---------------- */
app.use('/api/user', userRouter);
app.use('/api/bill', billRouter);

// 健康检查：同时返回数据库连接状态，前后端联调时能一眼看出是接口问题还是数据库问题
app.get('/api/health', async (req, res) => {
  const database = await db.dbHealth();
  res.json({
    code: database.connected ? 200 : 500,
    msg: database.connected ? '服务运行正常' : `数据库不可用：${database.error}`,
    data: { server: 'up', database }
  });
});

/* ---------------- 静态资源与 SPA 兜底 ---------------- */
const distDir = path.join(__dirname, '../frontend/dist');
const indexFile = path.join(distDir, 'index.html');

// 未知 /api 接口统一返回 JSON，避免被 SPA 兜底成 HTML
app.use('/api', (req, res) => {
  res.status(404).json({ code: 404, msg: `接口不存在：${req.originalUrl}` });
});

// 托管 Vue 构建产物（Vite: npm run build）
app.use(express.static(distDir));

// Vue Router history 模式：非 API 页面请求回退到 index.html
app.get('*', (req, res, next) => {
  if (!fs.existsSync(indexFile)) {
    return res.status(503).send('前端尚未构建，请先在 frontend 目录执行 npm install && npm run build');
  }
  res.sendFile(indexFile);
});

// 统一错误处理中间件（四个参数是 Express 的约定）
app.use((err, req, res, next) => {
  console.error('[未捕获异常]', err);
  res.json({ code: 500, msg: '服务器内部错误' });
});

/* ---------------- 启动服务 ---------------- */
app.listen(PORT, async () => {
  const database = await db.dbHealth();   // 启动时做一次数据库体检，问题尽早暴露

  console.log('==============================================');
  console.log('  个人记账本后端服务已启动');
  console.log(`  接口地址：http://127.0.0.1:${PORT}/api`);
  console.log(`  前端页面：http://127.0.0.1:${PORT}/login`);
  if (database.connected) {
    console.log(`  数据库：${database.database} 连接正常（MySQL ${database.version}，表：${database.tables.join('、') || '无'}）`);
    if (!database.tables.includes('user') || !database.tables.includes('bill')) {
      console.log('  ! 缺少 user / bill 表，请执行：npm run db:init');
    }
  } else {
    console.log(`  数据库：连接失败（${database.error}）`);
    console.log('  ! 请检查 MySQL 是否启动、连接参数是否正确，或执行：npm run db:init');
  }
  console.log('==============================================');
});
