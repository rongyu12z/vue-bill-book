/**
 * utils/index.js —— 通用工具函数（分层：工具层）
 * 统一响应结构 + 密码加密，保证所有接口返回格式一致，前端只写一套解析逻辑。
 */
const crypto = require('crypto');

/** 成功响应 */
function ok(res, data = null, msg = '操作成功') {
  return res.json({ code: 200, msg, data });
}

/** 业务失败响应 */
function fail(res, msg = '操作失败', code = 400) {
  return res.json({ code, msg, data: null });
}

/** 服务器异常响应 */
function error(res, e) {
  console.error('[服务器异常]', e);
  return res.json({ code: 500, msg: '服务器开小差了，请稍后重试', data: null });
}

/**
 * 密码加密：sha256(密码 + 固定盐)，数据库中不保存明文密码
 * 说明：课程项目用 Node 内置 crypto 即可，无需额外安装 bcrypt
 */
function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password) + '|bill_book').digest('hex');
}

module.exports = { ok, fail, error, hashPassword };
