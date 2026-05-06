/**
 * Tests for GET /api/orders and POST /api/orders
 * Covers: list all orders, status filter, empty results, and POST creation.
 */

const request = require('supertest');
const Database = require('better-sqlite3');

// ─── In-memory DB setup ───────────────────────────────────────────────────────
// jest.mock is hoisted, so we can't reference a variable declared above it.
// Instead we use jest.mock with a factory that creates the DB inline, then
// retrieve the same instance via require() after the mock is registered.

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

// Retrieve the mocked DB instance so tests can inspect it directly
const testDb = require('../db/database');
const app = require('../app');

// ─── Helpers ──────────────────────────────────────────────────────────────────
beforeEach(() => {
  testDb.exec('DELETE FROM orders');
});

const validPayload = {
  customerName: 'Ahmad',
  phone: '0123456789',
  address: 'No. 12, Jalan Sejuk, Shah Alam',
  problemDescription: 'Unit not cooling',
  serviceType: 'Repair',
  quotedPrice: 150,
};

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('POST /api/orders', () => {
  // ── Successful creation ────────────────────────────────────────────────────
  test('creates an order and returns 201 with camelCase JSON', async () => {
    const res = await request(app).post('/api/orders').send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      orderNo: expect.stringMatching(/^ORDER\d{4}$/),
      customerName: 'Ahmad',
      phone: '0123456789',
      address: 'No. 12, Jalan Sejuk, Shah Alam',
      problemDescription: 'Unit not cooling',
      serviceType: 'Repair',
      quotedPrice: 150,
      status: 'New',
      assignedTechnician: null,
    });
    expect(res.body.id).toBeDefined();
    expect(res.body.createdAt).toBeDefined();
    expect(res.body.updatedAt).toBeDefined();
  });

  test('sets status to "New" when no technician is provided', async () => {
    const res = await request(app).post('/api/orders').send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('New');
    expect(res.body.assignedTechnician).toBeNull();
  });

  test('sets status to "Assigned" when a valid technician is provided', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ ...validPayload, assignedTechnician: 'Ali' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('Assigned');
    expect(res.body.assignedTechnician).toBe('Ali');
  });

  test('accepts all valid technician names', async () => {
    for (const tech of ['Ali', 'John', 'Bala', 'Yusoff']) {
      testDb.exec('DELETE FROM orders');
      const res = await request(app)
        .post('/api/orders')
        .send({ ...validPayload, assignedTechnician: tech });
      expect(res.status).toBe(201);
      expect(res.body.assignedTechnician).toBe(tech);
    }
  });

  test('accepts all valid service types', async () => {
    for (const serviceType of ['Installation', 'Servicing', 'Repair', 'Gas Refill', 'Cleaning']) {
      testDb.exec('DELETE FROM orders');
      const res = await request(app)
        .post('/api/orders')
        .send({ ...validPayload, serviceType });
      expect(res.status).toBe(201);
      expect(res.body.serviceType).toBe(serviceType);
    }
  });

  test('treats empty string assignedTechnician as no technician (status New)', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ ...validPayload, assignedTechnician: '' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('New');
    expect(res.body.assignedTechnician).toBeNull();
  });

  test('stores optional adminNotes when provided', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ ...validPayload, adminNotes: 'Call before visit' });
    expect(res.status).toBe(201);
    expect(res.body.adminNotes).toBe('Call before visit');
  });

  // ── Required field validation ──────────────────────────────────────────────
  const requiredFields = [
    'customerName',
    'phone',
    'address',
    'problemDescription',
    'serviceType',
    'quotedPrice',
  ];

  test.each(requiredFields)(
    'returns 400 when required field "%s" is missing',
    async (field) => {
      const payload = { ...validPayload };
      delete payload[field];
      const res = await request(app).post('/api/orders').send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Missing required fields/);
      expect(res.body.error).toContain(field);
    }
  );

  test('returns 400 listing all missing fields when multiple are absent', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ serviceType: 'Repair' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Missing required fields/);
    expect(res.body.error).toContain('customerName');
    expect(res.body.error).toContain('phone');
  });

  test('returns 400 when required field is an empty string', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ ...validPayload, customerName: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('customerName');
  });

  // ── Service type validation ────────────────────────────────────────────────
  test('returns 400 for an invalid service type', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ ...validPayload, serviceType: 'Plumbing' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid service type');
  });

  // ── Technician validation ──────────────────────────────────────────────────
  test('returns 400 for an invalid technician name', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ ...validPayload, assignedTechnician: 'Bob' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid technician name');
  });

  // ── No DB persistence on validation failure ────────────────────────────────
  test('does not persist an order when validation fails', async () => {
    await request(app)
      .post('/api/orders')
      .send({ ...validPayload, serviceType: 'Invalid' });

    const rows = testDb.prepare('SELECT * FROM orders').all();
    expect(rows).toHaveLength(0);
  });
});

// ─── GET /api/orders ──────────────────────────────────────────────────────────
describe('GET /api/orders', () => {
  // Helper: create an order directly in the DB
  function insertOrder(overrides = {}) {
    const defaults = {
      order_no: `ORDER${String(Math.floor(1000 + Math.random() * 9000))}`,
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
    testDb.prepare(`
      INSERT INTO orders
        (order_no, customer_name, phone, address, problem_description,
         service_type, quoted_price, assigned_technician, admin_notes, status)
      VALUES
        (@order_no, @customer_name, @phone, @address, @problem_description,
         @service_type, @quoted_price, @assigned_technician, @admin_notes, @status)
    `).run(row);
  }

  test('returns 200 with empty array when no orders exist', async () => {
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns all orders when no status filter is provided', async () => {
    insertOrder({ order_no: 'ORDER0001', status: 'New' });
    insertOrder({ order_no: 'ORDER0002', status: 'Assigned' });
    insertOrder({ order_no: 'ORDER0003', status: 'In Progress' });

    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
  });

  test('returns camelCase order objects', async () => {
    insertOrder({ order_no: 'ORDER0001', status: 'New', customer_name: 'Ahmad' });

    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({
      orderNo: 'ORDER0001',
      customerName: 'Ahmad',
      status: 'New',
    });
    // Ensure snake_case keys are not present
    expect(res.body[0].order_no).toBeUndefined();
    expect(res.body[0].customer_name).toBeUndefined();
  });

  test('returns only matching orders when ?status= is provided', async () => {
    insertOrder({ order_no: 'ORDER0001', status: 'New' });
    insertOrder({ order_no: 'ORDER0002', status: 'New' });
    insertOrder({ order_no: 'ORDER0003', status: 'Assigned' });

    const res = await request(app).get('/api/orders?status=New');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.every(o => o.status === 'New')).toBe(true);
  });

  test('returns empty array when no orders match the status filter', async () => {
    insertOrder({ order_no: 'ORDER0001', status: 'New' });
    insertOrder({ order_no: 'ORDER0002', status: 'New' });

    const res = await request(app).get('/api/orders?status=Closed');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('filters correctly for each valid status', async () => {
    const statuses = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed'];
    statuses.forEach((status, i) => {
      insertOrder({ order_no: `ORDER${String(i + 1).padStart(4, '0')}`, status });
    });

    for (const status of statuses) {
      const res = await request(app).get(`/api/orders?status=${encodeURIComponent(status)}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].status).toBe(status);
    }
  });
});

// ─── GET /api/orders/:id ──────────────────────────────────────────────────────
describe('GET /api/orders/:id', () => {
  // Helper: insert an order and return its generated row id
  function insertOrderAndGetId(overrides = {}) {
    const defaults = {
      order_no: 'ORDER0001',
      customer_name: 'Ahmad',
      phone: '0123456789',
      address: 'No. 12, Jalan Sejuk, Shah Alam',
      problem_description: 'Unit not cooling',
      service_type: 'Repair',
      quoted_price: 150,
      assigned_technician: 'Ali',
      admin_notes: 'Call before visit',
      status: 'Assigned',
    };
    const row = { ...defaults, ...overrides };
    const result = testDb.prepare(`
      INSERT INTO orders
        (order_no, customer_name, phone, address, problem_description,
         service_type, quoted_price, assigned_technician, admin_notes, status)
      VALUES
        (@order_no, @customer_name, @phone, @address, @problem_description,
         @service_type, @quoted_price, @assigned_technician, @admin_notes, @status)
    `).run(row);
    return result.lastInsertRowid;
  }

  test('returns 200 with full order detail for a valid ID', async () => {
    const id = insertOrderAndGetId();

    const res = await request(app).get(`/api/orders/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id,
      orderNo: 'ORDER0001',
      customerName: 'Ahmad',
      phone: '0123456789',
      address: 'No. 12, Jalan Sejuk, Shah Alam',
      problemDescription: 'Unit not cooling',
      serviceType: 'Repair',
      quotedPrice: 150,
      assignedTechnician: 'Ali',
      adminNotes: 'Call before visit',
      status: 'Assigned',
    });
  });

  test('returns all expected camelCase fields', async () => {
    const id = insertOrderAndGetId();

    const res = await request(app).get(`/api/orders/${id}`);
    expect(res.status).toBe(200);

    const order = res.body;
    // All camelCase fields must be present
    expect(order).toHaveProperty('id');
    expect(order).toHaveProperty('orderNo');
    expect(order).toHaveProperty('customerName');
    expect(order).toHaveProperty('phone');
    expect(order).toHaveProperty('address');
    expect(order).toHaveProperty('problemDescription');
    expect(order).toHaveProperty('serviceType');
    expect(order).toHaveProperty('quotedPrice');
    expect(order).toHaveProperty('assignedTechnician');
    expect(order).toHaveProperty('adminNotes');
    expect(order).toHaveProperty('status');
    expect(order).toHaveProperty('createdAt');
    expect(order).toHaveProperty('updatedAt');

    // No snake_case keys should leak through
    expect(order.order_no).toBeUndefined();
    expect(order.customer_name).toBeUndefined();
    expect(order.problem_description).toBeUndefined();
    expect(order.service_type).toBeUndefined();
    expect(order.quoted_price).toBeUndefined();
    expect(order.assigned_technician).toBeUndefined();
    expect(order.admin_notes).toBeUndefined();
    expect(order.created_at).toBeUndefined();
    expect(order.updated_at).toBeUndefined();
  });

  test('returns 404 with error message when order ID does not exist', async () => {
    const res = await request(app).get('/api/orders/99999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Order not found' });
  });
});

// ─── PUT /api/orders/:id ──────────────────────────────────────────────────────
describe('PUT /api/orders/:id', () => {
  // Helper: insert an order and return its row id
  function insertOrder(overrides = {}) {
    const defaults = {
      order_no: 'ORDER0001',
      customer_name: 'Ahmad',
      phone: '0123456789',
      address: 'No. 12, Jalan Sejuk, Shah Alam',
      problem_description: 'Unit not cooling',
      service_type: 'Repair',
      quoted_price: 150,
      assigned_technician: null,
      admin_notes: null,
      status: 'New',
    };
    const row = { ...defaults, ...overrides };
    const result = testDb.prepare(`
      INSERT INTO orders
        (order_no, customer_name, phone, address, problem_description,
         service_type, quoted_price, assigned_technician, admin_notes, status)
      VALUES
        (@order_no, @customer_name, @phone, @address, @problem_description,
         @service_type, @quoted_price, @assigned_technician, @admin_notes, @status)
    `).run(row);
    return result.lastInsertRowid;
  }

  test('successfully updates assignedTechnician', async () => {
    const id = insertOrder({ status: 'New' });

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ assignedTechnician: 'Ali' });

    expect(res.status).toBe(200);
    expect(res.body.assignedTechnician).toBe('Ali');
  });

  test('successfully updates status with a valid transition', async () => {
    const id = insertOrder({ status: 'New' });

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ status: 'Assigned' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Assigned');
  });

  test('successfully updates adminNotes', async () => {
    const id = insertOrder();

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ adminNotes: 'Customer prefers morning visits' });

    expect(res.status).toBe(200);
    expect(res.body.adminNotes).toBe('Customer prefers morning visits');
  });

  test('returns 400 on invalid status transition', async () => {
    const id = insertOrder({ status: 'New' });

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ status: 'Closed' }); // skips multiple steps

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid status transition from New to Closed');
  });

  test('returns 400 on invalid technician name', async () => {
    const id = insertOrder();

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ assignedTechnician: 'Bob' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid technician name');
  });

  test('returns 404 when order not found', async () => {
    const res = await request(app)
      .put('/api/orders/99999')
      .send({ adminNotes: 'test' });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Order not found');
  });

  test('updated_at is changed after update', async () => {
    const id = insertOrder();

    // Record the original updated_at
    const before = testDb.prepare('SELECT updated_at FROM orders WHERE id = ?').get(id);

    // Wait 1 second so datetime('now') produces a different value
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ adminNotes: 'Trigger timestamp update' });

    expect(res.status).toBe(200);
    expect(res.body.updatedAt).not.toBe(before.updated_at);
  });

  test('returns updated order as camelCase JSON', async () => {
    const id = insertOrder({ status: 'New' });

    const res = await request(app)
      .put(`/api/orders/${id}`)
      .send({ assignedTechnician: 'John', adminNotes: 'Note' });

    expect(res.status).toBe(200);
    const order = res.body;
    expect(order).toHaveProperty('id');
    expect(order).toHaveProperty('orderNo');
    expect(order).toHaveProperty('customerName');
    expect(order).toHaveProperty('assignedTechnician', 'John');
    expect(order).toHaveProperty('adminNotes', 'Note');
    expect(order.assigned_technician).toBeUndefined();
    expect(order.admin_notes).toBeUndefined();
  });
});
