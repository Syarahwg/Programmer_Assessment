/**
 * queryBuilder.js
 *
 * Classifies natural language questions about operations data and executes
 * the appropriate parameterised SQL queries against the SQLite database.
 * Returns a structured context string for use in Gemini prompts.
 */

const TECHNICIAN_NAMES = ['ali', 'john', 'bala', 'yusoff'];

/**
 * Returns the start (Monday) and end (Sunday) of the current ISO week
 * as YYYY-MM-DD strings.
 *
 * @returns {{ weekStart: string, weekEnd: string }}
 */
function getCurrentWeekRange() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday, 1 = Monday, …
  const diffToMonday = (day === 0 ? -6 : 1 - day);
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const fmt = (d) => d.toISOString().slice(0, 10);
  return { weekStart: fmt(monday), weekEnd: fmt(sunday) };
}

/**
 * Returns today's date as a YYYY-MM-DD string.
 *
 * @returns {string}
 */
function getToday() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Classifies a natural language question into one of the supported query
 * categories using keyword matching.
 *
 * @param {string} question
 * @returns {'technician_jobs'|'technician_ranking'|'job_count'|'revenue'|'order_status'|'customer_lookup'|'price_filter'|'unknown'}
 */
function classifyQuestion(question) {
  if (!question || typeof question !== 'string') return 'unknown';

  const q = question.toLowerCase();

  // price_filter: "above", "over", "more than" combined with "RM" + a number
  // Check before revenue to avoid "RM" alone triggering revenue
  if (/(above|over|more than)/.test(q) && /rm\s*\d+|\d+\s*rm/.test(q)) {
    return 'price_filter';
  }

  // technician_ranking: "most jobs", "top technician", "ranking"
  if (/most jobs|top technician|ranking/.test(q)) {
    return 'technician_ranking';
  }

  // technician_jobs: a known technician name + job-related verb
  const hasTechnicianName = TECHNICIAN_NAMES.some((name) => q.includes(name));
  if (hasTechnicianName && /complet|did|jobs/.test(q)) {
    return 'technician_jobs';
  }

  // order_status: "status", "in progress", "assigned", "new" — check before job_count
  // so "how many orders are In Progress?" routes here, not to job_count
  if (/status|in progress|assigned|\bnew\b/.test(q)) {
    return 'order_status';
  }

  // job_count: "how many", "count", "completed today/this week"
  if (/how many|count|completed today|completed this week/.test(q)) {
    return 'job_count';
  }

  // revenue: "revenue", "total", "amount", "RM"
  if (/revenue|total|amount|rm/.test(q)) {
    return 'revenue';
  }

  // customer_lookup: "customer", "find orders for"
  if (/customer|find orders for/.test(q)) {
    return 'customer_lookup';
  }

  return 'unknown';
}

// ---------------------------------------------------------------------------
// SQL helpers
// ---------------------------------------------------------------------------

/**
 * Extracts the first known technician name from the question (case-insensitive).
 *
 * @param {string} question
 * @returns {string|null}
 */
function extractTechnicianName(question) {
  const q = question.toLowerCase();
  for (const name of TECHNICIAN_NAMES) {
    if (q.includes(name)) {
      // Return the properly-cased version (capitalise first letter)
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
  }
  return null;
}

/**
 * Detects whether the question refers to "today", "this week", "last week",
 * or "this month" and returns the corresponding date range.
 *
 * Defaults to the current week when no explicit period is found.
 *
 * @param {string} question
 * @returns {{ dateStart: string, dateEnd: string, label: string }}
 */
function extractDateRange(question) {
  const q = question.toLowerCase();
  const today = getToday();

  if (/\btoday\b/.test(q)) {
    return { dateStart: today, dateEnd: today, label: today };
  }

  if (/this month/.test(q)) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString()
      .slice(0, 10);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      .toISOString()
      .slice(0, 10);
    return { dateStart: monthStart, dateEnd: monthEnd, label: `${monthStart} to ${monthEnd}` };
  }

  if (/last week/.test(q)) {
    const now = new Date();
    const day = now.getDay();
    const diffToLastMonday = (day === 0 ? -13 : -(day + 6));
    const lastMonday = new Date(now);
    lastMonday.setDate(now.getDate() + diffToLastMonday);
    lastMonday.setHours(0, 0, 0, 0);
    const lastSunday = new Date(lastMonday);
    lastSunday.setDate(lastMonday.getDate() + 6);
    const fmt = (d) => d.toISOString().slice(0, 10);
    return {
      dateStart: fmt(lastMonday),
      dateEnd: fmt(lastSunday),
      label: `${fmt(lastMonday)} to ${fmt(lastSunday)}`,
    };
  }

  // Default: this week
  const { weekStart, weekEnd } = getCurrentWeekRange();
  return { dateStart: weekStart, dateEnd: weekEnd, label: `${weekStart} to ${weekEnd}` };
}

/**
 * Extracts the first numeric value following "RM", "above", "over", or
 * "more than" in the question.
 *
 * @param {string} question
 * @returns {number|null}
 */
function extractPriceThreshold(question) {
  // Match patterns like "RM500", "RM 500", "above 500", "over RM500"
  const match = question.match(/rm\s*(\d+(?:\.\d+)?)|(?:above|over|more than)\s*(?:rm\s*)?(\d+(?:\.\d+)?)/i);
  if (match) {
    return parseFloat(match[1] || match[2]);
  }
  return null;
}

/**
 * Extracts a customer name from the question.
 * Looks for patterns like "for <Name>", "customer <Name>", or "orders for <Name>".
 *
 * @param {string} question
 * @returns {string|null}
 */
function extractCustomerName(question) {
  const match = question.match(/(?:for|customer)\s+([A-Za-z][A-Za-z\s]*?)(?:\?|$)/i);
  if (match) {
    return match[1].trim();
  }
  return null;
}

// ---------------------------------------------------------------------------
// Context string builders
// ---------------------------------------------------------------------------

/**
 * Fetches job completion records for a specific technician within a date range.
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchTechnicianJobs(question, db) {
  const techName = extractTechnicianName(question);
  const { dateStart, dateEnd, label } = extractDateRange(question);

  const rows = db
    .prepare(
      `SELECT o.order_no, o.service_type, o.status,
              jc.final_amount, jc.completed_at
       FROM job_completions jc
       JOIN orders o ON jc.order_id = o.id
       WHERE jc.technician_name = ?
         AND date(jc.completed_at) BETWEEN date(?) AND date(?)
       ORDER BY jc.completed_at ASC`
    )
    .all(techName, dateStart, dateEnd);

  const lines = [
    'SYSTEM DATA:',
    'Query type: technician_jobs',
    `Technician: ${techName}`,
    `Date range: ${label}`,
    `Results (${rows.length} records):`,
  ];

  for (const row of rows) {
    const completedDate = row.completed_at ? row.completed_at.slice(0, 10) : 'N/A';
    lines.push(
      `- ${row.order_no} | ${row.service_type} | ${row.status} | Final: RM${row.final_amount} | Completed: ${completedDate}`
    );
  }

  return lines.join('\n');
}

/**
 * Fetches technician job completion counts, ranked in descending order.
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchTechnicianRanking(question, db) {
  const { dateStart, dateEnd, label } = extractDateRange(question);

  const rows = db
    .prepare(
      `SELECT technician_name, COUNT(*) AS job_count
       FROM job_completions
       WHERE date(completed_at) BETWEEN date(?) AND date(?)
       GROUP BY technician_name
       ORDER BY job_count DESC`
    )
    .all(dateStart, dateEnd);

  const lines = [
    'SYSTEM DATA:',
    'Query type: technician_ranking',
    `Date range: ${label}`,
    `Results (${rows.length} technicians):`,
  ];

  rows.forEach((row, idx) => {
    lines.push(`${idx + 1}. ${row.technician_name} — ${row.job_count} jobs`);
  });

  return lines.join('\n');
}

/**
 * Counts completed jobs within a date range.
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchJobCount(question, db) {
  const { dateStart, dateEnd, label } = extractDateRange(question);

  const row = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM job_completions
       WHERE date(completed_at) BETWEEN date(?) AND date(?)`
    )
    .get(dateStart, dateEnd);

  const lines = [
    'SYSTEM DATA:',
    'Query type: job_count',
    `Date range: ${label}`,
    `Total completed jobs: ${row.total}`,
  ];

  return lines.join('\n');
}

/**
 * Sums revenue (final_amount) from job_completions within a date range.
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchRevenue(question, db) {
  const { dateStart, dateEnd, label } = extractDateRange(question);

  const row = db
    .prepare(
      `SELECT COALESCE(SUM(final_amount), 0) AS total_revenue
       FROM job_completions
       WHERE date(completed_at) BETWEEN date(?) AND date(?)`
    )
    .get(dateStart, dateEnd);

  const lines = [
    'SYSTEM DATA:',
    'Query type: revenue',
    `Date range: ${label}`,
    `Total revenue: RM${row.total_revenue}`,
  ];

  return lines.join('\n');
}

/**
 * Counts orders grouped by status.
 *
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchOrderStatus(db) {
  const rows = db
    .prepare(
      `SELECT status, COUNT(*) AS count
       FROM orders
       GROUP BY status
       ORDER BY count DESC`
    )
    .all();

  const lines = [
    'SYSTEM DATA:',
    'Query type: order_status',
    `Results (${rows.length} statuses):`,
  ];

  for (const row of rows) {
    lines.push(`- ${row.status}: ${row.count} orders`);
  }

  return lines.join('\n');
}

/**
 * Looks up orders by customer name (partial match).
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchCustomerLookup(question, db) {
  const customerName = extractCustomerName(question);
  const searchTerm = customerName ? `%${customerName}%` : '%';

  const rows = db
    .prepare(
      `SELECT order_no, customer_name, service_type, status, quoted_price, created_at
       FROM orders
       WHERE customer_name LIKE ?
       ORDER BY created_at DESC`
    )
    .all(searchTerm);

  const lines = [
    'SYSTEM DATA:',
    'Query type: customer_lookup',
    `Customer search: ${customerName || '(all)'}`,
    `Results (${rows.length} records):`,
  ];

  for (const row of rows) {
    const createdDate = row.created_at ? row.created_at.slice(0, 10) : 'N/A';
    lines.push(
      `- ${row.order_no} | ${row.customer_name} | ${row.service_type} | ${row.status} | Quoted: RM${row.quoted_price} | Created: ${createdDate}`
    );
  }

  return lines.join('\n');
}

/**
 * Filters orders where quoted_price exceeds a threshold.
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchPriceFilter(question, db) {
  const threshold = extractPriceThreshold(question);
  const effectiveThreshold = threshold !== null ? threshold : 0;

  const rows = db
    .prepare(
      `SELECT order_no, customer_name, service_type, status, quoted_price
       FROM orders
       WHERE quoted_price > ?
       ORDER BY quoted_price DESC`
    )
    .all(effectiveThreshold);

  const lines = [
    'SYSTEM DATA:',
    'Query type: price_filter',
    `Price threshold: RM${effectiveThreshold}`,
    `Results (${rows.length} records):`,
  ];

  for (const row of rows) {
    lines.push(
      `- ${row.order_no} | ${row.customer_name} | ${row.service_type} | ${row.status} | Quoted: RM${row.quoted_price}`
    );
  }

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Classifies the question and runs the appropriate SQL query against the
 * provided database instance. Returns a structured context string.
 *
 * @param {string} question
 * @param {import('better-sqlite3').Database} db
 * @returns {string}
 */
function fetchContext(question, db) {
  const category = classifyQuestion(question);

  switch (category) {
    case 'technician_jobs':
      return fetchTechnicianJobs(question, db);

    case 'technician_ranking':
      return fetchTechnicianRanking(question, db);

    case 'job_count':
      return fetchJobCount(question, db);

    case 'revenue':
      return fetchRevenue(question, db);

    case 'order_status':
      return fetchOrderStatus(db);

    case 'customer_lookup':
      return fetchCustomerLookup(question, db);

    case 'price_filter':
      return fetchPriceFilter(question, db);

    case 'unknown':
    default:
      return [
        'SYSTEM DATA:',
        'Query type: unknown',
        'Data not available: The question could not be matched to any supported query category.',
        'Available data: technician jobs, technician rankings, job counts, revenue totals, order statuses, customer orders, and price-filtered orders.',
      ].join('\n');
  }
}

module.exports = { classifyQuestion, fetchContext };
