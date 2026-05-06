/**
 * Generates the next Order No by querying the DB for the highest existing
 * numeric suffix in the order_no column, incrementing by 1, and formatting
 * as ORDER + zero-padded 4-digit number (e.g. ORDER0001, ORDER1234).
 *
 * @param {import('better-sqlite3').Database} db - A better-sqlite3 DB instance
 * @returns {string} The next order number, e.g. "ORDER0042"
 */
function generateOrderNo(db) {
  const row = db
    .prepare(
      `SELECT MAX(CAST(SUBSTR(order_no, 6) AS INTEGER)) AS max_num
       FROM orders
       WHERE order_no LIKE 'ORDER%' AND LENGTH(order_no) = 9`
    )
    .get();

  const next = (row && row.max_num != null ? row.max_num : 0) + 1;
  return 'ORDER' + String(next).padStart(4, '0');
}

module.exports = { generateOrderNo };
