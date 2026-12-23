/**
 * controller/billController.js —— 账单模块控制器（分层：业务逻辑层）
 * 职责：账单的新增 / 查询 / 修改 / 删除，以及收支统计分析
 * 所有接口都需要登录（由 middleware/auth.js 统一拦截），并且只操作「当前登录用户自己」的数据
 */
const db = require('../config/db');
const { ok, fail, error } = require('../utils');

/** 校验账单参数，返回错误提示字符串；通过则返回 null */
function validateBill({ type, money, bill_date }) {
  const t = Number(type);
  if (t !== 1 && t !== 2) return '账单类型不合法';
  if (money === undefined || money === null || money === '') return '请填写金额';
  const m = Number(money);
  if (Number.isNaN(m) || m <= 0) return '金额必须是大于 0 的数字';
  if (m > 99999999.99) return '金额超出可录入范围';
  if (!bill_date) return '请选择账单日期';
  return null;
}

/**
 * 新增账单
 * POST /api/bill/add   body: { type, money, category, remark, bill_date }
 */
exports.addBill = async (req, res) => {
  try {
    const err = validateBill(req.body);
    if (err) return fail(res, err);

    const { type, money, category = '其他', remark = '', bill_date } = req.body;

    const [result] = await db.query(
      'INSERT INTO bill (user_id, type, money, category, remark, bill_date) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, Number(type), Number(money), category, remark, bill_date]
    );

    return ok(res, { id: result.insertId }, '记账成功');
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 账单列表（支持条件筛选）
 * GET /api/bill/list?startDate=&endDate=&type=&keyword=&page=&pageSize=
 * 筛选条件：日期区间 + 收支类型 + 备注/分类关键字，可任意组合
 */
exports.getBillList = async (req, res) => {
  try {
    const { startDate, endDate, type, keyword } = req.query;

    // 分页参数
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 10));

    // 用数组拼 SQL 条件，全部使用 ? 占位符，防止 SQL 注入
    let where = 'WHERE user_id = ?';
    const params = [req.user.id];

    if (startDate) {
      where += ' AND bill_date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      where += ' AND bill_date <= ?';
      params.push(endDate);
    }
    if (type === '1' || type === '2') {
      where += ' AND type = ?';
      params.push(Number(type));
    }
    if (keyword) {
      where += ' AND (remark LIKE ? OR category LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    // 先查总数（用于分页），再查当前页数据
    const [countRows] = await db.query(`SELECT COUNT(*) AS total FROM bill ${where}`, params);
    const total = countRows[0].total;

    const [list] = await db.query(
      `SELECT id, type, money, category, remark, bill_date, create_time
         FROM bill ${where}
        ORDER BY bill_date DESC, id DESC
        LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );

    return ok(res, { list, total, page, pageSize });
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 查询单条账单（用于列表页「编辑」时回填表单）
 * GET /api/bill/detail/:id
 */
exports.getBillDetail = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, type, money, category, remark, bill_date FROM bill WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) return fail(res, '账单不存在或无权查看');
    return ok(res, rows[0]);
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 修改账单
 * POST /api/bill/update   body: { id, type, money, category, remark, bill_date }
 * 注意 where 同时限定 user_id，防止越权修改他人数据
 */
exports.updateBill = async (req, res) => {
  try {
    const { id, type, money, category = '其他', remark = '', bill_date } = req.body;
    if (!id) return fail(res, '缺少账单 id');

    const err = validateBill({ type, money, bill_date });
    if (err) return fail(res, err);

    const [result] = await db.query(
      `UPDATE bill
          SET type = ?, money = ?, category = ?, remark = ?, bill_date = ?
        WHERE id = ? AND user_id = ?`,
      [Number(type), Number(money), category, remark, bill_date, id, req.user.id]
    );

    if (result.affectedRows === 0) return fail(res, '账单不存在或无权修改');
    return ok(res, null, '修改成功');
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 删除账单
 * POST /api/bill/delete   body: { id }
 */
exports.deleteBill = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return fail(res, '缺少账单 id');

    const [result] = await db.query('DELETE FROM bill WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.affectedRows === 0) return fail(res, '账单不存在或无权删除');

    return ok(res, null, '删除成功');
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 收支统计总览（首页「收支总金额统计」+「本月收支概览」+ 统计分析页顶部卡片）
 * GET /api/bill/stat
 * 返回：总收入 / 总支出 / 总结余 / 账单笔数 + 本月对应数据
 */
exports.getStatistics = async (req, res) => {
  try {
    const uid = req.user.id;
    // 本月第一天和最后一天，用 DATE_FORMAT 比较避免时区问题
    const [totalRows] = await db.query(
      `SELECT
         IFNULL(SUM(CASE WHEN type = 1 THEN money END), 0) AS totalIncome,
         IFNULL(SUM(CASE WHEN type = 2 THEN money END), 0) AS totalPay,
         COUNT(*) AS totalCount
       FROM bill WHERE user_id = ?`,
      [uid]
    );

    const [monthRows] = await db.query(
      `SELECT
         IFNULL(SUM(CASE WHEN type = 1 THEN money END), 0) AS monthIncome,
         IFNULL(SUM(CASE WHEN type = 2 THEN money END), 0) AS monthPay,
         COUNT(*) AS monthCount
       FROM bill
       WHERE user_id = ? AND DATE_FORMAT(bill_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')`,
      [uid]
    );

    const t = totalRows[0];
    const m = monthRows[0];

    return ok(res, {
      totalIncome: Number(t.totalIncome),
      totalPay: Number(t.totalPay),
      balance: Number(t.totalIncome) - Number(t.totalPay),
      totalCount: t.totalCount,
      monthIncome: Number(m.monthIncome),
      monthPay: Number(m.monthPay),
      monthBalance: Number(m.monthIncome) - Number(m.monthPay),
      monthCount: m.monthCount
    });
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 月度收支趋势（统计分析页折线/柱状图）
 * GET /api/bill/stat/monthly?months=6
 * 返回最近 N 个月每个月的收入、支出
 */
exports.getMonthlyTrend = async (req, res) => {
  try {
    const months = Math.min(24, Math.max(3, Number(req.query.months) || 6));

    const [rows] = await db.query(
      `SELECT
         DATE_FORMAT(bill_date, '%Y-%m') AS month,
         IFNULL(SUM(CASE WHEN type = 1 THEN money END), 0) AS income,
         IFNULL(SUM(CASE WHEN type = 2 THEN money END), 0) AS pay
       FROM bill
       WHERE user_id = ?
         AND bill_date >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL ? MONTH)
       GROUP BY month
       ORDER BY month ASC`,
      [req.user.id, months - 1]
    );

    // 补齐没有账单的空月份，保证图表 X 轴连续
    const map = {};
    rows.forEach(r => { map[r.month] = r; });

    const result = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      result.push({
        month: key,
        income: Number(map[key] ? map[key].income : 0),
        pay: Number(map[key] ? map[key].pay : 0)
      });
    }

    return ok(res, result);
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 分类支出/收入占比（统计分析页饼图）
 * GET /api/bill/stat/category?type=2&startDate=&endDate=
 */
exports.getCategoryStat = async (req, res) => {
  try {
    const type = req.query.type === '1' ? 1 : 2; // 默认统计支出构成
    const { startDate, endDate } = req.query;

    let where = 'WHERE user_id = ? AND type = ?';
    const params = [req.user.id, type];

    if (startDate) { where += ' AND bill_date >= ?'; params.push(startDate); }
    if (endDate) { where += ' AND bill_date <= ?'; params.push(endDate); }

    const [rows] = await db.query(
      `SELECT category, SUM(money) AS money, COUNT(*) AS count
         FROM bill ${where}
        GROUP BY category
        ORDER BY money DESC`,
      params
    );

    return ok(res, rows.map(r => ({ category: r.category, money: Number(r.money), count: r.count })));
  } catch (e) {
    return error(res, e);
  }
};
