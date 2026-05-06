/**
 * Tests for GET /api/dashboard
 * Covers: correct counts, recentOrders ordering, field shape, and edge cases.
 */

const request = require('supertest');

// ─── In-memory DB setup ───────────────────────────────────────────────────────
jest.mock('../db/database', () => {
  const Database = require('better-sqlite3');
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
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
  `);
  return db;
});

const testDb = require('../db/database');
const app = require('../app');

// ─── Helpers ──────────────────────────────────────────────────────────────────
let orderCounter = 1;

beforeEach(() => {
  testDb.exec('DELETE FROM orders');
  orderCounter = 1;
});

/**
 * Insert an order directly into the test DB.
 * @param {object} overrides - Fields to override from defaults
 * @param {string} [updatedAt] - Optional explicit updated_at value (ISO string)
 */
function insertOrder(overrides = {}, updatedAt = null) {
  const orderNo = `ORDER${String(orderCounter++).padStart(4, '0')}`;
  const defaults = {
    order_no: orderNo,
    customer_name: 'Test Customer',
    phone: '0123456789',
    address: '1 Test St',
    problem_description: 'AC not working',
    service_type: 'Repair',
    quoted_price: 100,
    assigned_technician: null,
    admin_notes: null,
    status: 'New',
  };
  const row = { ...defaults, ...overrides };

  if (updatedAt) {
    testDb.prepare(`
      INSERT INTO orders
        (order_no, customer_name, phone, address, problem_description,
         service_type, quoted_price, assigned_technician, admin_notes, status,
         updated_at)
      VALUES
        (@order_no, @customer_name, @phone, @address, @problem_description,
         @service_type, @quoted_price, @assigned_technician, @admin_notes, @status,
         @updated_at)
    `).run({ ...row, updated_at: updatedAt });
  } else {
    testDb.prepare(`
      INSERT INTO orders
        (order_no, customer_name, phone, address, problem_description,
         service_type, quoted_price, assigned_technician, admin_notes, status)
      VALUES
        (@order_no, @customer_name, @phone, @address, @problem_description,
         @service_type, @quoted_price, @assigned_technician, @admin_notes, @status)
    `).run(row);
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('GET /api/dashboard', () => {
  // ── Empty state ───────────────────────────────────────────────────────────
  test('returns zero counts and empty recentOrders when no orders exist', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalOrders: 0,
      pendingOrders: 0,
      inProgressOrders: 0,
      completedOrders: 0,
      recentOrders: [],
    });
  });

  // ── Count correctness ─────────────────────────────────────────────────────
  test('pendingOrders counts New and Assigned orders', async () => {
    insertOrder({ status: 'New' });
    insertOrder({ status: 'New' });
    insertOrder({ status: 'Assigned' });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.pendingOrders).toBe(3);
  });

  test('inProgressOrders counts only In Progress orders', async () => {
    insertOrder({ status: 'In Progress' });
    insertOrder({ status: 'In Progress' });
    insertOrder({ status: 'New' });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.inProgressOrders).toBe(2);
  });

  test('completedOrders counts Job Done, Reviewed, and Closed orders', async () => {
    insertOrder({ status: 'Job Done' });
    insertOrder({ status: 'Reviewed' });
    insertOrder({ status: 'Closed' });
    insertOrder({ status: 'New' });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.completedOrders).toBe(3);
  });

  test('totalOrders equals the sum of pending + inProgress + completed', async () => {
    // 2 pending, 1 in-progress, 3 completed = 6 total
    insertOrder({ status: 'New' });
    insertOrder({ status: 'Assigned' });
    insertOrder({ status: 'In Progress' });
    insertOrder({ status: 'Job Done' });
    insertOrder({ status: 'Reviewed' });
    insertOrder({ status: 'Closed' });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    const { totalOrders, pendingOrders, inProgressOrders, completedOrders } = res.body;
    expect(totalOrders).toBe(6);
    expect(pendingOrders + inProgressOrders + completedOrders).toBe(totalOrders);
  });

  test('returns correct counts for a known mixed set of orders', async () => {
    // 3 pending (2 New + 1 Assigned), 2 in-progress, 4 completed
    insertOrder({ status: 'New' });
    insertOrder({ status: 'New' });
    insertOrder({ status: 'Assigned' });
    insertOrder({ status: 'In Progress' });
    insertOrder({ status: 'In Progress' });
    insertOrder({ status: 'Job Done' });
    insertOrder({ status: 'Reviewed' });
    insertOrder({ status: 'Closed' });
    insertOrder({ status: 'Closed' });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.totalOrders).toBe(9);
    expect(res.body.pendingOrders).toBe(3);
    expect(res.body.inProgressOrders).toBe(2);
    expect(res.body.completedOrders).toBe(4);
  });

  // ── recentOrders — count cap ──────────────────────────────────────────────
  test('recentOrders contains at most 10 items even when more orders exist', async () => {
    for (let i = 0; i < 15; i++) {
      insertOrder({ status: 'New' });
    }

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.recentOrders.length).toBeLessThanOrEqual(10);
  });

  test('recentOrders contains exactly 10 items when 10 or more orders exist', async () => {
    for (let i = 0; i < 12; i++) {
      insertOrder({ status: 'New' });
    }

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.recentOrders).toHaveLength(10);
  });

  // ── recentOrders — ordering ───────────────────────────────────────────────
  test('recentOrders is ordered by updated_at DESC (most recent first)', async () => {
    // Insert orders with explicit, distinct updated_at timestamps
    insertOrder({ order_no: 'ORDER0001', status: 'New' }, '2025-01-01 08:00:00');
    insertOrder({ order_no: 'ORDER0002', status: 'New' }, '2025-01-03 08:00:00');
    insertOrder({ order_no: 'ORDER0003', status: 'New' }, '2025-01-02 08:00:00');

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);

    const orderNos = res.body.recentOrders.map(o => o.orderNo);
    expect(orderNos).toEqual(['ORDER0002', 'ORDER0003', 'ORDER0001']);
  });

  // ── recentOrders — field shape ────────────────────────────────────────────
  test('each recentOrders item has the required fields', async () => {
    insertOrder({
      status: 'Assigned',
      customer_name: 'Ahmad',
      service_type: 'Repair',
      assigned_technician: 'Ali',
    });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.recentOrders).toHaveLength(1);

    const item = res.body.recentOrders[0];
    expect(item).toHaveProperty('orderNo');
    expect(item).toHaveProperty('customerName');
    expect(item).toHaveProperty('serviceType');
    expect(item).toHaveProperty('assignedTechnician');
    expect(item).toHaveProperty('status');
  });

  test('recentOrders item values match the inserted order', async () => {
    insertOrder({
      order_no: 'ORDER0001',
      status: 'Assigned',
      customer_name: 'Ahmad',
      service_type: 'Repair',
      assigned_technician: 'Ali',
    });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);

    expect(res.body.recentOrders[0]).toMatchObject({
      orderNo: 'ORDER0001',
      customerName: 'Ahmad',
      serviceType: 'Repair',
      assignedTechnician: 'Ali',
      status: 'Assigned',
    });
  });

  test('assignedTechnician is null when no technician is assigned', async () => {
    insertOrder({ status: 'New', assigned_technician: null });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.recentOrders[0].assignedTechnician).toBeNull();
  });

  test('recentOrders items do not expose internal DB fields', async () => {
    insertOrder({ status: 'New' });

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);

    const item = res.body.recentOrders[0];
    // These snake_case / internal fields must not be present
    expect(item.order_no).toBeUndefined();
    expect(item.customer_name).toBeUndefined();
    expect(item.service_type).toBeUndefined();
    expect(item.assigned_technician).toBeUndefined();
    expect(item.id).toBeUndefined();
    expect(item.phone).toBeUndefined();
    expect(item.address).toBeUndefined();
    expect(item.quotedPrice).toBeUndefined();
    expect(item.adminNotes).toBeUndefined();
    expect(item.createdAt).toBeUndefined();
    expect(item.updatedAt).toBeUndefined();
  });
});
