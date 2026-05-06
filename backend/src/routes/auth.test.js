const request = require('supertest');
const app = require('../app');

describe('POST /api/auth/login', () => {
  it('returns { role: "Admin" } for admin credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: 'Admin' });
  });

  it('returns { role: "Technician", technicianName: "Ali" } for technician credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'technician', password: 'tech123' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: 'Technician', technicianName: 'Ali' });
  });

  it('returns { role: "Manager" } for manager credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'manager', password: 'mgr123' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: 'Manager' });
  });

  it('returns 401 for wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid credentials' });
  });

  it('returns 401 for unknown username', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'unknown', password: 'admin123' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid credentials' });
  });

  it('returns 401 for empty credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: '', password: '' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid credentials' });
  });
});
