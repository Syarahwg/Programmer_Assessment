# Design Document: Technician Portal — Sejuk Sejuk Service Sdn Bhd

## Overview

The Technician Portal is a new section within the existing React SPA that gives field technicians a focused, mobile-friendly interface for managing their assigned jobs. It is built on top of the existing Admin Portal (Module 1) infrastructure — same React frontend, same Node.js/Express backend, same SQLite database — with new routes, components, and one new DB table added.

When a user logs in with the `technician` role, they are routed to `/technician` instead of the admin dashboard. From there they can view their job list, start a job, and submit a service completion form. No WhatsApp notifications, file uploads, or payment recording are in scope.

---

## Architecture

```mermaid
graph TD
    Browser["Browser (React SPA)"]
    TechRoutes["Technician Routes\n/technician, /technician/jobs/:id"]
    AdminRoutes["Admin Routes\n/dashboard, /orders"]
    API["Express REST API (Node.js)"]
    TechAPI["Technician API\n/api/technician/jobs/*"]
    OrdersAPI["Orders API\n/api/orders/*"]
    DB["SQLite Database (better-sqlite3)"]

    Browser -->|role=Technician| TechRoutes
    Browser -->|role=Admin| AdminRoutes
    TechRoutes -->|HTTP/JSON| TechAPI
    AdminRoutes -->|HTTP/JSON| OrdersAPI
    TechAPI -->|SQL| DB
    OrdersAPI -->|SQL| DB
```

The frontend uses React Router to direct Technician-role users to the new portal pages. The backend adds a new `/api/technician` router that sits alongside the existing `/api/orders` router. Both share the same `db` instance and the same `orders` table; the new router also reads/writes the new `job_completions` table.

### Request Flow — Start Job

1. Technician taps "Start Job" on Job Detail page
2. React calls `PUT /api/technician/jobs/:id/start` with `{ technicianName: "Ali" }`
3. Backend verifies `assigned_technician === technicianName` and current status is `Assigned`
4. Backend calls existing `isValidTransition('Assigned', 'In Progress')` and updates `orders.status`
5. Updated order returned; React refreshes the detail view

### Request Flow — Submit Completion

1. Technician fills in Work Done, Extra Charges, Remarks and taps "Submit"
2. React calls `POST /api/technician/jobs/:id/complete` with form data
3. Backend verifies ownership, validates `work_done` is non-empty
4. Backend inserts into `job_completions`, updates `orders.status` to `Job Done` in a single transaction
5. Success response returned; React navigates back to Job List

---

## Components and Interfaces

### Frontend Components

New components are added under `frontend/src/components/Technician/`:

```
frontend/src/components/Technician/
  TechnicianJobList.jsx       # Job list view — cards on mobile, table on desktop
  TechnicianJobList.css
  TechnicianJobDetail.jsx     # Job detail + action buttons + completion form
  TechnicianJobDetail.css
  CompletionForm.jsx          # Service completion sub-form (Work Done, Extra Charges, etc.)
  CompletionForm.css
```

New pages wired into `App.jsx`:

```
/technician                   → TechnicianJobList (PrivateRoute, role=Technician)
/technician/jobs/:id          → TechnicianJobDetail (PrivateRoute, role=Technician)
```

The existing `PrivateRoute` component is extended (or a new `RoleRoute` wrapper added) to redirect Technician-role users away from Admin routes (`/dashboard`, `/orders`, `/orders/new`) to `/technician`.

### API Service Layer

New functions added to `frontend/src/services/api.js`:

```js
getTechnicianJobs(technicianName)          // GET /api/technician/jobs?technician=Ali
getTechnicianJob(id)                       // GET /api/technician/jobs/:id
startJob(id, technicianName)               // PUT /api/technician/jobs/:id/start
completeJob(id, payload)                   // POST /api/technician/jobs/:id/complete
```

### Backend Structure

New file added alongside existing routes:

```
backend/src/routes/
  technician.js               # All /api/technician/* routes
```

Registered in `backend/src/app.js`:

```js
const technicianRouter = require('./routes/technician');
app.use('/api/technician', technicianRouter);
```

### REST API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/technician/jobs?technician=Ali` | List jobs assigned to a technician |
| GET | `/api/technician/jobs/:id` | Get job detail + completion record |
| PUT | `/api/technician/jobs/:id/start` | Transition Assigned → In Progress |
| POST | `/api/technician/jobs/:id/complete` | Save completion record + transition to Job Done |

Existing endpoints used by the Technician Portal (unchanged):

| Method | Path | Usage |
|--------|------|-------|
| POST | `/api/auth/login` | Login (already implemented) |

---

## Data Models

### New Table: job_completions

```sql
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
```

This table is created in `backend/src/db/database.js` alongside the existing `orders` table creation.

### Auth Response Extension

The existing `POST /api/auth/login` response is extended to include `technicianName` when the role is `Technician`:

```json
{ "role": "Technician", "technicianName": "Ali" }
```

For Admin and Manager roles, `technicianName` is omitted (or `null`). The frontend stores `technicianName` in `localStorage` alongside `role`.

### Job List Response Shape

```json
[
  {
    "id": 1,
    "orderNo": "ORDER1001",
    "customerName": "Ahmad",
    "address": "No. 12, Jalan Sejuk, Shah Alam",
    "serviceType": "Repair",
    "status": "Assigned",
    "createdAt": "2025-01-01T10:00:00Z"
  }
]
```

### Job Detail Response Shape

```json
{
  "id": 1,
  "orderNo": "ORDER1001",
  "customerName": "Ahmad",
  "phone": "0123456789",
  "address": "No. 12, Jalan Sejuk, Shah Alam",
  "problemDescription": "Unit not cooling",
  "serviceType": "Repair",
  "quotedPrice": 150.00,
  "assignedTechnician": "Ali",
  "status": "In Progress",
  "createdAt": "2025-01-01T10:00:00Z",
  "updatedAt": "2025-01-01T11:00:00Z",
  "completion": {
    "id": 1,
    "workDone": "Replaced capacitor and recharged gas",
    "extraCharges": 30.00,
    "finalAmount": 180.00,
    "remarks": "Customer advised to service annually",
    "technicianName": "Ali",
    "completedAt": "2025-01-01T14:00:00Z"
  }
}
```

When no completion record exists, `"completion": null`.

### Completion Submission Payload

```json
{
  "technicianName": "Ali",
  "workDone": "Replaced capacitor and recharged gas",
  "extraCharges": 30.00,
  "remarks": "Customer advised to service annually"
}
```

`finalAmount` is computed server-side as `orders.quoted_price + extraCharges`.

### Status Transition Map (existing, unchanged)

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

The technician portal uses only the `Assigned → In Progress` and `In Progress → Job Done` transitions.

---

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

---

### Property 1: Job list filters by assigned technician

*For any* set of orders in the database, `GET /api/technician/jobs?technician=X` must return only orders where `assigned_technician` equals X, ordered by `created_at` descending. No order assigned to a different technician should appear in the results.

**Validates: Requirements 2.1, 2.3**

---

### Property 2: Job detail renders all required fields

*For any* job returned by `GET /api/technician/jobs/:id`, the response must include all of: `orderNo`, `customerName`, `address`, `serviceType`, `quotedPrice`, `problemDescription`, `status`, and `assignedTechnician`. When a completion record exists, the response must also include `completion.workDone`, `completion.extraCharges`, `completion.finalAmount`, and `completion.remarks`.

**Validates: Requirements 3.1, 3.2**

---

### Property 3: Final Amount calculation

*For any* quoted price P and any extra charges E (where E ≥ 0), the `finalAmount` stored in `job_completions` and returned by the API must equal P + E.

**Validates: Requirements 5.2**

---

### Property 4: Work Done validation rejects empty/whitespace input

*For any* completion submission where `workDone` is an empty string or a string composed entirely of whitespace characters, the `POST /api/technician/jobs/:id/complete` endpoint must reject the request with a 400 error and must not insert any record into `job_completions` or change the order status.

**Validates: Requirements 5.3**

---

### Property 5: Completion record round-trip

*For any* valid completion submission (non-empty `workDone`, valid `order_id`, matching `technicianName`), after a successful `POST /api/technician/jobs/:id/complete`, a subsequent `GET /api/technician/jobs/:id` must return a `completion` object whose `workDone`, `extraCharges`, `finalAmount`, `remarks`, and `technicianName` match the submitted values.

**Validates: Requirements 5.5, 7.4**

---

### Property 6: Completion atomically sets status to Job Done

*For any* valid completion submission on an `In Progress` job, after a successful `POST /api/technician/jobs/:id/complete`, the order's `status` must be `Job Done`. The status update and the completion record insert must succeed or fail together (atomic transaction).

**Validates: Requirements 5.6**

---

### Property 7: Ownership enforcement on start and complete

*For any* job where `assigned_technician` is X, a request to `PUT /api/technician/jobs/:id/start` or `POST /api/technician/jobs/:id/complete` that supplies a `technicianName` different from X must be rejected with a 403 Forbidden response. No status change or completion record should be persisted.

**Validates: Requirements 4.4, 6.2**

---

### Property 8: Start job transitions Assigned → In Progress

*For any* job in `Assigned` status owned by the requesting technician, `PUT /api/technician/jobs/:id/start` must transition the order status to `In Progress`. The transition must be rejected for any job not in `Assigned` status.

**Validates: Requirements 4.1**

---

## Error Handling

| Scenario | HTTP Status | Response |
|----------|-------------|----------|
| Job not found | 404 | `{ "error": "Job not found" }` |
| Technician name mismatch (ownership) | 403 | `{ "error": "Forbidden: job is not assigned to you" }` |
| Job not in expected status for action | 400 | `{ "error": "Job must be in Assigned status to start" }` |
| Work Done is empty | 400 | `{ "error": "Work Done is required" }` |
| Missing required fields in completion | 400 | `{ "error": "Missing required fields: [field list]" }` |
| DB / server error | 500 | `{ "error": "Internal server error" }` |

Frontend displays inline validation errors on the completion form and a simple alert/banner for API errors.

---

## Testing Strategy

### Unit Tests (Jest + React Testing Library / Jest for backend)

Focus on specific examples, edge cases, and error conditions:

**Backend:**
- `GET /api/technician/jobs?technician=Ali` returns only Ali's jobs from a seeded DB
- `PUT /api/technician/jobs/:id/start` returns 403 when technician name does not match
- `PUT /api/technician/jobs/:id/start` returns 400 when job is not in `Assigned` status
- `POST /api/technician/jobs/:id/complete` returns 400 when `workDone` is empty string
- `POST /api/technician/jobs/:id/complete` returns 400 when `workDone` is whitespace-only
- `POST /api/technician/jobs/:id/complete` inserts completion record and sets status to `Job Done`
- Auth login returns `technicianName: "Ali"` for the `technician` user

**Frontend:**
- `TechnicianJobList` renders empty state when job list is empty
- `TechnicianJobDetail` shows "Start Job" button only when status is `Assigned`
- `TechnicianJobDetail` shows completion form only when status is `In Progress`
- `TechnicianJobDetail` shows no action buttons when status is `Job Done`, `Reviewed`, or `Closed`
- `CompletionForm` displays validation error when Work Done is empty on submit
- `CompletionForm` calculates Final Amount correctly as quoted price + extra charges

### Property-Based Tests (fast-check)

Each property from the Correctness Properties section is implemented as a property-based test using [fast-check](https://github.com/dubzzz/fast-check), configured to run a minimum of 100 iterations per property.

Tag format: `Feature: technician-portal, Property {N}: {property_text}`

| Property | Test description |
|----------|-----------------|
| Property 1 | Generate random sets of orders with mixed technician assignments; assert GET jobs?technician=X returns only X's jobs, ordered by created_at desc |
| Property 2 | Generate random valid jobs (with and without completion records); assert GET /jobs/:id response always contains all required fields |
| Property 3 | Generate random quoted prices and extra charges; assert finalAmount stored and returned equals their sum |
| Property 4 | Generate random whitespace-only strings for workDone; assert all are rejected with 400 and no DB record is created |
| Property 5 | Generate random valid completion payloads; submit then fetch; assert all fields round-trip correctly |
| Property 6 | Generate random valid completions on In Progress jobs; assert status is Job Done after success |
| Property 7 | Generate random technician names different from the assigned one; assert both start and complete return 403 |
| Property 8 | Generate jobs in each possible status; assert start succeeds only for Assigned and fails for all others |

Both unit tests and property tests are complementary — unit tests catch concrete bugs and edge cases, property tests verify general correctness across the input space.
