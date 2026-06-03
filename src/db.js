const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'pastes.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// Create table
db.exec(`
  CREATE TABLE IF NOT EXISTS pastes (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL DEFAULT 'Untitled',
    content     TEXT NOT NULL,
    language    TEXT NOT NULL DEFAULT 'plaintext',
    expires_at  INTEGER,           -- Unix timestamp, NULL = never expire
    created_at  INTEGER NOT NULL DEFAULT (unixepoch()),
    views       INTEGER NOT NULL DEFAULT 0
  )
`);

// Prepared statements
const stmts = {
  insert: db.prepare(`
    INSERT INTO pastes (id, title, content, language, expires_at)
    VALUES (@id, @title, @content, @language, @expires_at)
  `),

  findById: db.prepare(`
    SELECT * FROM pastes WHERE id = ? AND (expires_at IS NULL OR expires_at > unixepoch())
  `),

  incrementViews: db.prepare(`
    UPDATE pastes SET views = views + 1 WHERE id = ?
  `),

  deleteExpired: db.prepare(`
    DELETE FROM pastes WHERE expires_at IS NOT NULL AND expires_at <= unixepoch()
  `),

  recent: db.prepare(`
    SELECT id, title, language, created_at, views
    FROM pastes
    WHERE expires_at IS NULL OR expires_at > unixepoch()
    ORDER BY created_at DESC
    LIMIT 20
  `),
};

// Auto-cleanup expired pastes every hour
setInterval(() => {
  const result = stmts.deleteExpired.run();
  if (result.changes > 0) {
    console.log(`[cleanup] Deleted ${result.changes} expired paste(s)`);
  }
}, 60 * 60 * 1000);

module.exports = { db, stmts };
