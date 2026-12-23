# 个人记账本系统 —— 项目说明文档

**朱鹏飞负责：首页记账总览，记账录入页**
**徐鑫负责：账单列表页，统计分析页**
**李锦辉：登录页，注册页**

基于 **Vue 3 + Vite + Node.js(Express) + MySQL** 的前后端分离全栈实训项目。
用户可以注册登录、记录每日收入与支出、按条件筛选账单、查看月度趋势与分类占比，数据真实落库，刷新浏览器不丢失。

---

## 一、项目简介与功能清单

| 模块 | 功能点 | 说明 |
| --- | --- | --- |
| 用户 | 注册 | 用户名 3~20 位，密码 ≥ 6 位，`sha256(密码 + 盐)` 加密后入库 |
| 用户 | 登录 / 退出 | 登录成功签发 JWT（有效期 24h），前端存入 localStorage |
| 用户 | 登录拦截 | 未登录访问业务页面自动跳回登录页，并记住来源地址，登录后回跳 |
| 账单 | 新增 / 修改 / 删除 | 收支类型 + 金额 + 分类 + 日期 + 备注；改、删均校验数据归属 |
| 账单 | 列表与分页 | 每页 8 条，支持上一页 / 下一页 / 页码跳转 |
| 账单 | 条件筛选 | 日期区间 + 收支类型 + 关键字（备注/分类），并提供「今天 / 近 7 天 / 本月 / 上月 / 全部」快捷筛选 |
| 统计 | 收支总览 | 总收入、总支出、结余、账单笔数 + 本月概览与支出占比条 |
| 统计 | 月度趋势 | 柱状图（收入 / 支出）+ 折线（结余），可切换近 3 / 6 / 12 个月 |
| 统计 | 分类构成 | 横向条形图 + 明细表（金额、笔数、占比） |
| 交互 | 弹窗提示 / 确认框 | 自写 toast 与 confirmBox，替代原生 alert / confirm |
| 交互 | 表单校验 | 实时错误提示、金额抖动动画、密码强度条、备注字数统计 |

---

## 二、技术栈

- **前端**：Vue 3（Composition API / SFC）· Vue Router 4 · Vite · CSS3（CSS 变量 + Flex/Grid + 媒体查询）· Axios（HTTP）· Chart.js（图表）
- **后端**：Node.js · Express 4 · mysql2（连接池）· jsonwebtoken（JWT）· cors
- **数据库**：MySQL 8（utf8mb4 / InnoDB）
- **配套脚本**：零依赖 Node 脚本（数据库初始化、接口自检），以及可选的无数据库 mock 服务

---

## 三、目录结构

```
.
├── README.md                  ← 本文档
├── mock-server.js             ← 可选：无数据库的演示服务（内存 + mock-db.json）
├── mock-db.json               ← mock 服务的数据文件
├── backend/                   ← 后端（Express）
│   ├── app.js                 入口：中间件装配、路由注册、静态托管、启动与数据库自检
│   ├── package.json
│   ├── config/
│   │   ├── db.js              数据库连接池 + dbHealth() 体检
│   │   └── constant.js        JWT 密钥、有效期、账单类型常量
│   ├── controller/
│   │   ├── userController.js  注册 / 登录 / 用户信息
│   │   └── billController.js  账单 CRUD + 三个统计接口
│   ├── router/
│   │   ├── userRouter.js      /api/user/*
│   │   └── billRouter.js      /api/bill/*
│   ├── middleware/
│   │   └── auth.js            JWT 鉴权中间件
│   ├── utils/index.js         统一响应封装 + 密码加密
│   ├── scripts/
│   │   ├── init-db.js         数据库体检 / 初始化（--check / --init / --seed / --force）
│   │   └── api-test.js        接口自检（23 项冒烟用例）
│   └── sql/
│       ├── bill.sql           表结构（幂等，可重复执行）
│       └── seed.sql           示例数据（幂等，可重复执行）
├── frontend/                  ← 前端（Vue 3 + Vite）
│   ├── package.json
│   ├── vite.config.js         开发代理 /api → 127.0.0.1:3000
│   ├── index.html             Vite 入口
│   ├── dist/                  构建产物（由 Express 托管）
│   └── src/
│       ├── main.js / App.vue  应用入口与全局布局
│       ├── api/index.js       Axios 封装（自动带 token、401 拦截）
│       ├── router/index.js    路由表与登录守卫
│       ├── composables/       Toast / Confirm 全局反馈状态
│       ├── utils/             鉴权、格式化、分类字典
│       ├── components/        AppHeader / AppFooter / FeedbackHost
│       ├── views/             Login / Register / Index / AddBill / BillList / Statistic
│       └── styles/            从原版迁移的设计系统与页面样式
└── frontend-legacy/           ← 改造前的原生 HTML/JS 版本（备份保留）
```

---

## 四、运行步骤（快速开始）

### 1. 环境要求

- Node.js ≥ 18（Vite 6 要求，本项目在 v22 上验证通过）
- MySQL ≥ 5.7（本项目在 MySQL 8.0.35 上验证通过）

### 2. 安装依赖

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. 初始化数据库

```bash
npm run db:check     # 体检：连接是否正常、表/字段/索引是否齐全（只读，不写库）
npm run db:init      # 初始化：建库建表 + 自动补齐缺失字段和索引 + 空表时写入示例数据
```

预期输出：

```
▶ 1/4 检查数据库     ✓ 数据库 xuxin 已存在
▶ 2/4 检查数据表     ✓ 已执行 bill.sql
▶ 3/4 检查字段与索引 ✓ 已补上 bill.category（字段）/ idx_user_date / idx_user_type
▶ 4/4 检查数据       ✓ 示例数据已写入，测试账号：admin / 123456
```

也可以在 Navicat 中依次执行 `backend/sql/bill.sql`（结构）与 `backend/sql/seed.sql`（数据）。

### 4. 构建前端

```bash
cd frontend
npm run build    # 产物输出到 frontend/dist
```

开发调试可另开终端执行 `npm run dev`（Vite 5173，已配置 `/api` 代理到 3000）。

### 5. 启动后端

```bash
cd backend
npm start        # 或 npm run dev（node --watch 热重启）
```

启动成功打印：

```
==============================================
  个人记账本后端服务已启动
  接口地址：http://127.0.0.1:3000/api
  前端页面：http://127.0.0.1:3000/login
  数据库：xuxin 连接正常（MySQL 8.0.46，表：bill、user）
==============================================
```

后端同时托管 `frontend/dist` 并支持 Vue Router history 回退，**页面与接口同源**，不存在跨域问题。
浏览器打开 <http://127.0.0.1:3000/login>，使用测试账号 **admin / 123456** 或 **demo / 123456** 登录。

### 6. 一键自检（可选）

```bash
npm run test:api     # 另开终端执行，23 项用例全部通过才返回退出码 0
```

---

## 五、数据库设计

- 数据库名：**`xuxin`**（与本机 Navicat 中的库保持一致），字符集 `utf8mb4`，引擎 InnoDB
- 连接参数集中在 `backend/config/db.js`，全部支持环境变量覆盖：

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DB_HOST` | 127.0.0.1 | 数据库地址 |
| `DB_PORT` | 3306 | 端口 |
| `DB_USER` | root | 用户名 |
| `DB_PASSWORD` | 123456 | 密码 |
| `DB_NAME` | xuxin | 库名 |

示例：`DB_PASSWORD=你的密码 npm start`

### 5.1 表关系

```
user (1) ────< (N) bill      一个用户拥有多笔账单；user_id 外键，删除用户时账单级联删除
```

### 5.2 用户表 `user`

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INT | 主键、自增 | 用户 id |
| username | VARCHAR(50) | NOT NULL、唯一索引 `uk_username` | 用户名 |
| password | VARCHAR(100) | NOT NULL | `sha256(密码 + '\|bill_book')`，不存明文 |
| create_time | DATETIME | NOT NULL，默认 CURRENT_TIMESTAMP | 注册时间 |

### 5.3 账单表 `bill`

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INT | 主键、自增 | 账单 id |
| user_id | INT | NOT NULL，外键 → user(id) | 所属用户 |
| type | TINYINT | NOT NULL | 1 = 收入，2 = 支出 |
| money | DECIMAL(10,2) | NOT NULL | 金额，保留两位小数 |
| category | VARCHAR(20) | NOT NULL，默认 '其他' | 分类，统计分析页的统计维度 |
| remark | VARCHAR(200) | 可空 | 备注 |
| bill_date | DATE | NOT NULL | 账单日期 |
| create_time | DATETIME | NOT NULL，默认 CURRENT_TIMESTAMP | 创建时间 |

索引与外键：

| 名称 | 类型 | 字段 | 作用 |
| --- | --- | --- | --- |
| `idx_user_date` | 普通索引 | (user_id, bill_date) | 列表按用户 + 日期区间过滤 |
| `idx_user_type` | 普通索引 | (user_id, type) | 统计按用户 + 收支类型聚合 |
| `fk_bill_user` | 外键 | user_id → user(id) | 保证数据归属，级联删除 |

> **注意**：若 `bill` 表缺少 `category` 字段（手工 SQL 建表时容易漏），记账与统计接口会全部报错。
> 执行 `npm run db:init` 会自动检测并 `ALTER` 补上，**不会删除已有数据**。
> 只有确实需要清空重来时才用 `node scripts/init-db.js --init --force`（会删除 user / bill 两张表）。

### 5.4 示例数据

`sql/seed.sql` 写入 2 个用户、16 条账单，覆盖最近 3 个月，便于直接看到月度趋势与分类占比：

| 账号 | 密码 | 数据量 |
| --- | --- | --- |
| admin | 123456 | 14 笔（收入：工资 / 兼职；支出：居住 / 餐饮 / 购物 / 交通 / 娱乐 / 学习） |
| demo | 123456 | 2 笔 |

脚本已做幂等处理：用户行用 `INSERT IGNORE`，账单行仅在表为空时写入，**重复执行不会产生重复数据**。

---

## 六、后端设计

### 6.1 分层结构

```
请求 → app.js（中间件）→ router（只做分发）→ middleware/auth（鉴权）→ controller（业务 + SQL）→ db.js（连接池）→ MySQL
                                                                    ↓
                                                              utils（统一响应）
```

- **config 层**：`db.js` 连接池、`constant.js` 常量
- **middleware 层**：`auth.js` 解析 JWT 并挂载 `req.user`
- **router 层**：只做路径与方法映射，不写业务逻辑
- **controller 层**：参数校验 → SQL → 组装响应；**所有 SQL 使用 `?` 占位符**，防止 SQL 注入
- **utils 层**：`ok / fail / error` 统一响应 + `hashPassword`

### 6.2 统一响应格式

```json
{ "code": 200, "msg": "操作成功", "data": {} }
```

| code | 含义 |
| --- | --- |
| 200 | 成功 |
| 400 | 业务失败（参数错误、账号密码错误等，原因见 msg） |
| 401 | 未登录或 token 失效（前端自动清理登录态并跳登录页） |
| 404 | 接口不存在 |
| 500 | 服务器内部错误 |

### 6.3 鉴权方式

登录接口返回 JWT，前端存于 `localStorage.bill_token`，之后每个请求通过**请求头 `token`** 携带。
`middleware/auth.js` 校验签名与过期时间，通过后把 `{ id, username }` 挂到 `req.user`；
controller 中所有 SQL 都带 `user_id = req.user.id` 条件，**用户只能操作自己的数据**。

### 6.4 接口清单

#### 用户模块

| 方法 | 路径 | 参数 | 返回 | 说明 |
| --- | --- | --- | --- | --- |
| POST | `/api/user/register` | `{username, password}` | `null` | 注册，用户名唯一 |
| POST | `/api/user/login` | `{username, password}` | `{token, userId, username}` | 登录 |
| GET | `/api/user/info` | 需鉴权 | `{id, username, create_time}` | 当前登录用户 |
| GET | `/api/health` | — | `{server, database}` | 健康检查，含数据库连通状态 |

#### 账单模块（全部需鉴权）

| 方法 | 路径 | 参数 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/bill/add` | `{type, money, category, remark, bill_date}` | 新增账单 |
| GET | `/api/bill/list` | `startDate & endDate & type & keyword & page & pageSize` | 列表 + 分页 + 筛选 |
| GET | `/api/bill/detail/:id` | 路径参数 id | 单条详情（编辑回填用） |
| POST | `/api/bill/update` | `{id, type, money, category, remark, bill_date}` | 修改（校验归属） |
| POST | `/api/bill/delete` | `{id}` | 删除（校验归属） |
| GET | `/api/bill/stat` | — | 收支总览 + 本月概览 |
| GET | `/api/bill/stat/monthly` | `months`（3 / 6 / 12，默认 6） | 月度趋势，空月份自动补 0 |
| GET | `/api/bill/stat/category` | `type`（1 收入 / 2 支出，默认 2）、`startDate`、`endDate` | 分类聚合 |

`/api/bill/stat` 返回示例：

```json
{
  "code": 200,
  "msg": "操作成功",
  "data": {
    "totalIncome": 26100, "totalPay": 8677.5, "balance": 17422.5, "totalCount": 14,
    "monthIncome": 8900, "monthPay": 2617, "monthBalance": 6283, "monthCount": 7
  }
}
```

### 6.5 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm start` | 启动服务（默认 3000，`PORT` 环境变量可改） |
| `npm run dev` | `node --watch` 热重启 |
| `npm run db:check` | 数据库体检（只读），有问题退出码 1 |
| `npm run db:init` | 建库建表 + 补字段补索引 + 空表灌示例数据 |
| `npm run db:seed` | 只灌示例数据（表为空时才写） |
| `npm run test:api` | 接口自检，23 项用例 |

`scripts/init-db.js` 的原理是读 `information_schema` 与期望结构逐项比对（索引按**字段组合**比对，避免重复添加），
缺什么就 `ALTER` 补什么，因此老库升级、换电脑部署都只需一条命令，且不会误删数据。

---

## 七、前端设计

### 7.1 页面清单（Vue SFC）

| 路由 | 组件 | 引入样式 | 主要功能 |
| --- | --- | --- | --- |
| `/login` | `LoginView.vue` | common + login | 登录、记住用户名、密码显示切换、登录后回跳来源页 |
| `/register` | `RegisterView.vue` | common + login | 注册、密码强度条、两次密码一致性校验 |
| `/index` | `IndexView.vue` | common + index | 四张统计卡、最近账单、本月概览进度条、快捷操作 |
| `/addBill` | `AddBillView.vue` | common + addBill | 收支类型切换（联动分类）、金额、分类标签、日期、备注、表单校验；带 `?id=` 进入编辑模式 |
| `/billList` | `BillListView.vue` | common + billList | 筛选条、快捷时间范围、汇总卡、明细表、分页、修改 / 删除 |
| `/statistic` | `StatisticView.vue` | common + statistic | 统计卡、月度趋势图、收支占比环图、分类构成图 + 明细表、记账小结 |

顶部导航、页脚与全局反馈由 `App.vue` 统一装配；`router.beforeEach` 做登录守卫（`meta.requiresAuth`），未登录跳转到 `/login?redirect=<来源路径>`，登录后自动回跳。登录页与注册页不显示业务导航。

### 7.2 公共模块

| 模块 | 内容 | 说明 |
| --- | --- | --- |
| `api/index.js` | `request(url, method, data)` | Axios 封装：baseURL `/api`、自动带 `token`、统一处理 401、剥离 `res.data` |
| `utils/auth.js` | `getToken()` / `setLogin()` / `clearLogin()` 等 | 登录态与记住用户名读写（localStorage 键名与原版一致） |
| `composables/useFeedback.js` | `toast()` / `confirmBox()` | 全局响应式轻提示与确认框（返回 Promise） |
| `utils/format.js` | `fmtMoney()` / `fmtSigned()` / `today()` / `monthRange()` / `debounce()` | 金额、日期与防抖工具 |
| `utils/categories.js` | `categoriesOf(type)` / `categoryIcon(type, name)` | 收入 5 类 / 支出 8 类及对应图标 |
| `components/` | `AppHeader` / `AppFooter` / `FeedbackHost` | 导航高亮、退出确认、Toast 与 Modal 渲染 |

接口基础地址为 `/api`：开发时由 `vite.config.js` 代理到 `http://127.0.0.1:3000/api`，生产时与 Express 同源。

### 7.3 样式组织

- `common.css` 是**设计系统**：CSS 变量、重置、布局容器、顶部导航、页脚、卡片、统计卡、按钮与表单、表格与分页、徽标、Toast / Modal、空状态、响应式断点。
- 其余 5 个 CSS 文件只写各自页面特有的结构，避免互相污染。

| 变量 | 值 | 用途 |
| --- | --- | --- |
| `--primary` | #4f6ef7 | 主色（按钮、导航选中、图表强调） |
| `--income` | #e0433a | 收入（中式习惯：红 = 进账） |
| `--expense` | #00a870 | 支出（绿 = 出账） |
| `--bg` / `--card` | #f4f6fb / #ffffff | 页面底色 / 卡片底色 |
| `--radius` / `--radius-lg` | 12px / 18px | 圆角 |

响应式断点：**1180px**（四栏转两栏）、**900px**（三 / 两栏转单栏）、**768px**（移动端：导航换行、卡片单列、表格横向滚动、筛选条全宽）。

---

## 八、无数据库的演示模式（可选）

本机没有 MySQL 时，可启动零依赖的演示服务：

```bash
node mock-server.js        # 然后打开 http://127.0.0.1:3000/login
```

它提供与真实后端**完全一致的接口路径与返回结构**，数据存在 `mock-db.json`（重启不丢），同样支持 admin / 123456。

> ⚠️ mock 服务与真实后端都监听 `3000` 端口，**同一时间只能启动一个**；并同样托管 `frontend/dist`，需先构建前端。
> 正式演示与验收请使用 `backend` 下的真实后端。

---

## 九、常见问题排查

| 现象 | 原因与处理 |
| --- | --- |
| 页面提示「无法连接后端服务」 | 后端未启动。执行 `cd backend && npm start` |
| `/api/health` 返回「数据库不可用」 | 执行 `npm run db:check` 看具体错误；MySQL 未启动、密码不对、库不存在都会体现在这里 |
| 报错 `ER_BAD_DB_ERROR` | 库名不对。改 `DB_NAME` 环境变量，或执行 `npm run db:init` 建库 |
| 报错 `Unknown column 'category'` | `bill` 表缺字段，执行 `npm run db:init` 自动补列 |
| 登录后立刻跳回登录页 | token 过期（24h）或被清理，重新登录即可 |
| 修改样式后页面没变化 | 浏览器缓存，Ctrl + F5 强制刷新 |
| 3000 端口被占用 | mock 服务与真实后端二选一；或用 `PORT=3001 npm start` |

---

## 十、已知问题与后续优化

**现状**（旧说明中提到的几点已完成）

- 密码已使用 `sha256(密码 + 盐)` 存储，数据库中无明文
- 已实现图表可视化（月度趋势、收支占比、分类构成）
- 已实现账单编辑页面（新增 / 编辑共用 `/addBill?id=xx`）
- 已实现分页（每页 8 条）

**可继续优化**

1. 密码改用 `bcrypt`（带随机盐，抗彩虹表）
2. 支持导出 CSV / Excel、账单备注批量编辑
3. 增加预算功能（按分类设置月度预算并提醒）
4. 分页条数可配置、列表支持按金额排序
5. 增加暗色主题（现有 CSS 变量体系下只需覆盖变量）

---

## 十一、实训知识点对照

| 课程要求 | 落地位置 |
| --- | --- |
| Vue 3 组件化 | 六个 SFC 页面 + 公共布局 / 反馈组件、Composition API 响应式状态 |
| Vue Router 路由 | history 模式、登录守卫与登录后回跳来源页 |
| CSS3 布局与美化 | Grid / Flex 布局、CSS 变量、过渡动画、媒体查询响应式 |
| JavaScript 交互 | 表单校验、响应式数据渲染、防抖、localStorage |
| Ajax 异步请求 | `api/index.js` 的 Axios 封装 + 各页面数据渲染 |
| 数据可视化 | `StatisticView.vue` 的柱状图 / 折线图 / 环形图 / 横向条形图 |
| Node + Express 后端 | 分层架构（config / router / controller / middleware / utils） |
| MySQL 数据库 | 两张表 + 索引 + 外键 + 建表 / 初始化 / 自检脚本 |
| 登录鉴权 | JWT 签发与校验、401 统一拦截 |
| 工程化意识 | 统一响应格式、参数校验、SQL 占位符防注入、一键自检脚本 |
