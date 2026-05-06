import { describe, it, expect, beforeEach, vi } from 'vitest';
import { login, getOrders, createOrder, getOrder, updateOrder, getDashboard } from './api';

/**
 * Helper: create a mock fetch that returns the given body and status.
 */
function mockFetch(body, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('api.js service layer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ---------------------------------------------------------------------------
  // login
  // ---------------------------------------------------------------------------
  describe('login()', () => {
    it('POSTs to /api/auth/login with credentials and returns role', async () => {
      global.fetch = mockFetch({ role: 'Admin' });

      const result = await login('admin', 'admin123');

      expect(fetch).toHaveBeenCalledOnce();
      const [url, options] = fetch.mock.calls[0];
      expect(url).toBe('/api/auth/login');
      expect(options.method).toBe('POST');
      expect(JSON.parse(options.body)).toEqual({ username: 'admin', password: 'admin123' });
      expect(result).toEqual({ role: 'Admin' });
    });

    it('throws with the server error message on 401', async () => {
      global.fetch = mockFetch({ error: 'Invalid credentials' }, 401);

      await expect(login('bad', 'creds')).rejects.toThrow('Invalid credentials');
    });

    it('throws a fallback message when the error body has no "error" field', async () => {
      global.fetch = mockFetch({}, 500);

      await expect(login('admin', 'admin123')).rejects.toThrow('Request failed with status 500');
    });
  });

  // ---------------------------------------------------------------------------
  // getOrders
  // ---------------------------------------------------------------------------
  describe('getOrders()', () => {
    it('GETs /api/orders without a query string when no status is given', async () => {
      global.fetch = mockFetch([]);

      await getOrders();

      const [url] = fetch.mock.calls[0];
      expect(url).toBe('/api/orders');
    });

    it('GETs /api/orders?status=<value> when a status is provided', async () => {
      global.fetch = mockFetch([]);

      await getOrders('In Progress');

      const [url] = fetch.mock.calls[0];
      expect(url).toBe('/api/orders?status=In%20Progress');
    });

    it('returns the parsed array of orders', async () => {
      const orders = [{ id: 1, orderNo: 'ORDER0001' }];
      global.fetch = mockFetch(orders);

      const result = await getOrders();
      expect(result).toEqual(orders);
    });

    it('throws on a non-ok response', async () => {
      global.fetch = mockFetch({ error: 'Internal server error' }, 500);

      await expect(getOrders()).rejects.toThrow('Internal server error');
    });
  });

  // ---------------------------------------------------------------------------
  // createOrder
  // ---------------------------------------------------------------------------
  describe('createOrder()', () => {
    it('POSTs to /api/orders with the order data', async () => {
      const orderData = { customerName: 'Ahmad', phone: '0123456789' };
      const created = { id: 1, ...orderData };
      global.fetch = mockFetch(created, 201);

      const result = await createOrder(orderData);

      const [url, options] = fetch.mock.calls[0];
      expect(url).toBe('/api/orders');
      expect(options.method).toBe('POST');
      expect(JSON.parse(options.body)).toEqual(orderData);
      expect(result).toEqual(created);
    });

    it('throws with the server error message on 400', async () => {
      global.fetch = mockFetch({ error: 'Missing required fields: customerName' }, 400);

      await expect(createOrder({})).rejects.toThrow('Missing required fields: customerName');
    });
  });

  // ---------------------------------------------------------------------------
  // getOrder
  // ---------------------------------------------------------------------------
  describe('getOrder()', () => {
    it('GETs /api/orders/:id', async () => {
      const order = { id: 42, orderNo: 'ORDER0042' };
      global.fetch = mockFetch(order);

      const result = await getOrder(42);

      const [url] = fetch.mock.calls[0];
      expect(url).toBe('/api/orders/42');
      expect(result).toEqual(order);
    });

    it('throws with the server error message on 404', async () => {
      global.fetch = mockFetch({ error: 'Order not found' }, 404);

      await expect(getOrder(999)).rejects.toThrow('Order not found');
    });
  });

  // ---------------------------------------------------------------------------
  // updateOrder
  // ---------------------------------------------------------------------------
  describe('updateOrder()', () => {
    it('PUTs to /api/orders/:id with the update payload', async () => {
      const updates = { status: 'In Progress' };
      const updated = { id: 1, status: 'In Progress' };
      global.fetch = mockFetch(updated);

      const result = await updateOrder(1, updates);

      const [url, options] = fetch.mock.calls[0];
      expect(url).toBe('/api/orders/1');
      expect(options.method).toBe('PUT');
      expect(JSON.parse(options.body)).toEqual(updates);
      expect(result).toEqual(updated);
    });

    it('throws with the server error message on invalid status transition', async () => {
      global.fetch = mockFetch({ error: 'Invalid status transition from New to Closed' }, 400);

      await expect(updateOrder(1, { status: 'Closed' })).rejects.toThrow(
        'Invalid status transition from New to Closed'
      );
    });
  });

  // ---------------------------------------------------------------------------
  // getDashboard
  // ---------------------------------------------------------------------------
  describe('getDashboard()', () => {
    it('GETs /api/dashboard and returns the summary object', async () => {
      const dashboard = {
        totalOrders: 10,
        pendingOrders: 3,
        inProgressOrders: 2,
        completedOrders: 5,
        recentOrders: [],
      };
      global.fetch = mockFetch(dashboard);

      const result = await getDashboard();

      const [url] = fetch.mock.calls[0];
      expect(url).toBe('/api/dashboard');
      expect(result).toEqual(dashboard);
    });

    it('throws on a non-ok response', async () => {
      global.fetch = mockFetch({ error: 'Internal server error' }, 500);

      await expect(getDashboard()).rejects.toThrow('Internal server error');
    });
  });

  // ---------------------------------------------------------------------------
  // Content-Type header
  // ---------------------------------------------------------------------------
  describe('request headers', () => {
    it('sends Content-Type: application/json on every request', async () => {
      global.fetch = mockFetch({ role: 'Admin' });

      await login('admin', 'admin123');

      const [, options] = fetch.mock.calls[0];
      expect(options.headers['Content-Type']).toBe('application/json');
    });
  });
});
