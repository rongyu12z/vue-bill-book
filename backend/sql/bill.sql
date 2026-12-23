-- =====================================================================
--  个人记账本系统 —— 数据库建表脚本（结构）
--  数据库：bill_book（可用环境变量 DB_NAME 覆盖）
--  字符集：utf8mb4（支持中文与 emoji 备注）
--  特点：全部使用 IF NOT EXISTS，可重复执行，不会清空已有数据
--
--  执行方式（二选一）：
--    1) Navicat：打开 bill_book 库 → 新建查询 → 粘贴本文件 → 运行
--    2) 命令行：cd backend && node scripts/init-db.js --init
--
--  示例数据见同目录 seed.sql（init-db.js 会在空表时自动执行）
--
--  说明：如果 bill 表是早期版本（缺 category 列），单独运行本文件不会补列；
--        请执行 node scripts/init-db.js --init，脚本会自动检测并 ALTER 补上。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 数据库
-- ---------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS `bill_book`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE `bill_book`;

-- ---------------------------------------------------------------------
-- 2. 用户表
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user` (
  `id`          INT           NOT NULL AUTO_INCREMENT COMMENT '用户id',
  `username`    VARCHAR(50)   NOT NULL                COMMENT '用户名（唯一）',
  `password`    VARCHAR(100)  NOT NULL                COMMENT '密码（sha256 加密后存储，不存明文）',
  `create_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '用户表';

-- ---------------------------------------------------------------------
-- 3. 账单表
--    每个用户只能看到自己的账单，用户注销时账单级联删除
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bill` (
  `id`          INT            NOT NULL AUTO_INCREMENT COMMENT '账单id',
  `user_id`     INT            NOT NULL                COMMENT '所属用户id',
  `type`        TINYINT        NOT NULL                COMMENT '类型：1收入 2支出',
  `money`       DECIMAL(10, 2) NOT NULL                COMMENT '金额（保留两位小数）',
  `category`    VARCHAR(20)    NOT NULL DEFAULT '其他' COMMENT '分类：餐饮/交通/购物/工资……',
  `remark`      VARCHAR(200)   DEFAULT NULL            COMMENT '备注',
  `bill_date`   DATE           NOT NULL                COMMENT '账单日期',
  `create_time` DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '记录创建时间',
  PRIMARY KEY (`id`),
  -- 高频查询字段建索引：列表按 (用户, 日期) 过滤，统计按 (用户, 类型) 聚合
  KEY `idx_user_date` (`user_id`, `bill_date`),
  KEY `idx_user_type` (`user_id`, `type`),
  CONSTRAINT `fk_bill_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '账单表';

-- ---------------------------------------------------------------------
-- 4. 结构自检（运行完可在结果里看到两张表的字段，确认 category 是否存在）
-- ---------------------------------------------------------------------
SELECT TABLE_NAME   AS 表名,
       COLUMN_NAME  AS 字段,
       COLUMN_TYPE  AS 类型,
       IS_NULLABLE  AS 可空,
       COLUMN_DEFAULT AS 默认值,
       COLUMN_COMMENT AS 说明
  FROM information_schema.COLUMNS
 WHERE TABLE_SCHEMA = 'bill_book' AND TABLE_NAME IN ('user', 'bill')
 ORDER BY TABLE_NAME, ORDINAL_POSITION;

SELECT TABLE_NAME AS 表名, INDEX_NAME AS 索引名, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS 字段
  FROM information_schema.STATISTICS
 WHERE TABLE_SCHEMA = 'bill_book' AND TABLE_NAME IN ('user', 'bill')
 GROUP BY TABLE_NAME, INDEX_NAME;
