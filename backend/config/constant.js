/**
 * config/constant.js —— 常量配置
 * 把 JWT 密钥、有效期等集中管理，避免散落在各个文件里。
 */
module.exports = {
  // JWT 签名密钥（正式项目应放到环境变量中，不要提交到仓库）
  SECRET: process.env.JWT_SECRET || 'bill-book-secret-key-2024',
  // token 有效期
  EXPIRES_IN: '24h',
  // 账单类型：1 收入，2 支出
  TYPE_INCOME: 1,
  TYPE_PAY: 2
};
