/**
 * router/billRouter.js —— 账单模块路由（分层：路由层）
 * 所有账单相关接口都必须先通过 auth 中间件校验登录状态
 */
const express = require('express');
const router = express.Router();
const billCtrl = require('../controller/billController');
const auth = require('../middleware/auth');

// 增删改查
router.post('/add', auth, billCtrl.addBill);              // 新增账单
router.get('/list', auth, billCtrl.getBillList);          // 账单列表（条件筛选）
router.get('/detail/:id', auth, billCtrl.getBillDetail);  // 单条账单详情
router.post('/update', auth, billCtrl.updateBill);        // 修改账单
router.post('/delete', auth, billCtrl.deleteBill);        // 删除账单

// 统计分析
router.get('/stat', auth, billCtrl.getStatistics);          // 收支总览 + 本月概览
router.get('/stat/monthly', auth, billCtrl.getMonthlyTrend);   // 月度趋势
router.get('/stat/category', auth, billCtrl.getCategoryStat);  // 分类占比

module.exports = router;
