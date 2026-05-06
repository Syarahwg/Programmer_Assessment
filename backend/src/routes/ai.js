const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { fetchContext } = require('../utils/queryBuilder');
const { askGemini } = require('../utils/gemini');

// Known technicians — used for the insight endpoint
const KNOWN_TECHNICIANS = ['Ali', 'John', 'Bala', 'Yusoff'];

/**
 * Returns the start (Monday) and end (Sunday) of the current ISO week
 * as YYYY-MM-DD strings.
 *
 * @returns {{ weekStart: string, weekEnd: string }}
 */
function getCurrentWeekRange() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday, 1 = Monday, …
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const fmt = (d) => d.toISOString().slice(0, 10);
  return { weekStart: fmt(monday), weekEnd: fmt(sunday) };
}

// ─── POST /api/ai/query ───────────────────────────────────────────────────────
// Accept { question }, return { answer } from Gemini.
router.post('/query', async (req, res) => {
  const { question } = req.body;

  // Validate: question must be non-empty / non-whitespace
  if (!question || typeof question !== 'string' || question.trim() === '') {
    return res.status(400).json({ error: 'Question is required' });
  }

  // Fetch structured context from the database
  let contextString;
  try {
    contextString = fetchContext(question, db);
  } catch (err) {
    console.error('POST /api/ai/query DB error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }

  // Build the Gemini prompt
  const prompt = `You are an operations assistant for Sejuk Sejuk Service, an air-conditioner service company.
Answer the user's question using ONLY the structured data provided below.
Do not fabricate data. If the data is empty, say so clearly.
Format monetary values with the "RM" prefix.
Keep responses concise and professional.

USER QUESTION: ${question}

${contextString}`;

  // Call Gemini
  let answer;
  try {
    answer = await askGemini(prompt);
  } catch (err) {
    console.error('POST /api/ai/query Gemini error:', err.message);
    console.error('Full error:', err);
    return res.status(502).json({ error: 'AI service unavailable. Please try again.' });
  }

  return res.json({ answer });
});

// ─── GET /api/ai/supervisor ───────────────────────────────────────────────────
// Return flagged job anomalies: price anomalies and missing-documentation jobs.
router.get('/supervisor', (req, res) => {
  try {
    const anomalies = [];

    // 1. Price anomalies: final_amount > quoted_price * 1.20
    const priceAnomalyRows = db
      .prepare(
        `SELECT o.order_no, jc.technician_name, jc.final_amount, o.quoted_price
         FROM job_completions jc
         JOIN orders o ON jc.order_id = o.id
         WHERE jc.final_amount > o.quoted_price * 1.20`
      )
      .all();

    for (const row of priceAnomalyRows) {
      const overagePercent = Math.round(
        ((row.final_amount - row.quoted_price) / row.quoted_price) * 100
      );
      anomalies.push({
        orderNo: row.order_no,
        technicianName: row.technician_name,
        type: 'price_anomaly',
        description: `Final amount RM${row.final_amount} exceeds quoted price RM${row.quoted_price} by ${overagePercent}%`,
      });
    }

    // 2. Missing-documentation jobs: job_completions where remarks IS NULL or empty
    //    (proxy for missing documentation since there is no photos table)
    const missingDocRows = db
      .prepare(
        `SELECT o.order_no, jc.technician_name
         FROM job_completions jc
         JOIN orders o ON jc.order_id = o.id
         WHERE jc.remarks IS NULL OR trim(jc.remarks) = ''`
      )
      .all();

    for (const row of missingDocRows) {
      anomalies.push({
        orderNo: row.order_no,
        technicianName: row.technician_name,
        type: 'missing_documentation',
        description: 'Job marked done but no photos uploaded',
      });
    }

    return res.json({ anomalies });
  } catch (err) {
    console.error('GET /api/ai/supervisor error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── GET /api/ai/insight ──────────────────────────────────────────────────────
// Return technician workload analysis for the current week.
router.get('/insight', (req, res) => {
  try {
    const { weekStart, weekEnd } = getCurrentWeekRange();

    // Count completed jobs per technician for the current week
    const rows = db
      .prepare(
        `SELECT technician_name, COUNT(*) AS job_count
         FROM job_completions
         WHERE date(completed_at) BETWEEN date(?) AND date(?)
         GROUP BY technician_name`
      )
      .all(weekStart, weekEnd);

    // Build a map of technician → job count from DB results
    const countMap = {};
    for (const row of rows) {
      countMap[row.technician_name] = row.job_count;
    }

    // Include ALL known technicians, defaulting to 0 if not in DB results
    const technicianCounts = KNOWN_TECHNICIANS.map((name) => ({
      name,
      jobCount: countMap[name] ?? 0,
    }));

    // Compute team average (mean of all counts, rounded to 1 decimal)
    const total = technicianCounts.reduce((sum, t) => sum + t.jobCount, 0);
    const teamAverage = Math.round((total / technicianCounts.length) * 10) / 10;

    // Classify each technician
    const technicians = technicianCounts.map(({ name, jobCount }) => {
      let status;
      if (jobCount === 0) {
        status = 'underutilised';
      } else if (jobCount > teamAverage * 1.5) {
        status = 'overloaded';
      } else {
        status = 'normal';
      }
      return { name, jobCount, status };
    });

    return res.json({ weekStart, weekEnd, teamAverage, technicians });
  } catch (err) {
    console.error('GET /api/ai/insight error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
