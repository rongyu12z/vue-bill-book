/**
 * controller/userController.js —— 用户模块控制器（分层：业务逻辑层）
 * 职责：接收路由转发的请求参数 → 校验 → 操作数据库 → 返回统一 JSON 结果
 * 对应接口：注册 / 登录 / 获取当前登录用户
 */
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { SECRET, EXPIRES_IN } = require('../config/constant');
const { ok, fail, error, hashPassword } = require('../utils');

/**
 * 用户注册
 * POST /api/user/register   body: { username, password }
 */
exports.register = async (req, res) => {
  try {
    const { username, password } = req.body;

    // 1. 参数校验
    if (!username || !password) return fail(res, '用户名和密码不能为空');
    if (username.trim().length < 3 || username.trim().length > 20) return fail(res, '用户名需为 3~20 个字符');
    if (password.length < 6) return fail(res, '密码长度不能少于 6 位');

    // 2. 判断用户名是否已被占用
    const [rows] = await db.query('SELECT id FROM user WHERE username = ?', [username.trim()]);
    if (rows.length > 0) return fail(res, '该用户名已被注册，请更换');

    // 3. 写入数据库（密码加密存储）
    await db.query('INSERT INTO user (username, password) VALUES (?, ?)', [
      username.trim(),
      hashPassword(password)
    ]);

    return ok(res, null, '注册成功');
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 用户登录
 * POST /api/user/login   body: { username, password }
 * 登录成功后返回 token，前端存到 localStorage，后续请求放在请求头里
 */
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return fail(res, '用户名和密码不能为空');

    const [rows] = await db.query('SELECT id, username FROM user WHERE username = ? AND password = ?', [
      username.trim(),
      hashPassword(password)
    ]);
    if (rows.length === 0) return fail(res, '账号或密码错误');

    const user = rows[0];
    // 生成 token，把用户 id 和用户名写进载荷
    const token = jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: EXPIRES_IN });

    return ok(res, { token, userId: user.id, username: user.username }, '登录成功');
  } catch (e) {
    return error(res, e);
  }
};

/**
 * 获取当前登录用户信息（用于首页展示昵称、验证 token 是否有效）
 * GET /api/user/info   需鉴权
 */
exports.getUserInfo = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, username, create_time FROM user WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return fail(res, '用户不存在', 401);
    return ok(res, rows[0]);
  } catch (e) {
    return error(res, e);
  }
};
