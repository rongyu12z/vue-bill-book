/**
 * config/db.js —— 数据库连接配置（分层：配置层）
 * 作用：创建 MySQL 连接池，统一导出 Promise 版连接对象，供 controller 层调用。
 * 说明：
 *   1. 使用连接池而不是单连接，可以避免并发请求时连接被占用的问题；
 *   2. 连接参数全部支持环境变量覆盖，换电脑 / 换 MySQL 密码时不用改代码：
 *      DB_HOST=127.0.0.1  DB_PORT=3306  DB_USER=root  DB_PASSWORD=123456  DB_NAME=bill_book
 */
const mysql = require('mysql2');

/** 连接参数（导出供 scripts/init-db.js 等脚本复用） */
const config = {
  host: process.env.DB_HOST || '127.0.0.1',       // 数据库地址
  port: Number(process.env.DB_PORT) || 3306,      // 端口
  user: process.env.DB_USER || 'root',            // 用户名
  password: process.env.DB_PASSWORD || '123456',  // 密码（按本机 MySQL 实际情况修改）
  database: process.env.DB_NAME || 'bill_book',       // 数据库名（可用 DB_NAME 环境变量覆盖）
  waitForConnections: true,                       // 连接耗尽时排队等待
  connectionLimit: 10,                            // 最大连接数
  queueLimit: 0,
  charset: 'utf8mb4',                             // 支持中文与 emoji
  dateStrings: true,                              // DATE / DATETIME 直接返回字符串，避免时区偏移
  connectTimeout: 10000,                          // 建立连接超时时间
  multipleStatements: false                        // 关闭多语句，降低 SQL 注入风险
};

// 创建连接池
const pool = mysql.createPool(config);

// 连接池级别的异常日志：数据库掉线时能第一时间在控制台看到原因
pool.on('error', err => {
  console.error('[数据库连接池异常]', err.code || err.message);
});

/** 导出 Promise 版本：const [rows] = await db.query(sql, params) */
const db = pool.promise();

/**
 * 数据库体检：给启动日志和 /api/health 用
 * @returns {Promise<{connected: boolean, database: string, version?: string, tables?: string[], error?: string}>}
 */
async function dbHealth() {
  try {
    const [verRows] = await db.query('SELECT VERSION() AS version, DATABASE() AS db');
    const [tableRows] = await db.query('SHOW TABLES');
    return {
      connected: true,
      database: verRows[0].db,
      version: verRows[0].version,
      tables: tableRows.map(r => Object.values(r)[0])
    };
  } catch (e) {
    return {
      connected: false,
      database: config.database,
      error: e.code === 'ER_BAD_DB_ERROR'
        ? `数据库 ${config.database} 不存在，请先执行 npm run db:init`
        : (e.code || e.message)
    };
  }
}

module.exports = Object.assign(db, { pool, config, dbHealth });
