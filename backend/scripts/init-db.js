#!/usr/bin/env node
/**
 * scripts/init-db.js —— 数据库体检 / 初始化脚本（零额外依赖，用 mysql2 直连）
 *
 * 用法（在 backend 目录执行）：
 *   node scripts/init-db.js          仅体检：连接是否正常、表/字段/索引是否齐全、有无数据（只读）
 *   node scripts/init-db.js --init   初始化：建库建表 + 自动补齐缺失字段和索引 + 空表时灌示例数据
 *   node scripts/init-db.js --seed   只灌示例数据（表为空时才写）
 *   node scripts/init-db.js --init --force
 *                                    危险：先删除 bill / user 两张表再重建（会清空这两张表的数据！）
 *
 * 为什么需要它：
 *   建表脚本 sql/bill.sql 用 IF NOT EXISTS 写成，对「已存在的旧表」不会补字段。
 *   本脚本会读 information_schema 逐项比对，缺什么补什么（ALTER），
 *   所以老库升级、换台电脑重新部署，都只需要跑一条命令。
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { config } = require('../config/db');

/* ---------------- 参数 ---------------- */
const ARGS = process.argv.slice(2);
const has = flag => ARGS.includes(flag);
const MODE_INIT = has('--init') || has('--force');
const MODE_SEED = has('--seed') || MODE_INIT;
const MODE_FORCE = has('--force');

const DB = config.database;
const SQL_DIR = path.join(__dirname, '..', 'sql');

/* ---------------- 期望的表结构（体检与自动补全共用） ---------------- */
const EXPECT_COLUMNS = [
  { table: 'user', column: 'username',    ddl: "`username` VARCHAR(50) NOT NULL COMMENT '用户名（唯一）'" },
  { table: 'user', column: 'password',    ddl: "`password` VARCHAR(100) NOT NULL COMMENT '密码（sha256 加密后存储）'" },
  { table: 'user', column: 'create_time', ddl: "`create_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间'" },
  { table: 'bill', column: 'type',        ddl: "`type` TINYINT NOT NULL COMMENT '类型：1收入 2支出'" },
  { table: 'bill', column: 'money',       ddl: '`money` DECIMAL(10, 2) NOT NULL COMMENT \'金额（保留两位小数）\'' },
  { table: 'bill', column: 'category',    ddl: "`category` VARCHAR(20) NOT NULL DEFAULT '其他' COMMENT '分类：餐饮/交通/购物/工资……'", after: 'money' },
  { table: 'bill', column: 'remark',      ddl: "`remark` VARCHAR(200) DEFAULT NULL COMMENT '备注'" },
  { table: 'bill', column: 'bill_date',   ddl: "`bill_date` DATE NOT NULL COMMENT '账单日期'" },
  { table: 'bill', column: 'create_time', ddl: "`create_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '记录创建时间'" }
];

const EXPECT_INDEXES = [
  { table: 'user', name: 'uk_username',   cols: ['username'],               ddl: 'ADD UNIQUE KEY `uk_username` (`username`)' },
  { table: 'bill', name: 'idx_user_date', cols: ['user_id', 'bill_date'],   ddl: 'ADD KEY `idx_user_date` (`user_id`, `bill_date`)' },
  { table: 'bill', name: 'idx_user_type', cols: ['user_id', 'type'],        ddl: 'ADD KEY `idx_user_type` (`user_id`, `type`)' }
];

/* ---------------- 小工具 ---------------- */
const log  = msg => console.log(msg);
const step = msg => console.log(`\n▶ ${msg}`);
const okMsg = msg => console.log(`  ✓ ${msg}`);
const warn = msg => console.log(`  ! ${msg}`);

/** 读取 sql 目录下的脚本内容 */
function readSql(file) {
  const p = path.join(SQL_DIR, file);
  if (!fs.existsSync(p)) throw new Error(`找不到 SQL 文件：${p}`);
  return fs.readFileSync(p, 'utf8');
}

/** 执行 .sql 文件（需要 multiStatements 连接） */
async function runSqlFile(conn, file) {
  const sql = readSql(file);
  await conn.query(sql);
  okMsg(`已执行 ${file}`);
}

/* ---------------- 体检项 ---------------- */
/** 库是否存在 */
async function dbExists(conn) {
  const [rows] = await conn.query(
    'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [DB]
  );
  return rows.length > 0;
}

/** 表是否存在 */
async function tableExists(conn, table) {
  const [rows] = await conn.query(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?', [DB, table]
  );
  return rows.length > 0;
}

/** 字段是否存在 */
async function columnExists(conn, table, column) {
  const [rows] = await conn.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [DB, table, column]
  );
  return rows.length > 0;
}

/**
 * 索引是否存在：名字相同，或者字段组合完全一致都算已存在
 * （这样 Navicat 建表时自动生成的索引名不同也不会重复添加）
 */
async function indexCovers(conn, table, name, cols) {
  const [rows] = await conn.query(
    `SELECT INDEX_NAME, COLUMN_NAME FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY INDEX_NAME, SEQ_IN_INDEX`,
    [DB, table]
  );
  const byName = {};
  rows.forEach(r => { (byName[r.INDEX_NAME] = byName[r.INDEX_NAME] || []).push(r.COLUMN_NAME); });
  return Object.keys(byName).some(k => k === name || byName[k].join(',') === cols.join(','));
}

/** 表数据条数 */
async function countOf(conn, table) {
  const [rows] = await conn.query(`SELECT COUNT(*) AS c FROM \`${table}\``);
  return rows[0].c;
}

/** 补齐字段 / 索引；返回本次实际改动列表 */
async function fixSchema(conn) {
  const changed = [];

  for (const item of EXPECT_COLUMNS) {
    if (!(await tableExists(conn, item.table))) continue;
    if (await columnExists(conn, item.table, item.column)) continue;
    const after = item.after ? ` AFTER \`${item.after}\`` : '';
    await conn.query(`ALTER TABLE \`${item.table}\` ADD COLUMN ${item.ddl}${after}`);
    changed.push(`${item.table}.${item.column}（字段）`);
  }
  for (const item of EXPECT_INDEXES) {
    if (!(await tableExists(conn, item.table))) continue;
    if (await indexCovers(conn, item.table, item.name, item.cols)) continue;
    await conn.query(`ALTER TABLE \`${item.table}\` ${item.ddl}`);
    changed.push(`${item.table}.${item.name}（索引）`);
  }
  return changed;
}

/* ---------------- 主流程 ---------------- */
(async () => {
  log('==============================================');
  log('  个人记账本 —— 数据库体检 / 初始化');
  log('==============================================');
  log(`  连接：${config.user}@${config.host}:${config.port}   目标库：${DB}`);
  log(`  模式：${MODE_FORCE ? '--force（删除两张表后重建）' : MODE_INIT ? '--init（建库建表+补结构+示例数据）' : MODE_SEED ? '--seed（只灌示例数据）' : '体检（只读）'}`);

  let conn;
  try {
    conn = await mysql.createConnection({ ...config, multipleStatements: true });
  } catch (e) {
    log('');
    log(`  ✗ 无法连接 MySQL：${e.code || e.message}`);
    if (e.code === 'ER_ACCESS_DENIED_ERROR') {
      log('    请核对用户名 / 密码，可用环境变量覆盖：DB_USER=root DB_PASSWORD=你的密码');
    } else if (e.code === 'ECONNREFUSED') {
      log('    本机 3306 端口没有 MySQL 在监听，请先启动 MySQL 服务。');
    }
    process.exit(1);
  }

  const [[ver]] = await conn.query('SELECT VERSION() AS version');
  okMsg(`MySQL 连接成功，版本 ${ver.version}`);

  /* 1. 数据库 */
  step('1/4 检查数据库');
  if (!(await dbExists(conn))) {
    if (MODE_INIT) {
      await conn.query(`CREATE DATABASE IF NOT EXISTS \`${DB}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
      okMsg(`数据库 ${DB} 不存在，已创建`);
    } else {
      warn(`数据库 ${DB} 不存在 —— 执行 node scripts/init-db.js --init 可自动创建`);
      await conn.end();
      process.exit(1);
    }
  } else {
    okMsg(`数据库 ${DB} 已存在`);
  }
  await conn.changeUser({ database: DB });

  /* 2. 建表 / 重建 */
  step('2/4 检查数据表');
  if (MODE_FORCE) {
    warn('--force 模式：正在删除 bill / user 两张表（数据不可恢复）');
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('DROP TABLE IF EXISTS `bill`');
    await conn.query('DROP TABLE IF EXISTS `user`');
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  }
  if (MODE_INIT || MODE_FORCE) {
    await runSqlFile(conn, 'bill.sql');
  } else {
    for (const t of ['user', 'bill']) {
      (await tableExists(conn, t)) ? okMsg(`表 ${t} 已存在`) : warn(`缺少表 ${t}（--init 可创建）`);
    }
  }

  /* 3. 字段与索引 */
  step('3/4 检查字段与索引');
  const missing = [];
  for (const item of EXPECT_COLUMNS) {
    if (!(await tableExists(conn, item.table))) continue;
    if (!(await columnExists(conn, item.table, item.column))) {
      missing.push(`${item.table}.${item.column}（字段）`);
    }
  }
  for (const item of EXPECT_INDEXES) {
    if (!(await tableExists(conn, item.table))) continue;
    if (!(await indexCovers(conn, item.table, item.name, item.cols))) {
      missing.push(`${item.table}.${item.name}（索引）`);
    }
  }

  if (!missing.length) {
    okMsg('字段与索引齐全');
  } else if (MODE_INIT) {
    warn(`发现缺失：${missing.join('、')}，正在自动补齐…`);
    const changed = await fixSchema(conn);
    await new Promise(r => setTimeout(r, 300)); // 等 ALTER 落盘后再体检
    for (const c of changed) okMsg(`已补上 ${c}`);
  } else {
    warn(`发现缺失：${missing.join('、')}`);
    warn('执行 node scripts/init-db.js --init 可自动补齐（不会删除已有数据）');
  }

  /* 4. 数据 */
  step('4/4 检查数据');
  const hasTables = (await tableExists(conn, 'user')) && (await tableExists(conn, 'bill'));
  if (hasTables) {
    const [userCount, billCount] = [await countOf(conn, 'user'), await countOf(conn, 'bill')];
    okMsg(`user ${userCount} 条，bill ${billCount} 条`);

    if (MODE_SEED && (userCount === 0 || billCount === 0)) {
      await runSqlFile(conn, 'seed.sql');
      const { hashPassword } = require('../utils');
      okMsg(`示例数据已写入，测试账号：admin / 123456（密码哈希 ${hashPassword('123456').slice(0, 12)}…）`);
    } else if (MODE_SEED) {
      warn('表中已有数据，跳过示例数据写入（如需重灌请先清空数据或使用 --force）');
    } else if (userCount === 0) {
      warn('user 表为空，前端无法登录 —— 执行 node scripts/init-db.js --seed 写入测试账号 admin / 123456');
    }
  }

  await conn.end();

  log('');
  log('==============================================');
  if (!missing.length) {
    log('  ✓ 数据库检查通过，可以启动后端：npm start');
  } else if (MODE_INIT) {
    log('  ✓ 数据库已初始化完成，可以启动后端：npm start');
  } else {
    log('  ! 数据库存在待处理项，请按上面提示执行 --init');
  }
  log('==============================================');
  process.exit(missing.length && !MODE_INIT ? 1 : 0);
})().catch(e => {
  console.error('\n[执行失败]', e.code || e.message);
  console.error(e.sqlMessage || '');
  process.exit(1);
});
