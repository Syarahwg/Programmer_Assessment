import './RecentOrdersTable.css';

function RecentOrdersTable({ orders }) {
  if (!orders || orders.length === 0) {
    return (
      <div className="recent-orders-table">
        <h2 className="recent-orders-table__title">Recent Orders</h2>
        <div className="recent-orders-table__empty">No recent orders</div>
      </div>
    );
  }

  return (
    <div className="recent-orders-table">
      <h2 className="recent-orders-table__title">Recent Orders</h2>
      <div className="recent-orders-table__wrapper">
        <table className="recent-orders-table__table">
          <thead>
            <tr>
              <th>Order No</th>
              <th>Customer Name</th>
              <th>Service Type</th>
              <th>Assigned Technician</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>{order.orderNo}</td>
                <td>{order.customerName}</td>
                <td>{order.serviceType}</td>
                <td>{order.assignedTechnician || '—'}</td>
                <td>
                  <span className={`status-badge status-badge--${order.status.toLowerCase().replace(/\s+/g, '-')}`}>
                    {order.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default RecentOrdersTable;
