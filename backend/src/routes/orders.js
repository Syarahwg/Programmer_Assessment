const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { generateOrderNo } = require('../utils/orderNo');
const { isValidTransition } = require('../utils/statusTransition');

// Allowed enum values
const VALID_SERVICE_TYPES = ['Installation', 'Servicing', 'Repair', 'Gas Refill', 'Cleaning'];
const VALID_TECHNICIANS = ['Ali', 'John', 'Bala', 'Yusoff'];

/**
 * Map a snake_case DB row to the camelCase API response shape.
 * @param {object} row - A row from the orders table
 * @returns {object} camelCase order object
 */
function rowToOrder(row) {
  return {
    id: row.id,
    orderNo: row.order_no,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    problemDescription: row.problem_description,
    serviceType: row.service_type,
    quotedPrice: row.quoted_price,
    assignedTechnician: row.assigned_technician ?? null,
    adminNotes: row.admin_notes ?? null,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ─── POST /api/orders ────────────────────────────────────────────────────────
// Create a new order.
router.post('/', (req, res) => {
  const {
    customerName,
    phone,
    address,
    problemDescription,
    serviceType,
    quotedPrice,
    assignedTechnician,
    adminNotes,
  } = req.body;

  // 1. Required field validation
  const REQUIRED = [
    ['customerName', customerName],
    ['phone', phone],
    ['address', address],
    ['problemDescription', problemDescription],
    ['serviceType', serviceType],
    ['quotedPrice', quotedPrice],
  ];

  const missing = REQUIRED
    .filter(([, value]) => value === undefined || value === null || value === '')
    .map(([field]) => field);

  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  // 2. Service type validation
  if (!VALID_SERVICE_TYPES.includes(serviceType)) {
    return res.status(400).json({ error: 'Invalid service type' });
  }

  // 3. Technician validation (optional field — empty/null is allowed)
  const technicianValue = assignedTechnician && assignedTechnician.trim() !== ''
    ? assignedTechnician.trim()
    : null;

  if (technicianValue !== null && !VALID_TECHNICIANS.includes(technicianValue)) {
    return res.status(400).json({ error: 'Invalid technician name' });
  }

  // 4. Determine initial status
  const status = technicianValue ? 'Assigned' : 'New';

  // 5. Generate order number and insert
  try {
    const orderNo = generateOrderNo(db);

    const stmt = db.prepare(`
      INSERT INTO orders
        (order_no, customer_name, phone, address, problem_description,
         service_type, quoted_price, assigned_technician, admin_notes, status)
      VALUES
        (@orderNo, @customerName, @phone, @address, @problemDescription,
         @serviceType, @quotedPrice, @assignedTechnician, @adminNotes, @status)
    `);

    const result = stmt.run({
      orderNo,
      customerName,
      phone,
      address,
      problemDescription,
      serviceType,
      quotedPrice: Number(quotedPrice),
      assignedTechnician: technicianValue,
      adminNotes: adminNotes ?? null,
      status,
    });

    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json(rowToOrder(created));
  } catch (err) {
    console.error('POST /api/orders error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/orders ─────────────────────────────────────────────────────────
// List all orders, with optional ?status= filter. (Stub — full impl in task 3)
router.get('/', (req, res) => {
  try {
    const { status } = req.query;
    let rows;
    if (status) {
      rows = db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC').all(status);
    } else {
      rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
    }
    return res.json(rows.map(rowToOrder));
  } catch (err) {
    console.error('GET /api/orders error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/orders/:id ─────────────────────────────────────────────────────
// Get a single order by ID. (Stub — full impl in task 3)
router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!row) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json(rowToOrder(row));
  } catch (err) {
    console.error('GET /api/orders/:id error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── PUT /api/orders/:id ──────────────────────────────────────────────────────
// Update an order's assignedTechnician, status, and/or adminNotes.
router.put('/:id', (req, res) => {
  try {
    // 1. Fetch existing order
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const { assignedTechnician, status, adminNotes } = req.body;

    // 2. Validate status transition (only when status is being changed)
    if (status !== undefined && status !== existing.status) {
      if (!isValidTransition(existing.status, status)) {
        return res.status(400).json({
          error: `Invalid status transition from ${existing.status} to ${status}`,
        });
      }
    }

    // 3. Validate technician (only when provided and non-empty)
    let technicianValue;
    if (assignedTechnician !== undefined) {
      technicianValue = assignedTechnician && assignedTechnician.trim() !== ''
        ? assignedTechnician.trim()
        : null;

      if (technicianValue !== null && !VALID_TECHNICIANS.includes(technicianValue)) {
        return res.status(400).json({ error: 'Invalid technician name' });
      }
    } else {
      // Not provided — keep existing value
      technicianValue = existing.assigned_technician;
    }

    // 4. Resolve final values (fall back to existing when field not provided)
    const newStatus = status !== undefined ? status : existing.status;
    const newAdminNotes = adminNotes !== undefined ? adminNotes : existing.admin_notes;

    // 5. Update the row, always refreshing updated_at
    db.prepare(`
      UPDATE orders
      SET assigned_technician = ?,
          status              = ?,
          admin_notes         = ?,
          updated_at          = datetime('now')
      WHERE id = ?
    `).run(technicianValue, newStatus, newAdminNotes, req.params.id);

    // 6. Return the updated order
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    return res.json(rowToOrder(updated));
  } catch (err) {
    console.error('PUT /api/orders/:id error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
