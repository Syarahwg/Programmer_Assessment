/**
 * Tests for GET /api/technician/jobs and GET /api/technician/jobs/:id
 * Covers: job list filtering, job detail shape, completion record inclusion, 404 handling.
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
  return db;
});

const testDb = require('../db/database');
const app = require('../app');

// ─── Helpers ──────────────────────────────────────────────────────────────────
beforeEach(() => {
  testDb.exec('DELETE FROM job_completions');
  testDb.exec('DELETE FROM orders');
});

function insertOrder(overrides = {}) {
  const defaults = {
    order_no: 'ORDER1001',
    customer_name: 'Ahmad',
    phone: '0123456789',
    address: 'No. 12, Jalan Sejuk, Shah Alam',
    problem_description: 'Unit not cooling',
    service_type: 'Repair',
    quoted_price: 150.0,
    assigned_technician: 'Ali',
    status: 'In Progress',
  };
  const row = { ...defaults, ...overrides };
  const stmt = testDb.prepare(`
    INSERT INTO orders
      (order_no, customer_name, phone, address, problem_description,
       service_type, quoted_price, assigned_technician, status)
    VALUES
      (@order_no, @customer_name, @phone, @address, @problem_description,
       @service_type, @quoted_price, @assigned_technician, @status)
  `);
  return stmt.run(row).lastInsertRowid;
}

function insertCompletion(orderId, overrides = {}) {
  const defaults = {
    order_id: orderId,
    work_done: 'Replaced capacitor and recharged gas',
    extra_charges: 30.0,
    final_amount: 180.0,
    remarks: 'Customer advised to service annually',
    technician_name: 'Ali',
  };
  const row = { ...defaults, ...overrides };
  const stmt = testDb.prepare(`
    INSERT INTO job_completions
      (order_id, work_done, extra_charges, final_amount, remarks, technician_name)
    VALUES
      (@order_id, @work_done, @extra_charges, @final_amount, @remarks, @technician_name)
  `);
  return stmt.run(row).lastInsertRowid;
}

// ─── GET /api/technician/jobs/:id ─────────────────────────────────────────────
describe('GET /api/technician/jobs/:id', () => {
  test('returns 404 when job does not exist', async () => {
    const res = await request(app).get('/api/technician/jobs/9999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Job not found' });
  });

  test('returns full job detail shape with completion: null when no completion record', async () => {
    const id = insertOrder({ status: 'Assigned' });

    const res = await request(app).get(`/api/technician/jobs/${id}`);
    expect(res.status).toBe(200);

    const job = res.body;
    // All required detail fields present
    expect(job.id).toBe(id);
    expect(job.orderNo).toBe('ORDER1001');
    expect(job.customerName).toBe('Ahmad');
    expect(job.phone).toBe('0123456789');
    expect(job.address).toBe('No. 12, Jalan Sejuk, Shah Alam');
    expect(job.problemDescription).toBe('Unit not cooling');
    expect(job.serviceType).toBe('Repair');
    expect(job.quotedPrice).toBe(150.0);
    expect(job.assignedTechnician).toBe('Ali');
    expect(job.status).toBe('Assigned');
    expect(job.createdAt).toBeDefined();
    expect(job.updatedAt).toBeDefined();
    // No completion record
    expect(job.completion).toBeNull();
  });

  test('returns completion object when a completion record exists', async () => {
    const orderId = insertOrder({ status: 'Job Done' });
    const completionId = insertCompletion(orderId);

    const res = await request(app).get(`/api/technician/jobs/${orderId}`);
    expect(res.status).toBe(200);

    const { completion } = res.body;
    expect(completion).not.toBeNull();
    expect(completion.id).toBe(completionId);
    expect(completion.workDone).toBe('Replaced capacitor and recharged gas');
    expect(completion.extraCharges).toBe(30.0);
    expect(completion.finalAmount).toBe(180.0);
    expect(completion.remarks).toBe('Customer advised to service annually');
    expect(completion.technicianName).toBe('Ali');
    expect(completion.completedAt).toBeDefined();
  });

  test('returns completion: null for a job with no completion even when other jobs have completions', async () => {
    const id1 = insertOrder({ order_no: 'ORDER1001', status: 'Assigned' });
    const id2 = insertOrder({ order_no: 'ORDER1002', status: 'Job Done' });
    insertCompletion(id2);

    const res = await request(app).get(`/api/technician/jobs/${id1}`);
    expect(res.status).toBe(200);
    expect(res.body.completion).toBeNull();
  });

  test('returns all required fields per Requirements 3.1 and 3.2', async () => {
    const orderId = insertOrder({ status: 'In Progress' });
    insertCompletion(orderId, { extra_charges: 0, final_amount: 150.0, remarks: null });

    const res = await request(app).get(`/api/technician/jobs/${orderId}`);
    expect(res.status).toBe(200);

    const job = res.body;
    // Req 3.1 fields
    expect(job).toHaveProperty('orderNo');
    expect(job).toHaveProperty('customerName');
    expect(job).toHaveProperty('address');
    expect(job).toHaveProperty('serviceType');
    expect(job).toHaveProperty('quotedPrice');
    expect(job).toHaveProperty('problemDescription');
    expect(job).toHaveProperty('status');
    // Req 3.2 fields (completion record)
    expect(job.completion).toHaveProperty('workDone');
    expect(job.completion).toHaveProperty('extraCharges');
    expect(job.completion).toHaveProperty('finalAmount');
    expect(job.completion).toHaveProperty('remarks');
  });
});

// ─── PUT /api/technician/jobs/:id/start ───────────────────────────────────────
describe('PUT /api/technician/jobs/:id/start', () => {
  test('returns 404 when job does not exist', async () => {
    const res = await request(app)
      .put('/api/technician/jobs/9999/start')
      .send({ technicianName: 'Ali' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Job not found' });
  });

  test('returns 403 when technicianName does not match assigned_technician', async () => {
    const id = insertOrder({ status: 'Assigned', assigned_technician: 'Ali' });

    const res = await request(app)
      .put(`/api/technician/jobs/${id}/start`)
      .send({ technicianName: 'Bob' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden: job is not assigned to you' });
  });

  test('returns 400 when job is not in Assigned status', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    const res = await request(app)
      .put(`/api/technician/jobs/${id}/start`)
      .send({ technicianName: 'Ali' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Job must be in Assigned status to start' });
  });

  test('returns 400 when job is in New status', async () => {
    const id = insertOrder({ status: 'New', assigned_technician: 'Ali' });

    const res = await request(app)
      .put(`/api/technician/jobs/${id}/start`)
      .send({ technicianName: 'Ali' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Job must be in Assigned status to start' });
  });

  test('transitions Assigned → In Progress and returns updated job detail', async () => {
    const id = insertOrder({ status: 'Assigned', assigned_technician: 'Ali' });

    const res = await request(app)
      .put(`/api/technician/jobs/${id}/start`)
      .send({ technicianName: 'Ali' });
    expect(res.status).toBe(200);

    const job = res.body;
    expect(job.id).toBe(id);
    expect(job.status).toBe('In Progress');
    expect(job.assignedTechnician).toBe('Ali');
    // Full detail shape is returned
    expect(job).toHaveProperty('orderNo');
    expect(job).toHaveProperty('customerName');
    expect(job).toHaveProperty('completion');
  });

  test('does not change status when ownership check fails', async () => {
    const id = insertOrder({ status: 'Assigned', assigned_technician: 'Ali' });

    await request(app)
      .put(`/api/technician/jobs/${id}/start`)
      .send({ technicianName: 'Bob' });

    // Verify status is still Assigned in the DB
    const row = testDb.prepare('SELECT status FROM orders WHERE id = ?').get(id);
    expect(row.status).toBe('Assigned');
  });
});

// ─── POST /api/technician/jobs/:id/complete ───────────────────────────────────
describe('POST /api/technician/jobs/:id/complete', () => {
  test('returns 404 when job does not exist', async () => {
    const res = await request(app)
      .post('/api/technician/jobs/9999/complete')
      .send({ technicianName: 'Ali', workDone: 'Fixed it', extraCharges: 0 });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Job not found' });
  });

  test('returns 403 when technicianName does not match assigned_technician', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Bob', workDone: 'Fixed it', extraCharges: 0 });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden: job is not assigned to you' });
  });

  test('returns 400 when workDone is an empty string', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: '', extraCharges: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Work Done is required' });
  });

  test('returns 400 when workDone is whitespace-only', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: '   ', extraCharges: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Work Done is required' });
  });

  test('returns 400 when workDone is missing (undefined)', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', extraCharges: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Work Done is required' });
  });

  test('returns 400 when job is not In Progress', async () => {
    const id = insertOrder({ status: 'Assigned', assigned_technician: 'Ali' });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: 'Fixed it', extraCharges: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Job must be in In Progress status to complete' });
  });

  test('returns 400 when job is in Job Done status', async () => {
    const id = insertOrder({ status: 'Job Done', assigned_technician: 'Ali' });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: 'Fixed it', extraCharges: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Job must be in In Progress status to complete' });
  });

  test('inserts completion record and sets status to Job Done on valid submission', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali', quoted_price: 150 });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({
        technicianName: 'Ali',
        workDone: 'Replaced capacitor and recharged gas',
        extraCharges: 30,
        remarks: 'Customer advised to service annually',
      });
    expect(res.status).toBe(201);

    const job = res.body;
    expect(job.status).toBe('Job Done');
    expect(job.completion).not.toBeNull();
    expect(job.completion.workDone).toBe('Replaced capacitor and recharged gas');
    expect(job.completion.extraCharges).toBe(30);
    expect(job.completion.finalAmount).toBe(180);
    expect(job.completion.remarks).toBe('Customer advised to service annually');
    expect(job.completion.technicianName).toBe('Ali');
  });

  test('computes finalAmount as quotedPrice + extraCharges', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali', quoted_price: 200 });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: 'Serviced unit', extraCharges: 50 });
    expect(res.status).toBe(201);
    expect(res.body.completion.finalAmount).toBe(250);
  });

  test('defaults extraCharges to 0 when not provided', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali', quoted_price: 100 });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: 'Cleaned filters' });
    expect(res.status).toBe(201);
    expect(res.body.completion.extraCharges).toBe(0);
    expect(res.body.completion.finalAmount).toBe(100);
  });

  test('stores null remarks when remarks is not provided', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali', quoted_price: 100 });

    const res = await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: 'Cleaned filters', extraCharges: 0 });
    expect(res.status).toBe(201);
    expect(res.body.completion.remarks).toBeNull();
  });

  test('does not insert completion record or change status when ownership check fails', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Bob', workDone: 'Fixed it', extraCharges: 0 });

    const row = testDb.prepare('SELECT status FROM orders WHERE id = ?').get(id);
    expect(row.status).toBe('In Progress');

    const completions = testDb.prepare('SELECT * FROM job_completions WHERE order_id = ?').all(id);
    expect(completions).toHaveLength(0);
  });

  test('does not insert completion record or change status when workDone is empty', async () => {
    const id = insertOrder({ status: 'In Progress', assigned_technician: 'Ali' });

    await request(app)
      .post(`/api/technician/jobs/${id}/complete`)
      .send({ technicianName: 'Ali', workDone: '   ', extraCharges: 0 });

    const row = testDb.prepare('SELECT status FROM orders WHERE id = ?').get(id);
    expect(row.status).toBe('In Progress');

    const completions = testDb.prepare('SELECT * FROM job_completions WHERE order_id = ?').all(id);
    expect(completions).toHaveLength(0);
  });
});
