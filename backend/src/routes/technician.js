const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { isValidTransition } = require('../utils/statusTransition');

/**
 * Map a snake_case DB row to the job summary shape for the job list.
 * @param {object} row - A row from the orders table
 * @returns {object} camelCase job summary object
 */
function rowToJobSummary(row) {
  return {
    id: row.id,
    orderNo: row.order_no,
    customerName: row.customer_name,
    address: row.address,
    serviceType: row.service_type,
    status: row.status,
    createdAt: row.created_at,
  };
}

/**
 * Map a snake_case DB row (orders + job_completions join) to the full job detail shape.
 * @param {object} row - A row from the orders table (with optional jc_* completion columns)
 * @returns {object} camelCase job detail object
 */
function rowToJobDetail(row) {
  const completion = row.jc_id
    ? {
        id: row.jc_id,
        workDone: row.jc_work_done,
        extraCharges: row.jc_extra_charges,
        finalAmount: row.jc_final_amount,
        remarks: row.jc_remarks,
        technicianName: row.jc_technician_name,
        completedAt: row.jc_completed_at,
      }
    : null;

  return {
    id: row.id,
    orderNo: row.order_no,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    problemDescription: row.problem_description,
    serviceType: row.service_type,
    quotedPrice: row.quoted_price,
    assignedTechnician: row.assigned_technician,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completion,
  };
}

// ─── GET /api/technician/jobs ─────────────────────────────────────────────────
// Return all orders assigned to the technician specified by ?technician= query param,
// ordered by created_at DESC.
router.get('/jobs', (req, res) => {
  const { technician } = req.query;

  if (!technician || technician.trim() === '') {
    return res.status(400).json({ error: 'Missing required query parameter: technician' });
  }

  try {
    const rows = db
      .prepare(
        'SELECT * FROM orders WHERE assigned_technician = ? ORDER BY created_at DESC'
      )
      .all(technician.trim());

    return res.json(rows.map(rowToJobSummary));
  } catch (err) {
    console.error('GET /api/technician/jobs error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/technician/jobs/:id ────────────────────────────────────────────
// Return full job detail for a single order, including its completion record (or null).
router.get('/jobs/:id', (req, res) => {
  const { id } = req.params;

  try {
    const row = db
      .prepare(
        `SELECT
           o.*,
           jc.id              AS jc_id,
           jc.work_done       AS jc_work_done,
           jc.extra_charges   AS jc_extra_charges,
           jc.final_amount    AS jc_final_amount,
           jc.remarks         AS jc_remarks,
           jc.technician_name AS jc_technician_name,
           jc.completed_at    AS jc_completed_at
         FROM orders o
         LEFT JOIN job_completions jc ON jc.order_id = o.id
         WHERE o.id = ?`
      )
      .get(id);

    if (!row) {
      return res.status(404).json({ error: 'Job not found' });
    }

    return res.json(rowToJobDetail(row));
  } catch (err) {
    console.error('GET /api/technician/jobs/:id error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── PUT /api/technician/jobs/:id/start ──────────────────────────────────────
// Transition a job from Assigned → In Progress.
// Body: { technicianName: string }
router.put('/jobs/:id/start', (req, res) => {
  const { id } = req.params;
  const { technicianName } = req.body;

  try {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);

    if (!row) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (row.assigned_technician !== technicianName) {
      return res.status(403).json({ error: 'Forbidden: job is not assigned to you' });
    }

    if (row.status !== 'Assigned') {
      return res.status(400).json({ error: 'Job must be in Assigned status to start' });
    }

    // isValidTransition('Assigned', 'In Progress') is always true here, but we
    // call it to stay consistent with the status-transition utility contract.
    if (!isValidTransition(row.status, 'In Progress')) {
      return res.status(400).json({ error: 'Job must be in Assigned status to start' });
    }

    db.prepare(
      "UPDATE orders SET status = 'In Progress', updated_at = datetime('now') WHERE id = ?"
    ).run(id);

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    return res.json(rowToJobDetail(updated));
  } catch (err) {
    console.error('PUT /api/technician/jobs/:id/start error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── POST /api/technician/jobs/:id/complete ──────────────────────────────────
// Save a completion record and transition the job from In Progress → Job Done.
// Body: { technicianName, workDone, extraCharges, remarks }
router.post('/jobs/:id/complete', (req, res) => {
  const { id } = req.params;
  const { technicianName, workDone, extraCharges = 0, remarks } = req.body;

  try {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);

    if (!row) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (row.assigned_technician !== technicianName) {
      return res.status(403).json({ error: 'Forbidden: job is not assigned to you' });
    }

    if (!workDone || workDone.trim() === '') {
      return res.status(400).json({ error: 'Work Done is required' });
    }

    if (row.status !== 'In Progress') {
      return res.status(400).json({ error: 'Job must be in In Progress status to complete' });
    }

    const finalAmount = row.quoted_price + (Number(extraCharges) || 0);

    // Atomic transaction: insert completion record + update order status
    const complete = db.transaction(() => {
      db.prepare(`
        INSERT INTO job_completions
          (order_id, work_done, extra_charges, final_amount, remarks, technician_name)
        VALUES
          (?, ?, ?, ?, ?, ?)
      `).run(id, workDone.trim(), Number(extraCharges) || 0, finalAmount, remarks || null, technicianName);

      db.prepare(
        "UPDATE orders SET status = 'Job Done', updated_at = datetime('now') WHERE id = ?"
      ).run(id);
    });

    complete();

    // Return the updated job detail (with completion record)
    const updated = db
      .prepare(
        `SELECT
           o.*,
           jc.id              AS jc_id,
           jc.work_done       AS jc_work_done,
           jc.extra_charges   AS jc_extra_charges,
           jc.final_amount    AS jc_final_amount,
           jc.remarks         AS jc_remarks,
           jc.technician_name AS jc_technician_name,
           jc.completed_at    AS jc_completed_at
         FROM orders o
         LEFT JOIN job_completions jc ON jc.order_id = o.id
         WHERE o.id = ?`
      )
      .get(id);

    return res.status(201).json(rowToJobDetail(updated));
  } catch (err) {
    console.error('POST /api/technician/jobs/:id/complete error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
