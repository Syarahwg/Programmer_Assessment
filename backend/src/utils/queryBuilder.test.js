/**
 * queryBuilder.test.js
 *
 * Unit tests for classifyQuestion() and fetchContext() in queryBuilder.js.
 * Uses an in-memory SQLite database to test real SQL execution.
 */

const Database = require('better-sqlite3');
const { classifyQuestion, fetchContext } = require('./queryBuilder');

// ---------------------------------------------------------------------------
// Helpers — in-memory DB setup
// ---------------------------------------------------------------------------

/**
 * Creates a fresh in-memory SQLite database with the same schema as
 * the production database, seeded with a small set of known records.
 *
 * @returns {import('better-sqlite3').Database}
 */
function createTestDb() {
  const db = new Database(':memory:');

  db.exec(`
    CREATE TABLE orders (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no            TEXT    NOT NULL UNIQUE,
      customer_name       TEXT    NOT NULL,
      phone               TEXT    NOT NULL,
      address             TEXT    NOT NULL,
      problem_description TEXT    NOT NULL,
      service_type        TEXT    NOT NULL,
      quoted_price        REAL    NOT NULL,
      assigned_technician TEXT,
      admin_notes         TEXT,
      status              TEXT    NOT NULL DEFAULT 'New',
      created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at          TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE job_completions (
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

  // Insert orders
  const insertOrder = db.prepare(`
    INSERT INTO orders (order_no, customer_name, phone, address, problem_description, service_type, quoted_price, assigned_technician, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const today = new Date().toISOString().slice(0, 10);

  insertOrder.run('ORDER001', 'Ahmad Bin Ali',   '0123456789', 'KL', 'AC not cold', 'Cleaning',     150, 'Ali',    'Job Done',    today, today);
  insertOrder.run('ORDER002', 'Siti Binti Omar', '0129876543', 'PJ', 'Gas leak',    'Gas Refill',   200, 'John',   'In Progress', today, today);
  insertOrder.run('ORDER003', 'Ravi Kumar',      '0111234567', 'SJ', 'No power',    'Repair',       350, 'Bala',   'New',         today, today);
  insertOrder.run('ORDER004', 'Lim Wei',         '0167654321', 'KL', 'Installation','Installation', 600, 'Yusoff', 'Assigned',    today, today);
  insertOrder.run('ORDER005', 'Ahmad Bin Ali',   '0123456789', 'KL', 'Servicing',   'Servicing',    180, 'Ali',    'Job Done',    today, today);

  // Insert job_completions — all completed today so date-range queries work
  const insertCompletion = db.prepare(`
    INSERT INTO job_completions (order_id, work_done, extra_charges, final_amount, technician_name, completed_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertCompletion.run(1, 'Cleaned filters', 0,  150, 'Ali',    `${today}T10:00:00`);
  insertCompletion.run(5, 'Full service',    20, 200, 'Ali',    `${today}T14:00:00`);
  insertCompletion.run(2, 'Refilled gas',    0,  200, 'John',   `${today}T11:00:00`);
  insertCompletion.run(3, 'Fixed wiring',    50, 400, 'Bala',   `${today}T09:00:00`);

  return db;
}

// ---------------------------------------------------------------------------
// classifyQuestion — keyword classification
// ---------------------------------------------------------------------------

describe('classifyQuestion', () => {
  describe('technician_jobs', () => {
    test('classifies "What jobs did Ali complete last week?"', () => {
      expect(classifyQuestion('What jobs did Ali complete last week?')).toBe('technician_jobs');
    });

    test('classifies "Show me jobs John did this week"', () => {
      expect(classifyQuestion('Show me jobs John did this week')).toBe('technician_jobs');
    });

    test('classifies "What did Bala complete today?"', () => {
      expect(classifyQuestion('What did Bala complete today?')).toBe('technician_jobs');
    });

    test('classifies "Yusoff jobs this month"', () => {
      expect(classifyQuestion('Yusoff jobs this month')).toBe('technician_jobs');
    });
  });

  describe('technician_ranking', () => {
    test('classifies "Which technician completed the most jobs this week?"', () => {
      expect(classifyQuestion('Which technician completed the most jobs this week?')).toBe('technician_ranking');
    });

    test('classifies "Who is the top technician?"', () => {
      expect(classifyQuestion('Who is the top technician?')).toBe('technician_ranking');
    });

    test('classifies "Show technician ranking"', () => {
      expect(classifyQuestion('Show technician ranking')).toBe('technician_ranking');
    });
  });

  describe('job_count', () => {
    test('classifies "How many jobs were completed today?"', () => {
      expect(classifyQuestion('How many jobs were completed today?')).toBe('job_count');
    });

    test('classifies "Count completed jobs this week"', () => {
      expect(classifyQuestion('Count completed jobs this week')).toBe('job_count');
    });

    test('classifies "How many completed today"', () => {
      expect(classifyQuestion('How many completed today')).toBe('job_count');
    });
  });

  describe('revenue', () => {
    test('classifies "What is the total revenue this month?"', () => {
      expect(classifyQuestion('What is the total revenue this month?')).toBe('revenue');
    });

    test('classifies "Total amount collected this week"', () => {
      expect(classifyQuestion('Total amount collected this week')).toBe('revenue');
    });

    test('classifies "Show revenue for today"', () => {
      expect(classifyQuestion('Show revenue for today')).toBe('revenue');
    });
  });

  describe('order_status', () => {
    test('classifies "How many orders are In Progress?"', () => {
      expect(classifyQuestion('How many orders are In Progress?')).toBe('order_status');
    });

    test('classifies "Show order status breakdown"', () => {
      expect(classifyQuestion('Show order status breakdown')).toBe('order_status');
    });

    test('classifies "How many new orders are there?"', () => {
      expect(classifyQuestion('How many new orders are there?')).toBe('order_status');
    });
  });

  describe('customer_lookup', () => {
    test('classifies "Find orders for Ahmad"', () => {
      expect(classifyQuestion('Find orders for Ahmad')).toBe('customer_lookup');
    });

    test('classifies "Show customer orders for Siti"', () => {
      expect(classifyQuestion('Show customer orders for Siti')).toBe('customer_lookup');
    });

    test('classifies "Customer Ravi orders"', () => {
      expect(classifyQuestion('Customer Ravi orders')).toBe('customer_lookup');
    });
  });

  describe('price_filter', () => {
    test('classifies "Show orders above RM500"', () => {
      expect(classifyQuestion('Show orders above RM500')).toBe('price_filter');
    });

    test('classifies "Orders over RM300"', () => {
      expect(classifyQuestion('Orders over RM300')).toBe('price_filter');
    });

    test('classifies "Find orders more than RM200"', () => {
      expect(classifyQuestion('Find orders more than RM200')).toBe('price_filter');
    });
  });

  describe('unknown', () => {
    test('returns unknown for an unrelated question', () => {
      expect(classifyQuestion('What is the weather today?')).toBe('unknown');
    });

    test('returns unknown for an empty string', () => {
      expect(classifyQuestion('')).toBe('unknown');
    });

    test('returns unknown for null', () => {
      expect(classifyQuestion(null)).toBe('unknown');
    });

    test('returns unknown for a general knowledge question', () => {
      expect(classifyQuestion('Who invented the telephone?')).toBe('unknown');
    });
  });
});

// ---------------------------------------------------------------------------
// fetchContext — context string structure
// ---------------------------------------------------------------------------

describe('fetchContext', () => {
  let db;

  beforeEach(() => {
    db = createTestDb();
  });

  afterEach(() => {
    db.close();
  });

  describe('technician_jobs', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('What jobs did Ali complete today?', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: technician_jobs');
      expect(ctx).toContain('Technician: Ali');
      expect(ctx).toContain('Date range:');
      expect(ctx).toContain('Results (');
    });

    test('includes job records for Ali', () => {
      const ctx = fetchContext('What jobs did Ali complete today?', db);
      // Ali has 2 completions today (ORDER001, ORDER005)
      expect(ctx).toContain('ORDER001');
      expect(ctx).toContain('ORDER005');
    });

    test('does not include records for other technicians', () => {
      const ctx = fetchContext('What jobs did Ali complete today?', db);
      expect(ctx).not.toContain('John');
      expect(ctx).not.toContain('Bala');
    });

    test('each record line contains order_no, service_type, status, final amount, and completed date', () => {
      const ctx = fetchContext('What jobs did Ali complete today?', db);
      // ORDER001: Cleaning, Job Done, RM150
      expect(ctx).toMatch(/ORDER001.*Cleaning.*Job Done.*RM150/);
    });
  });

  describe('technician_ranking', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('Which technician completed the most jobs this week?', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: technician_ranking');
      expect(ctx).toContain('Date range:');
      expect(ctx).toContain('Results (');
    });

    test('lists technicians with job counts', () => {
      const ctx = fetchContext('Which technician completed the most jobs this week?', db);
      // Ali has 2, John has 1, Bala has 1
      expect(ctx).toContain('Ali');
      expect(ctx).toContain('John');
      expect(ctx).toContain('Bala');
    });

    test('includes rank numbers', () => {
      const ctx = fetchContext('Show technician ranking', db);
      expect(ctx).toMatch(/1\./);
      expect(ctx).toMatch(/2\./);
    });
  });

  describe('job_count', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('How many jobs were completed today?', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: job_count');
      expect(ctx).toContain('Date range:');
      expect(ctx).toContain('Total completed jobs:');
    });

    test('returns the correct count for today', () => {
      const ctx = fetchContext('How many jobs were completed today?', db);
      // 4 completions inserted for today
      expect(ctx).toContain('Total completed jobs: 4');
    });
  });

  describe('revenue', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('What is the total revenue today?', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: revenue');
      expect(ctx).toContain('Date range:');
      expect(ctx).toContain('Total revenue: RM');
    });

    test('returns the correct revenue sum for today', () => {
      const ctx = fetchContext('What is the total revenue today?', db);
      // 150 + 200 + 200 + 400 = 950
      expect(ctx).toContain('Total revenue: RM950');
    });
  });

  describe('order_status', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('Show order status breakdown', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: order_status');
      expect(ctx).toContain('Results (');
    });

    test('includes all statuses present in the database', () => {
      const ctx = fetchContext('How many orders are In Progress?', db);
      expect(ctx).toContain('Job Done');
      expect(ctx).toContain('In Progress');
      expect(ctx).toContain('New');
      expect(ctx).toContain('Assigned');
    });

    test('each status line shows count', () => {
      const ctx = fetchContext('Show order status breakdown', db);
      // "Job Done: 2 orders" (ORDER001 and ORDER005)
      expect(ctx).toMatch(/Job Done: 2 orders/);
    });
  });

  describe('customer_lookup', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('Find orders for Ahmad', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: customer_lookup');
      expect(ctx).toContain('Customer search:');
      expect(ctx).toContain('Results (');
    });

    test('returns matching orders for a known customer', () => {
      const ctx = fetchContext('Find orders for Ahmad', db);
      // Ahmad Bin Ali has ORDER001 and ORDER005
      expect(ctx).toContain('ORDER001');
      expect(ctx).toContain('ORDER005');
    });

    test('does not return orders for non-matching customers', () => {
      const ctx = fetchContext('Find orders for Ahmad', db);
      expect(ctx).not.toContain('ORDER002');
      expect(ctx).not.toContain('ORDER003');
    });

    test('each record line contains order_no, customer_name, service_type, status, and quoted price', () => {
      const ctx = fetchContext('Find orders for Ahmad', db);
      expect(ctx).toMatch(/ORDER001.*Ahmad Bin Ali.*Cleaning.*Job Done.*RM150/);
    });
  });

  describe('price_filter', () => {
    test('returns context string with correct header fields', () => {
      const ctx = fetchContext('Show orders above RM300', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: price_filter');
      expect(ctx).toContain('Price threshold: RM300');
      expect(ctx).toContain('Results (');
    });

    test('returns only orders above the threshold', () => {
      const ctx = fetchContext('Show orders above RM300', db);
      // ORDER003 (350) and ORDER004 (600) are above 300
      expect(ctx).toContain('ORDER003');
      expect(ctx).toContain('ORDER004');
      // ORDER001 (150), ORDER002 (200), ORDER005 (180) are not
      expect(ctx).not.toContain('ORDER001');
      expect(ctx).not.toContain('ORDER002');
      expect(ctx).not.toContain('ORDER005');
    });

    test('each record line contains order_no, customer_name, service_type, status, and quoted price', () => {
      const ctx = fetchContext('Show orders above RM300', db);
      expect(ctx).toMatch(/ORDER004.*Lim Wei.*Installation.*Assigned.*RM600/);
    });
  });

  describe('unknown', () => {
    test('returns a data not available context string', () => {
      const ctx = fetchContext('What is the weather today?', db);
      expect(ctx).toContain('SYSTEM DATA:');
      expect(ctx).toContain('Query type: unknown');
      expect(ctx).toContain('Data not available');
    });

    test('mentions available data categories', () => {
      const ctx = fetchContext('Who invented the telephone?', db);
      expect(ctx).toContain('Available data:');
    });

    test('does not throw for empty string question', () => {
      expect(() => fetchContext('', db)).not.toThrow();
      const ctx = fetchContext('', db);
      expect(ctx).toContain('Query type: unknown');
    });
  });
});
