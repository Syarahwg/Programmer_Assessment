const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Resolve DB path from env or default
const dbPath = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : path.resolve(__dirname, '../../../data/orders.db');

// Ensure the directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

// Create orders table if it doesn't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no            TEXT    NOT NULL UNIQUE,
    customer_name       TEXT    NOT NULL,
    phone               TEXT    NOT NULL,
    address             TEXT    NOT NULL,
    problem_description TEXT    NOT NULL,
    service_type        TEXT    NOT NULL CHECK(service_type IN ('Installation','Servicing','Repair','Gas Refill','Cleaning')),
    quoted_price        REAL    NOT NULL,
    assigned_technician TEXT,
    admin_notes         TEXT,
    status              TEXT    NOT NULL DEFAULT 'New'
                          CHECK(status IN ('New','Assigned','In Progress','Job Done','Reviewed','Closed')),
    created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at          TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

// Create job_completions table if it doesn't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS job_completions (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id          INTEGER NOT NULL REFERENCES orders(id),
    work_done         TEXT    NOT NULL,
    extra_charges     REAL    NOT NULL DEFAULT 0,
    final_amount      REAL    NOT NULL,
    remarks           TEXT,
    technician_name   TEXT    NOT NULL,
    completed_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

module.exports = db;
