const express = require('express');
const router = express.Router();
const db = require('../db/database');

/**
 * Map a DB row to the reduced shape used in recentOrders.
 * Only the fields required by the dashboard spec are included.
 * @param {object} row - A row from the orders table
 * @returns {object} dashboard order summary object
 */
function rowToRecentOrder(row) {
  return {
    orderNo: row.order_no,
    customerName: row.customer_name,
    serviceType: row.service_type,
    assignedTechnician: row.assigned_technician ?? null,
    status: row.status,
  };
}

// ─── GET /api/dashboard ───────────────────────────────────────────────────────
// Returns summary counts and the 10 most recently updated orders.
//
// Response shape:
//   {
//     totalOrders:      number,   // all orders
//     pendingOrders:    number,   // New + Assigned
//     inProgressOrders: number,   // In Progress
//     completedOrders:  number,   // Job Done + Reviewed + Closed
//     recentOrders:     Order[]   // last 10 by updated_at DESC
//   }
router.get('/', (req, res) => {
  try {
    // Count orders grouped by status in a single query for efficiency
    const countRows = db
      .prepare(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('New', 'Assigned'))                    AS pending,
          COUNT(*) FILTER (WHERE status = 'In Progress')                           AS in_progress,
          COUNT(*) FILTER (WHERE status IN ('Job Done', 'Reviewed', 'Closed'))     AS completed,
          COUNT(*)                                                                  AS total
        FROM orders
      `)
      .get();

    const pendingOrders    = countRows.pending;
    const inProgressOrders = countRows.in_progress;
    const completedOrders  = countRows.completed;
    const totalOrders      = countRows.total;

    // Fetch the 10 most recently updated orders
    const recentRows = db
      .prepare(`
        SELECT order_no, customer_name, service_type, assigned_technician, status
        FROM orders
        ORDER BY updated_at DESC
        LIMIT 10
      `)
      .all();

    return res.json({
      totalOrders,
      pendingOrders,
      inProgressOrders,
      completedOrders,
      recentOrders: recentRows.map(rowToRecentOrder),
    });
  } catch (err) {
    console.error('GET /api/dashboard error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
