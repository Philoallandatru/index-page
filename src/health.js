'use strict';
// 定时探测每个项目的访问地址是否可达，结果在卡片上以小圆点展示。
const db = require('./db');

async function probe(target) {
  try {
    const res = await fetch(target, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(6000) });
    res.body?.cancel().catch(() => {});
    return res.status < 500 ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

async function checkAll(baseUrl) {
  const rows = db.prepare('SELECT id, url FROM projects').all();
  const now = new Date().toISOString();
  const stmt = db.prepare('UPDATE projects SET health_status = ?, health_checked_at = ? WHERE id = ?');
  await Promise.all(
    rows.map(async (r) => {
      const target = r.url.startsWith('/') ? baseUrl + r.url : r.url;
      stmt.run(await probe(target), now, r.id);
    })
  );
}

function start(baseUrl, intervalMs) {
  if (!intervalMs || intervalMs <= 0) return;
  const run = () => checkAll(baseUrl).catch((e) => console.error('[health]', e.message));
  setTimeout(run, 2000);
  setInterval(run, intervalMs).unref();
}

module.exports = { start, checkAll };
