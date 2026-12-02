'use strict';
// 使用 Node 内置的 node:sqlite（Node >= 22.13），无需编译原生依赖。
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'nav.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admins (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id   INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teams (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon        TEXT NOT NULL DEFAULT '🏢',
  leader      TEXT NOT NULL DEFAULT '',
  contact     TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id           INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  name              TEXT NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  url               TEXT NOT NULL,
  links             TEXT NOT NULL DEFAULT '[]',
  team              TEXT NOT NULL DEFAULT '',
  owner             TEXT NOT NULL DEFAULT '',
  contact           TEXT NOT NULL DEFAULT '',
  tags              TEXT NOT NULL DEFAULT '[]',
  status            TEXT NOT NULL DEFAULT 'online',
  icon              TEXT NOT NULL DEFAULT '✨',
  color             TEXT NOT NULL DEFAULT '#6366f1',
  sort_order        INTEGER NOT NULL DEFAULT 0,
  pinned            INTEGER NOT NULL DEFAULT 0,
  card_config       TEXT NOT NULL DEFAULT '{}',
  api_key_hash      TEXT UNIQUE,
  api_key_prefix    TEXT,
  health_status     TEXT NOT NULL DEFAULT 'unknown',
  health_checked_at TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS updates (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  external_id TEXT,
  title       TEXT NOT NULL,
  content     TEXT NOT NULL DEFAULT '',
  type        TEXT NOT NULL DEFAULT 'feature',
  link        TEXT NOT NULL DEFAULT '',
  source      TEXT NOT NULL DEFAULT 'admin',
  created_at  TEXT NOT NULL,
  UNIQUE (project_id, external_id)
);
CREATE INDEX IF NOT EXISTS idx_updates_project_time ON updates(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_updates_time ON updates(created_at DESC);
`);

// 兼容已存在旧版 projects 表的数据库：安全补齐 team_id / card_config 字段与索引
const projectCols = db.prepare('PRAGMA table_info(projects)').all();
if (!projectCols.some((c) => c.name === 'team_id')) {
  db.exec('ALTER TABLE projects ADD COLUMN team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL;');
}
if (!projectCols.some((c) => c.name === 'card_config')) {
  db.exec("ALTER TABLE projects ADD COLUMN card_config TEXT NOT NULL DEFAULT '{}';");
}
db.exec('CREATE INDEX IF NOT EXISTS idx_projects_team_id ON projects(team_id);');

/** 在事务中执行 fn，出错自动回滚 */
db.transaction = function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
};

module.exports = db;
