const Database = require('better-sqlite3');
const { generateOrderNo } = require('./orderNo');

/** Create a fresh in-memory DB with the orders table for each test. */
function createTestDb() {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE orders (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no  TEXT NOT NULL UNIQUE
    );
  `);
  return db;
}

describe('generateOrderNo', () => {
  test('returns ORDER0001 when the table is empty', () => {
    const db = createTestDb();
    expect(generateOrderNo(db)).toBe('ORDER0001');
  });

  test('returns ORDER0002 when ORDER0001 already exists', () => {
    const db = createTestDb();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER0001')").run();
    expect(generateOrderNo(db)).toBe('ORDER0002');
  });

  test('increments from the highest existing order number', () => {
    const db = createTestDb();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER0005')").run();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER0003')").run();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER0001')").run();
    expect(generateOrderNo(db)).toBe('ORDER0006');
  });

  test('result always matches ORDER followed by exactly 4 digits', () => {
    const db = createTestDb();
    const orderNo = generateOrderNo(db);
    expect(orderNo).toMatch(/^ORDER\d{4}$/);
  });

  test('zero-pads numbers below 1000', () => {
    const db = createTestDb();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER0042')").run();
    const next = generateOrderNo(db);
    expect(next).toBe('ORDER0043');
    expect(next).toMatch(/^ORDER\d{4}$/);
  });

  test('handles large order numbers correctly', () => {
    const db = createTestDb();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER9998')").run();
    expect(generateOrderNo(db)).toBe('ORDER9999');
  });

  test('ignores rows that do not match the ORDER#### format', () => {
    const db = createTestDb();
    // These should not affect the counter
    db.prepare("INSERT INTO orders (order_no) VALUES ('INVALID01')").run();
    db.prepare("INSERT INTO orders (order_no) VALUES ('ORDER00')").run();
    expect(generateOrderNo(db)).toBe('ORDER0001');
  });

  test('sequential calls with DB inserts produce consecutive numbers', () => {
    const db = createTestDb();
    const first = generateOrderNo(db);
    db.prepare(`INSERT INTO orders (order_no) VALUES (?)`).run(first);
    const second = generateOrderNo(db);
    db.prepare(`INSERT INTO orders (order_no) VALUES (?)`).run(second);
    const third = generateOrderNo(db);

    expect(first).toBe('ORDER0001');
    expect(second).toBe('ORDER0002');
    expect(third).toBe('ORDER0003');
  });
});
