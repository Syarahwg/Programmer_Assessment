import { useState, useEffect } from 'react';
import { getOrders } from '../../services/api';
import OrderDetail from './OrderDetail';
import './OrderList.css';

const STATUSES = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed'];

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-MY', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function OrderList() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchOrders() {
      try {
        setLoading(true);
        setError(null);
        const result = await getOrders(statusFilter || undefined);
        if (!cancelled) {
          setOrders(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to load orders');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchOrders();

    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  function handleFilterChange(e) {
    setStatusFilter(e.target.value);
    setSelectedOrderId(null);
  }

  function handleRowClick(orderId) {
    setSelectedOrderId(orderId);
  }

  function handleCloseDetail() {
    setSelectedOrderId(null);
  }

  function handleOrderSaved(updatedOrder) {
    setOrders((prev) =>
      prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
    );
  }

  return (
    <div className="order-list">
      <div className="order-list__header">
        <h1 className="order-list__title">Orders</h1>
        <div className="order-list__filter">
          <label htmlFor="status-filter" className="order-list__filter-label">
            Filter by Status:
          </label>
          <select
            id="status-filter"
            className="order-list__filter-select"
            value={statusFilter}
            onChange={handleFilterChange}
          >
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && (
        <div className="order-list__loading">Loading orders…</div>
      )}

      {error && !loading && (
        <div className="order-list__error">{error}</div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="order-list__empty">No orders found.</div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="order-list__table-wrapper">
          <table className="order-list__table">
            <thead>
              <tr>
                <th>Order No</th>
                <th>Customer Name</th>
                <th>Service Type</th>
                <th>Assigned Technician</th>
                <th>Status</th>
                <th>Quoted Price</th>
                <th>Created Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="order-list__row"
                  onClick={() => handleRowClick(order.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRowClick(order.id);
                    }
                  }}
                  aria-label={`View details for order ${order.orderNo}`}
                >
                  <td>{order.orderNo}</td>
                  <td>{order.customerName}</td>
                  <td>{order.serviceType}</td>
                  <td>{order.assignedTechnician || '—'}</td>
                  <td>
                    <span
                      className={`status-badge status-badge--${order.status
                        .toLowerCase()
                        .replace(/\s+/g, '-')}`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td>RM {Number(order.quotedPrice).toFixed(2)}</td>
                  <td>{formatDate(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrderId !== null && (
        <OrderDetail
          orderId={selectedOrderId}
          onClose={handleCloseDetail}
          onSaved={handleOrderSaved}
        />
      )}
    </div>
  );
}

export default OrderList;
