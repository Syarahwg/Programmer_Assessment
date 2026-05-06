const express = require('express');
const router = express.Router();

// Mock users — no real authentication or JWT (Requirement 1.5)
const MOCK_USERS = [
  { username: 'admin',      password: 'admin123', role: 'Admin' },
  { username: 'technician', password: 'tech123',  role: 'Technician', technicianName: 'Ali' },
  { username: 'manager',    password: 'mgr123',   role: 'Manager' },
];

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
// Compare credentials against MOCK_USERS.
// Success: 200 { role }
// Failure: 401 { error: 'Invalid credentials' }
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const user = MOCK_USERS.find(
    (u) => u.username === username && u.password === password
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const response = { role: user.role };
  if (user.technicianName != null) {
    response.technicianName = user.technicianName;
  }
  return res.json(response);
});

module.exports = router;
