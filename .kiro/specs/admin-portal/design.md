# Design Document: Admin Portal — Sejuk Sejuk Service Sdn Bhd

## Overview

The Admin Portal is a single-page web application backed by a REST API. Admins can submit service orders, manage their lifecycle, assign technicians, and view a summary dashboard. A mock role selector replaces real authentication. The system is structured as two independent deployable units: a React frontend and a Node.js/Express backend with a SQLite database.

---

## Architecture

```mermaid
graph TD
    Browser["Browser (React SPA)"]
    API["Express REST API (Node.js)"]
    DB["SQLite Database (better-sqlite3)"]
    FS["Local Filesystem (future attachments)"]

    Browser -->|HTTP/JSON| API
    API -->|SQL| DB
    API -->|read/write| FS
```

The frontend is a React SPA served as static files. In production (Railway), the Express server serves the built React files from `frontend/dist` and also handles API routes under `/api/*`. In development, the React dev server proxies API calls to the Express server.

### Request Flow

1. User interacts with React UI
2. React calls Express REST endpoints (`/api/orders`, `/api/dashboard`, etc.)
3. Express validates input, executes SQL via better-sqlite3
4. Response JSON returned to React, UI updates

---

## Components and Interfaces

### Frontend Components

```
frontend/src/
  components/
    Layout/
      Navbar.jsx          # Top nav with role display and logout
      Sidebar.jsx         # Navigation links
    Dashboard/
      Dashboard.jsx       # Summary cards + recent orders
      SummaryCard.jsx     # Individual stat card
      RecentOrdersTable.jsx
    Orders/
      OrderList.jsx       # Filterable orders table
      OrderForm.jsx       # Create / edit order form
      OrderDetail.jsx     # Read-only order detail view
    Auth/
      LoginPage.jsx       # Role selector / mock login
  pages/
    DashboardPage.jsx
    OrdersPage.jsx
    NewOrderPage.jsx
  services/
    api.js                # Axios/fetch wrapper for all API calls
  App.jsx
  main.jsx
```

### Backend Structure

```
backend/
  src/
    routes/
      orders.js           # CRUD routes for orders
      dashboard.js        # Dashboard summary route
      auth.js             # Mock login route
    db/
      database.js         # DB connection and schema init
      seed.js             # Optional seed data
    middleware/
      validate.js         # Request body validation
    app.js                # Express app setup
  server.js               # Entry point
```

### REST API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Mock login — returns role |
| GET | `/api/orders` | List all orders (optional `?status=` filter) |
| POST | `/api/orders` | Create a new order |
| GET | `/api/orders/:id` | Get single order detail |
| PUT | `/api/orders/:id` | Update order (technician, status, notes) |
| GET | `/api/dashboard` | Summary counts + recent 10 orders |

---

## Data Models

### Orders Table (SQLite)

```sql
CREATE TABLE IF NOT EXISTS orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no    TEXT    NOT NULL UNIQUE,
  customer_name TEXT  NOT NULL,
  phone       TEXT    NOT NULL,
  address     TEXT    NOT NULL,
  problem_description TEXT NOT NULL,
  service_type TEXT   NOT NULL CHECK(service_type IN ('Installation','Servicing','Repair','Gas Refill','Cleaning')),
  quoted_price REAL   NOT NULL,
  assigned_technician TEXT,
  admin_notes TEXT,
  status      TEXT    NOT NULL DEFAULT 'New'
                CHECK(status IN ('New','Assigned','In Progress','Job Done','Reviewed','Closed')),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
```

### Order JSON (API response shape)

```json
{
  "id": 1,
  "orderNo": "ORDER1234",
  "customerName": "Ahmad",
  "phone": "0123456789",
  "address": "No. 12, Jalan Sejuk, Shah Alam",
  "problemDescription": "Unit not cooling",
  "serviceType": "Repair",
  "quotedPrice": 150.00,
  "assignedTechnician": "Ali",
  "adminNotes": "",
  "status": "Assigned",
  "createdAt": "2025-01-01T10:00:00Z",
  "updatedAt": "2025-01-01T10:00:00Z"
}
```

### Status Transition Map

```js
const VALID_TRANSITIONS = {
  'New':         ['Assigned'],
  'Assigned':    ['In Progress'],
  'In Progress': ['Job Done'],
  'Job Done':    ['Reviewed'],
  'Reviewed':    ['Closed'],
  'Closed':      []
};
```

### Mock Users (hardcoded)

```js
const MOCK_USERS = [
  { username: 'admin',      password: 'admin123',  role: 'Admin' },
  { username: 'technician', password: 'tech123',   role: 'Technician' },
  { username: 'manager',    password: 'mgr123',    role: 'Manager' }
];
```

### Dashboard Response Shape

```json
{
  "totalOrders": 42,
  "pendingOrders": 10,
  "inProgressOrders": 5,
  "completedOrders": 27,
  "recentOrders": [ /* last 10 orders by updated_at */ ]
}
```

---

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property 1: Order No uniqueness

*For any* sequence of order creation calls, no two orders in the database should share the same Order No.

**Validates: Requirements 2.2**

---

### Property 2: Status transition validity

*For any* order in any valid status, the only allowed next status is the immediate successor in the sequence New → Assigned → In Progress → Job Done → Reviewed → Closed. Attempting any other transition should be rejected.

**Validates: Requirements 4.1, 4.4, 4.5**

---

### Property 3: Initial status correctness

*For any* newly created order, if an Assigned Technician is provided the status must be "Assigned"; if no technician is provided the status must be "New". No other initial status is valid.

**Validates: Requirements 2.5, 4.2, 4.3**

---

### Property 4: Required field validation

*For any* order submission that omits one or more required fields (Customer Name, Phone, Address, Problem Description, Service Type, Quoted Price), the system must reject the request and return a validation error. No partial order should be persisted.

**Validates: Requirements 2.6, 2.7**

---

### Property 5: Dashboard counts consistency

*For any* state of the orders table, the dashboard summary counts must satisfy:
- `pendingOrders` = count of orders with status "New" or "Assigned"
- `inProgressOrders` = count of orders with status "In Progress"
- `completedOrders` = count of orders with status "Job Done", "Reviewed", or "Closed"
- `totalOrders` = `pendingOrders` + `inProgressOrders` + `completedOrders`

**Validates: Requirements 5.1**

---

### Property 6: Status filter correctness

*For any* status filter value applied to the order list, every order returned must have exactly that status, and no order with a different status should appear in the results.

**Validates: Requirements 3.2, 3.3**

---

### Property 7: Update persistence round-trip

*For any* order update (technician change or status change), fetching the order by its ID immediately after the update must return the updated values.

**Validates: Requirements 3.6, 6.2**

---

## Error Handling

| Scenario | HTTP Status | Response |
|----------|-------------|----------|
| Missing required fields | 400 | `{ "error": "Missing required fields: [field list]" }` |
| Invalid service type | 400 | `{ "error": "Invalid service type" }` |
| Invalid technician | 400 | `{ "error": "Invalid technician name" }` |
| Invalid status transition | 400 | `{ "error": "Invalid status transition from X to Y" }` |
| Order not found | 404 | `{ "error": "Order not found" }` |
| Invalid login credentials | 401 | `{ "error": "Invalid credentials" }` |
| Server/DB error | 500 | `{ "error": "Internal server error" }` |

Frontend displays inline form errors for validation failures and toast/alert notifications for API errors.

---

## Testing Strategy

### Unit Tests (Jest + React Testing Library)

Focus on specific examples, edge cases, and error conditions:

- `OrderForm`: submitting with missing fields shows correct error messages
- `OrderForm`: auto-generated Order No matches the `ORDER\d{4}` pattern
- `statusTransition`: each valid transition is accepted; each invalid skip is rejected
- `dashboardCounts`: counts computed correctly from a known set of orders
- `filterOrders`: filter by each status returns only matching orders
- `LoginPage`: selecting a role stores it and redirects correctly

### Property-Based Tests (fast-check)

Each property from the Correctness Properties section is implemented as a property-based test using [fast-check](https://github.com/dubzzz/fast-check), configured to run a minimum of 100 iterations per property.

Tag format: `Feature: admin-portal, Property {N}: {property_text}`

| Property | Test description |
|----------|-----------------|
| Property 1 | Generate N random order creation calls; assert all Order Nos are unique |
| Property 2 | For any order status, generate a random target status; assert only the valid next status is accepted |
| Property 3 | Generate orders with and without technician; assert initial status matches the rule |
| Property 4 | Generate order payloads with random required fields omitted; assert all are rejected |
| Property 5 | Generate a random set of orders with random statuses; assert dashboard counts match manual computation |
| Property 6 | Generate orders with mixed statuses; apply each filter; assert all results match the filter |
| Property 7 | Generate a random valid update; apply it; fetch the order; assert returned values match the update |

Both unit tests and property tests are complementary — unit tests catch concrete bugs and edge cases, property tests verify general correctness across the input space.
