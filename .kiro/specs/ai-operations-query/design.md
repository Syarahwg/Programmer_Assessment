# Design Document: AI Operations Query Window

## Overview

The AI Operations Query Window adds an AI-powered assistant to the existing Dashboard page. Users submit natural language questions; the backend interprets each question, runs parameterised SQL queries against the SQLite database, and forwards the structured results to the Google Gemini API to generate a human-readable response. Two companion panels — the Workflow Supervisor and the Operational Insight widget — are also embedded on the Dashboard and load automatically on page visit.

All Gemini API calls are made exclusively from the backend. The frontend never holds the API key.

---

## Architecture

```mermaid
graph TD
    Browser["Browser (React SPA)"]
    Dashboard["Dashboard.jsx (extended)"]
    AIPanel["AIQueryPanel.jsx"]
    Supervisor["WorkflowSupervisor.jsx"]
    Insight["OperationalInsight.jsx"]
    API["Express REST API"]
    AIRoute["ai.js route"]
    QueryBuilder["queryBuilder.js"]
    DB["SQLite (better-sqlite3)"]
    Gemini["Google Gemini API"]

    Browser --> Dashboard
    Dashboard --> AIPanel
    Dashboard --> Supervisor
    Dashboard --> Insight

    AIPanel -->|POST /api/ai/query| API
    Supervisor -->|GET /api/ai/supervisor| API
    Insight -->|GET /api/ai/insight| API

    API --> AIRoute
    AIRoute --> QueryBuilder
    QueryBuilder --> DB
    AIRoute -->|structured context + prompt| Gemini
    Gemini -->|text response| AIRoute
    AIRoute -->|JSON| Browser
```

### Request Flow — Query

1. User types a question in `AIQueryPanel` and submits
2. Frontend POSTs `{ question }` to `POST /api/ai/query`
3. `ai.js` route calls `queryBuilder.js` to classify the question and run the appropriate SQL
4. Structured results are assembled into a context string
5. A prompt + context is sent to Gemini via the `@google/generative-ai` SDK
6. Gemini's text response is returned as `{ answer }` to the frontend
7. `AIQueryPanel` appends the exchange to the conversation history

### Request Flow — Supervisor / Insight

1. Dashboard mounts → `WorkflowSupervisor` and `OperationalInsight` each fire a GET request
2. Backend runs pre-defined SQL aggregations (no Gemini call needed for these)
3. Structured anomaly/insight data is returned and rendered directly

---

## Components and Interfaces

### New Frontend Components

```
frontend/src/components/Dashboard/
  AIQueryPanel.jsx        # Chat UI: input, history, loading state
  AIQueryPanel.css
  WorkflowSupervisor.jsx  # Anomaly flags list
  WorkflowSupervisor.css
  OperationalInsight.jsx  # Technician workload table
  OperationalInsight.css
```

`Dashboard.jsx` is extended to render these three new components beneath the existing summary cards and recent orders table.

#### AIQueryPanel props / state

```js
// Internal state only — no props required
const [messages, setMessages]   // [{ role: 'user'|'ai', text: string }]
const [input, setInput]         // current input field value
const [loading, setLoading]     // bool — disables input during request
const [error, setError]         // string | null
```

#### WorkflowSupervisor

Fetches `GET /api/ai/supervisor` on mount. Renders a list of `AnomalyFlag` objects or a "no anomalies" message.

#### OperationalInsight

Fetches `GET /api/ai/insight` on mount. Renders a table of technician job counts vs. team average, with highlight rows for overloaded/underutilised technicians.

### New Backend Files

```
backend/src/
  routes/
    ai.js               # POST /api/ai/query, GET /api/ai/supervisor, GET /api/ai/insight
  utils/
    queryBuilder.js     # Classifies question → runs SQL → returns structured data
    gemini.js           # Thin wrapper around @google/generative-ai
```

### New API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/ai/query` | Accept `{ question }`, return `{ answer }` |
| GET | `/api/ai/supervisor` | Return list of job anomaly flags |
| GET | `/api/ai/insight` | Return technician workload analysis for current week |

---

## Data Models

### POST /api/ai/query

Request:
```json
{ "question": "What jobs did Ali complete last week?" }
```

Response:
```json
{ "answer": "Technician Ali completed 3 jobs last week:\n- ORDER1234 – Cleaning\n- ORDER1237 – Repair\n- ORDER1241 – Gas Refill" }
```

Error response:
```json
{ "error": "Gemini API unavailable. Please try again." }
```

### GET /api/ai/supervisor

Response:
```json
{
  "anomalies": [
    {
      "orderNo": "ORDER1234",
      "technicianName": "Ali",
      "type": "price_anomaly",
      "description": "Final amount RM350 exceeds quoted price RM200 by 75%"
    },
    {
      "orderNo": "ORDER1237",
      "technicianName": "Bala",
      "type": "missing_documentation",
      "description": "Job marked done but no photos uploaded"
    }
  ]
}
```

### GET /api/ai/insight

Response:
```json
{
  "weekStart": "2025-01-06",
  "weekEnd": "2025-01-12",
  "teamAverage": 4.0,
  "technicians": [
    { "name": "Ali",    "jobCount": 6, "status": "overloaded" },
    { "name": "John",   "jobCount": 4, "status": "normal" },
    { "name": "Bala",   "jobCount": 3, "status": "normal" },
    { "name": "Yusoff", "jobCount": 0, "status": "underutilised" }
  ]
}
```

### AnomalyFlag (internal type)

```js
{
  orderNo: string,
  technicianName: string,
  type: 'price_anomaly' | 'missing_documentation',
  description: string
}
```

### TechnicianWorkload (internal type)

```js
{
  name: string,
  jobCount: number,
  status: 'overloaded' | 'normal' | 'underutilised'
}
```

---

## Query Classification and SQL Strategy

`queryBuilder.js` uses keyword matching to classify the incoming question into one of several query categories, then executes the corresponding parameterised SQL statement. The results are serialised into a compact context string passed to Gemini.

### Query Categories

| Category | Keywords | SQL target |
|----------|----------|------------|
| `technician_jobs` | technician name (Ali/John/Bala/Yusoff) + "complete/did/jobs" | `job_completions JOIN orders` filtered by technician + date |
| `technician_ranking` | "most jobs", "top technician", "ranking" | `COUNT(*) GROUP BY technician_name` on `job_completions` |
| `job_count` | "how many", "count", "completed today/this week" | `COUNT(*)` on `job_completions` filtered by date |
| `revenue` | "revenue", "total", "amount", "RM" | `SUM(final_amount)` on `job_completions` filtered by date |
| `order_status` | "status", "in progress", "new", "assigned" | `COUNT(*) GROUP BY status` on `orders` |
| `customer_lookup` | "customer", "find orders for" | `SELECT * FROM orders WHERE customer_name LIKE ?` |
| `price_filter` | "above", "over", "more than", "RM" + number | `SELECT * FROM orders WHERE quoted_price > ?` |
| `unknown` | no match | Returns a "data not available" context string |

### Context String Format

```
SYSTEM DATA:
Query type: technician_jobs
Technician: Ali
Date range: 2025-01-06 to 2025-01-12
Results (3 records):
- ORDER1234 | Cleaning | Job Done | Final: RM180 | Completed: 2025-01-07
- ORDER1237 | Repair   | Job Done | Final: RM350 | Completed: 2025-01-09
- ORDER1241 | Gas Refill | Job Done | Final: RM120 | Completed: 2025-01-11
```

### Gemini Prompt Template

```
You are an operations assistant for Sejuk Sejuk Service, an air-conditioner service company.
Answer the user's question using ONLY the structured data provided below.
Do not fabricate data. If the data is empty, say so clearly.
Format monetary values with the "RM" prefix.
Keep responses concise and professional.

USER QUESTION: {question}

{contextString}
```

---

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property 1: Query response contains only retrieved data

*For any* natural language query and its corresponding SQL result set, the AI response must not reference any order number, technician name, or monetary value that does not appear in the SQL result set passed as context.

**Validates: Requirements 3.2, 3.3, 7.2**

---

### Property 2: Price anomaly detection threshold

*For any* job_completion record, the Workflow Supervisor flags it as a price anomaly if and only if `final_amount > quoted_price * 1.20`. No record below this threshold should be flagged; no record above it should be missed.

**Validates: Requirements 4.2**

---

### Property 3: Overloaded technician detection threshold

*For any* set of technician job counts for the current week, a technician is flagged as overloaded if and only if their count exceeds the team average by more than 50% (`count > average * 1.50`). The team average is computed as the mean of all technicians' counts.

**Validates: Requirements 5.2**

---

### Property 4: Underutilised technician detection

*For any* set of technician job counts for the current week, a technician is flagged as underutilised if and only if their job count is zero.

**Validates: Requirements 5.3**

---

### Property 5: Empty query rejection

*For any* query string composed entirely of whitespace or empty string, the backend SHALL reject the request with a 400 error and not call the Gemini API.

**Validates: Requirements 1.8**

---

### Property 6: Supervisor anomaly completeness

*For any* database state, the set of anomalies returned by `GET /api/ai/supervisor` must be exactly the union of all price anomalies and all missing-documentation anomalies — no more, no less.

**Validates: Requirements 4.2, 4.3**

---

### Property 7: Insight team average consistency

*For any* set of technician job counts, the `teamAverage` field in the insight response must equal the arithmetic mean of all technicians' `jobCount` values (rounded to one decimal place).

**Validates: Requirements 5.4**

---

## Error Handling

| Scenario | HTTP Status | Response |
|----------|-------------|----------|
| Empty or missing `question` | 400 | `{ "error": "Question is required" }` |
| Gemini API error / timeout | 502 | `{ "error": "AI service unavailable. Please try again." }` |
| DB query error | 500 | `{ "error": "Internal server error" }` |
| Out-of-scope question (unknown category) | 200 | `{ "answer": "I can only answer questions about orders, technicians, and revenue data." }` |

Frontend behaviour:
- On 4xx/5xx: display the error message in the chat panel in a distinct error style; keep the input enabled so the user can retry
- On timeout (>15 s): display "The request timed out. Please try again." and abort the fetch

---

## Testing Strategy

### Unit Tests (Vitest / Jest)

Focus on specific examples, edge cases, and error conditions:

- `queryBuilder`: each keyword category correctly classifies a representative question
- `queryBuilder`: unknown questions return the `unknown` category
- `gemini.js`: wrapper correctly formats the prompt and handles API errors
- `WorkflowSupervisor`: renders anomaly list correctly from mock data
- `WorkflowSupervisor`: renders "no anomalies" message when list is empty
- `OperationalInsight`: highlights overloaded and underutilised rows correctly
- `AIQueryPanel`: submit button disabled when input is empty
- `AIQueryPanel`: conversation history grows after each exchange

### Property-Based Tests (fast-check)

Each property from the Correctness Properties section is implemented as a single property-based test using [fast-check](https://github.com/dubzzz/fast-check), configured to run a minimum of 100 iterations.

Tag format: `Feature: ai-operations-query, Property {N}: {property_text}`

| Property | Test description |
|----------|-----------------|
| Property 2 | Generate random `(final_amount, quoted_price)` pairs; assert flag iff `final_amount > quoted_price * 1.20` |
| Property 3 | Generate random arrays of job counts; assert overloaded flag iff count > mean * 1.50 |
| Property 4 | Generate random arrays of job counts including zeros; assert underutilised flag iff count === 0 |
| Property 5 | Generate whitespace-only strings; assert all return 400 without calling Gemini |
| Property 6 | Generate random DB states; assert supervisor result equals union of price + doc anomalies |
| Property 7 | Generate random job count arrays; assert teamAverage equals arithmetic mean |

Property 1 is validated through integration testing (mocking Gemini and asserting response content against the injected context) rather than pure property-based testing, since it requires end-to-end request flow.

Both unit tests and property tests are complementary — unit tests catch concrete bugs and edge cases, property tests verify general correctness across the input space.
