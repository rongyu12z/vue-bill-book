-- =====================================================================
--  个人记账本系统 —— 示例数据脚本
--  数据库：bill_book
--
--  用途：初始化演示数据，让首页/列表/统计页一打开就有内容可看
--  测试账号：admin / 123456      demo / 123456
--            （password 字段存的是 sha256(密码 + '|bill_book')，不能写明文）
--
--  幂等设计：
--    · 用户行用 INSERT IGNORE，依赖 uk_username 唯一索引，重复执行不会报错；
--    · 账单行只在 bill 表为空时插入，重复执行不会产生重复数据。
--  日常也可直接用：node scripts/init-db.js --seed
-- =====================================================================

USE `bill_book`;

-- ---------------------------------------------------------------------
-- 1. 测试用户（重复执行安全）
-- ---------------------------------------------------------------------
INSERT IGNORE INTO `user` (`username`, `password`) VALUES
('admin', '316c354228048d43f41d8ea3bbd38ca2950183ca989f39b621ce5ded28b6e948'),
('demo',  '316c354228048d43f41d8ea3bbd38ca2950183ca989f39b621ce5ded28b6e948');

-- ---------------------------------------------------------------------
-- 2. 账单示例数据（覆盖最近 3 个月，便于看月度趋势图）
--    仅当 bill 表为空时写入，避免重复执行后数据翻倍
-- ---------------------------------------------------------------------
INSERT INTO `bill` (`user_id`, `type`, `money`, `category`, `remark`, `bill_date`)
SELECT s.user_id, s.type, s.money, s.category, s.remark, s.bill_date
  FROM (
        -- admin（user_id = 1）：上上月
        SELECT 1 AS user_id, 1 AS type, 8600.00 AS money, '工资' AS category, '本月工资' AS remark,
               DATE_FORMAT(CURDATE() - INTERVAL 2 MONTH, '%Y-%m-10') AS bill_date
  UNION ALL SELECT 1, 2, 1800.00, '居住', '房租',           DATE_FORMAT(CURDATE() - INTERVAL 2 MONTH, '%Y-%m-11')
  UNION ALL SELECT 1, 2,  920.50, '餐饮', '日常吃饭',       DATE_FORMAT(CURDATE() - INTERVAL 2 MONTH, '%Y-%m-28')
        -- admin：上个月
  UNION ALL SELECT 1, 1, 8600.00, '工资', '本月工资',       DATE_FORMAT(CURDATE() - INTERVAL 1 MONTH, '%Y-%m-10')
  UNION ALL SELECT 1, 2, 1800.00, '居住', '房租',           DATE_FORMAT(CURDATE() - INTERVAL 1 MONTH, '%Y-%m-11')
  UNION ALL SELECT 1, 2,  460.00, '购物', '换季买衣服',     DATE_FORMAT(CURDATE() - INTERVAL 1 MONTH, '%Y-%m-18')
  UNION ALL SELECT 1, 2, 1080.00, '餐饮', '聚餐+日常吃饭',  DATE_FORMAT(CURDATE() - INTERVAL 1 MONTH, '%Y-%m-29')
        -- admin：本月
  UNION ALL SELECT 1, 1, 8600.00, '工资', '本月工资',       DATE_FORMAT(CURDATE(), '%Y-%m-10')
  UNION ALL SELECT 1, 1,  300.00, '兼职', '周末接单',       DATE_FORMAT(CURDATE(), '%Y-%m-15')
  UNION ALL SELECT 1, 2, 1800.00, '居住', '房租',           DATE_FORMAT(CURDATE(), '%Y-%m-11')
  UNION ALL SELECT 1, 2,  320.00, '餐饮', '本月前半月餐费', DATE_FORMAT(CURDATE(), '%Y-%m-16')
  UNION ALL SELECT 1, 2,  150.00, '交通', '地铁公交充值',   DATE_FORMAT(CURDATE(), '%Y-%m-17')
  UNION ALL SELECT 1, 2,  268.00, '娱乐', '电影+视频会员',  DATE_FORMAT(CURDATE(), '%Y-%m-18')
  UNION ALL SELECT 1, 2,   79.00, '学习', '技术书籍',       DATE_FORMAT(CURDATE(), '%Y-%m-19')
        -- demo（user_id = 2）
  UNION ALL SELECT 2, 1, 5000.00, '工资', '实习工资',       DATE_FORMAT(CURDATE(), '%Y-%m-05')
  UNION ALL SELECT 2, 2,  600.00, '居住', '合租房租',       DATE_FORMAT(CURDATE(), '%Y-%m-06')
       ) AS s
 WHERE NOT EXISTS (SELECT 1 FROM `bill`);

-- ---------------------------------------------------------------------
-- 3. 结果验证
-- ---------------------------------------------------------------------
SELECT '用户表数据条数' AS 项目, COUNT(*) AS 数量 FROM `user`
UNION ALL
SELECT '账单表数据条数', COUNT(*) FROM `bill`;
