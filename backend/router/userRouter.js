/**
 * router/userRouter.js —— 用户模块路由（分层：路由层）
 * 只做「请求分发」，不写业务逻辑，业务逻辑全部放在 controller 层
 */
const express = require('express');
const router = express.Router();
const userCtrl = require('../controller/userController');
const auth = require('../middleware/auth');

router.post('/register', userCtrl.register);   // 注册
router.post('/login', userCtrl.login);         // 登录
router.get('/info', auth, userCtrl.getUserInfo); // 获取当前登录用户信息（需鉴权）

module.exports = router;
