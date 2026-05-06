/**
 * API service layer — fetch wrappers for all backend endpoints.
 * Each function throws an Error with the server's error message if the
 * response is not ok, and returns the parsed JSON body on success.
 */

const BASE_URL = '/api';

/**
 * Helper: execute a fetch call and handle error/success uniformly.
 * @param {string} path - URL path (relative to BASE_URL)
 * @param {RequestInit} [options] - fetch options
 * @returns {Promise<any>} parsed JSON response
 */
async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json();

  if (!response.ok) {
    const message = data?.error || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

/**
 * POST /api/auth/login
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{ role: string }>}
 */
export function login(username, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

/**
 * GET /api/orders
 * @param {string} [status] - optional status filter
 * @returns {Promise<Array>}
 */
export function getOrders(status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/orders${query}`);
}

/**
 * POST /api/orders
 * @param {Object} orderData
 * @returns {Promise<Object>} created order
 */
export function createOrder(orderData) {
  return request('/orders', {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
}

/**
 * GET /api/orders/:id
 * @param {number|string} id
 * @returns {Promise<Object>} single order
 */
export function getOrder(id) {
  return request(`/orders/${id}`);
}

/**
 * PUT /api/orders/:id
 * @param {number|string} id
 * @param {Object} updates
 * @returns {Promise<Object>} updated order
 */
export function updateOrder(id, updates) {
  return request(`/orders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

/**
 * GET /api/dashboard
 * @returns {Promise<{ totalOrders: number, pendingOrders: number, inProgressOrders: number, completedOrders: number, recentOrders: Array }>}
 */
export function getDashboard() {
  return request('/dashboard');
}

// ---------------------------------------------------------------------------
// Technician Portal
// ---------------------------------------------------------------------------

/**
 * GET /api/technician/jobs?technician={technicianName}
 * @param {string} technicianName - name of the technician (read from localStorage by callers)
 * @returns {Promise<Array>} list of jobs assigned to the technician
 */
export function getTechnicianJobs(technicianName) {
  return request(`/technician/jobs?technician=${encodeURIComponent(technicianName)}`);
}

/**
 * GET /api/technician/jobs/:id
 * @param {number|string} id
 * @returns {Promise<Object>} job detail including completion record (or null)
 */
export function getTechnicianJob(id) {
  return request(`/technician/jobs/${id}`);
}

/**
 * PUT /api/technician/jobs/:id/start
 * Transitions a job from Assigned → In Progress.
 * @param {number|string} id
 * @param {string} technicianName - read from localStorage.getItem('technicianName')
 * @returns {Promise<Object>} updated job
 */
export function startJob(id, technicianName) {
  return request(`/technician/jobs/${id}/start`, {
    method: 'PUT',
    body: JSON.stringify({ technicianName }),
  });
}

/**
 * POST /api/technician/jobs/:id/complete
 * Saves a completion record and transitions the job to Job Done.
 * @param {number|string} id
 * @param {Object} payload - { technicianName, workDone, extraCharges, remarks }
 * @returns {Promise<Object>} completion result
 */
export function completeJob(id, payload) {
  return request(`/technician/jobs/${id}/complete`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ---------------------------------------------------------------------------
// AI Operations
// ---------------------------------------------------------------------------

/**
 * POST /api/ai/query
 * @param {string} question
 * @returns {Promise<{ answer: string }>}
 */
export function postAIQuery(question) {
  return request('/ai/query', {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
}

/**
 * GET /api/ai/supervisor
 * @returns {Promise<{ anomalies: Array }>}
 */
export function getSupervisorAnomalies() {
  return request('/ai/supervisor');
}

/**
 * GET /api/ai/insight
 * @returns {Promise<Object>} insight response shape
 */
export function getOperationalInsight() {
  return request('/ai/insight');
}
