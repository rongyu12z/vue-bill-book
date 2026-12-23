/**
 * middleware/auth.js —— 登录鉴权中间件（分层：中间件层）
 * 作用：校验前端请求头 token 的合法性，解析出当前登录用户，挂到 req.user 上。
 * 使用：在需要登录才能访问的路由上挂载，例如 router.post('/add', auth, ctrl.addBill)
 */
const jwt = require('jsonwebtoken');
const { SECRET } = require('../config/constant');

module.exports = function auth(req, res, next) {
  // 前端统一在请求头里带上 token
  const token = req.headers.token || req.headers.authorization;

  if (!token) {
    return res.json({ code: 401, msg: '未登录，请先登录' });
  }

  try {
    // jwt.verify 校验签名与过期时间，失败会抛异常
    const info = jwt.verify(token, SECRET);
    req.user = info;   // { id, username }
    next();            // 校验通过，交给下一个处理函数（controller）
  } catch (err) {
    return res.json({ code: 401, msg: '登录状态已失效，请重新登录' });
  }
};
