'use strict';
// 命令行创建管理员或重置密码：
//   npm run create-admin -- <用户名> <密码>
// 用户名已存在时会重置其密码（忘记密码时使用）。
const db = require('../src/db');
const auth = require('../src/auth');

const [username, password] = process.argv.slice(2);
if (!username || !password) {
  console.error('用法: npm run create-admin -- <用户名> <密码>');
  process.exit(1);
}

try {
  const row = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
  if (row) {
    auth.setPassword(row.id, password);
    console.log(`已重置管理员 ${username} 的密码`);
  } else {
    auth.createAdmin(username, password);
    console.log(`已创建管理员 ${username}`);
  }
} catch (e) {
  console.error('失败:', e.message);
  process.exit(1);
}
