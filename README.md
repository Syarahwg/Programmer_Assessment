# Sejuk Sejuk Service — Internal Operations System

Programmer assessment submission for Sejuk Sejuk Service Sdn Bhd.

---

## What Was Built

All four core modules plus all three optional advanced AI challenges were implemented:

**Module 1 — Admin Portal**
- Role-based login (Admin, Technician, Manager)
- Order creation form with auto-generated Order No, full field validation, and a popup confirmation showing the created order
- Order list with status filter and a slide-in detail panel
- Inline order editing — assign technician, change status, update admin notes directly from the detail panel
- Status transition enforcement (New → Assigned → In Progress → Job Done → Reviewed → Closed)

**Module 2 — Technician Portal**
- Mobile-friendly job list showing only jobs assigned to the logged-in technician
- Job detail view with Start Job and Complete Job actions
- Completion form: work done, extra charges, final amount (auto-calculated), remarks, technician name, timestamp

**Manager Portal**
- Manager role sees the full Dashboard only (summary cards, recent orders, all AI panels)

**AI Module — Operations Query Window**
- Natural language chat panel embedded on the Dashboard
- 7 supported query categories: technician jobs, technician ranking, job count, revenue, order status, customer lookup, price filter
- All Gemini API calls made server-side; API key never exposed to the frontend
- Structured SQL context passed to Gemini — no raw database access

**Optional AI Challenge 1 — Workflow Supervisor**
- Automatically flags price anomalies (final amount > quoted price × 1.20)
- Flags missing documentation (job completed with no remarks)
- Refreshes on every Dashboard load

**Optional AI Challenge 2 — Operational Insight**
- Analyses technician workload for the current week
- Flags overloaded technicians (job count > team average × 1.50)
- Flags underutilised technicians (zero jobs this week)
- Displays team average alongside each technician's count

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React 18, React Router v6, Vite |
| Styling | Plain CSS (component-scoped) |
| Backend | Node.js, Express 4 |
| Database | SQLite via better-sqlite3 |
| AI | Google Gemini API (`@google/generative-ai`) |
| Frontend tests | Vitest, React Testing Library |
| Backend tests | Jest, Supertest, fast-check (property-based) |

---

## Running the Project

**Prerequisites:** Node.js 18+

```bash
# Backend
cd backend
npm install
npm run seed      # optional — seeds sample data
npm run dev       # starts on http://localhost:3001

# Frontend (separate terminal)
cd frontend
npm install
npm run dev       # starts on http://localhost:5173
```

**Environment — `backend/.env`:**
```
PORT=3001
DB_PATH=./data/orders.db
GEMINI_API_KEY=your_gemini_api_key_here
```

Get a free Gemini API key at https://aistudio.google.com/apikey and replace the placeholder. The AI query panel requires a valid key with an active quota.

**Demo credentials:**
| Username | Password | Role |
|---|---|---|
| admin | admin123 | Admin |
| technician | tech123 | Technician (Ali) |
| manager | mgr123 | Manager |

---

## AI Integration

The AI feature works in three layers:

1. **Query classification** (`queryBuilder.js`) — keyword matching routes the question to one of 7 parameterised SQL queries. No Gemini call is made at this stage.

2. **Context assembly** — the SQL results are serialised into a structured plain-text context string (order numbers, amounts, dates, technician names).

3. **Gemini prompt** — the context string plus the user's question are sent to Gemini with a system instruction to answer using only the provided data and not fabricate results.

The Supervisor and Insight endpoints are pure SQL aggregations — they do not call Gemini at all.

**Supported AI query types:**
- Technician job history: *"What jobs did Ali complete last week?"*
- Technician ranking: *"Which technician completed the most jobs this week?"*
- Job count: *"How many jobs were completed today?"*
- Revenue: *"What is the total revenue this month?"*
- Order status breakdown: *"How many orders are In Progress?"*
- Customer lookup: *"Find orders for Ahmad"*
- Price filter: *"Show orders above RM500"*

**AI limitations:**
- Keyword matching is not semantic — questions must use recognisable keywords to be classified correctly
- Only the four named technicians (Ali, John, Bala, Yusoff) are recognised by name
- Date parsing supports today / this week / last week / this month only
- The Gemini free tier has per-minute and per-day quotas; heavy usage will hit rate limits
- Missing documentation detection uses empty `remarks` as a proxy since there is no photos table in the schema

---

## Testing

```bash
# Backend (Jest + fast-check)
cd backend && npm test

# Frontend (Vitest + React Testing Library)
cd frontend && npm test
```

171 backend tests and 249 frontend tests, all passing.

---

## Self-Assessment

**Easiest module:** Module 1 (Admin Portal). The form, list, and detail panel follow a straightforward CRUD pattern with well-defined validation rules.

**Hardest module:** The AI Operations Query Window. The challenge was keeping AI responses grounded in real data without giving Gemini unrestricted database access. The keyword classifier + structured context approach works well but requires careful ordering of classification rules to avoid ambiguous matches (e.g. "how many new orders" must route to `order_status`, not `job_count`).

**What I would improve in production:**
- Replace SQLite with PostgreSQL and add proper migrations
- Add real JWT authentication instead of localStorage role storage
- Add file upload support for technician job photos
- Replace keyword matching with a small embedding-based classifier for more robust query routing
- Add a WhatsApp notification trigger on job completion using the WhatsApp Business API or a deep-link fallback
- Add pagination to the order list for large datasets
- Add a KPI dashboard with technician leaderboard and weekly charts

**How AI tools were used while building this project:**
Kiro (AI-powered IDE) was used to draft the initial code design/architecture, define the project file structure, and assist with testing. All generated code was reviewed and refined to ensure it aligned with the project’s standards.

---

## Assumptions

- Authentication is mock only — role and technician name are stored in `localStorage` on login
- The `job_completions` table has no photos column; missing-documentation detection uses empty `remarks` as a proxy
- Status transitions are enforced on the backend but the frontend also validates before submitting
- The Gemini API key must be provided by the developer — the project ships with a placeholder
- Technician names are fixed (Ali, John, Bala, Yusoff) as specified in the assessment sample data
- The id technician/tech123 is for Ali. (only available for 1 user currently)

