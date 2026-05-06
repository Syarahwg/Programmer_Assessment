import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import RecentOrdersTable from './RecentOrdersTable';

const sampleOrders = [
  {
    id: 1,
    orderNo: 'ORDER0001',
    customerName: 'Ahmad Bin Ali',
    serviceType: 'Repair',
    assignedTechnician: 'Ali',
    status: 'Assigned',
  },
  {
    id: 2,
    orderNo: 'ORDER0002',
    customerName: 'Siti Binti Hassan',
    serviceType: 'Servicing',
    assignedTechnician: 'John',
    status: 'In Progress',
  },
  {
    id: 3,
    orderNo: 'ORDER0003',
    customerName: 'Ravi Kumar',
    serviceType: 'Installation',
    assignedTechnician: null,
    status: 'New',
  },
];

describe('RecentOrdersTable', () => {
  // ── Empty state ────────────────────────────────────────────────────────────

  it('shows empty message when orders array is empty', () => {
    render(<RecentOrdersTable orders={[]} />);
    expect(screen.getByText(/no recent orders/i)).toBeInTheDocument();
  });

  it('shows empty message when orders prop is undefined', () => {
    render(<RecentOrdersTable />);
    expect(screen.getByText(/no recent orders/i)).toBeInTheDocument();
  });

  it('does not render a table when orders is empty', () => {
    render(<RecentOrdersTable orders={[]} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  // ── Column headers ─────────────────────────────────────────────────────────

  it('renders all required column headers', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('Order No')).toBeInTheDocument();
    expect(screen.getByText('Customer Name')).toBeInTheDocument();
    expect(screen.getByText('Service Type')).toBeInTheDocument();
    expect(screen.getByText('Assigned Technician')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  // ── Row data ───────────────────────────────────────────────────────────────

  it('renders order number for each row', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('ORDER0001')).toBeInTheDocument();
    expect(screen.getByText('ORDER0002')).toBeInTheDocument();
    expect(screen.getByText('ORDER0003')).toBeInTheDocument();
  });

  it('renders customer name for each row', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('Ahmad Bin Ali')).toBeInTheDocument();
    expect(screen.getByText('Siti Binti Hassan')).toBeInTheDocument();
    expect(screen.getByText('Ravi Kumar')).toBeInTheDocument();
  });

  it('renders service type for each row', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('Repair')).toBeInTheDocument();
    expect(screen.getByText('Servicing')).toBeInTheDocument();
    expect(screen.getByText('Installation')).toBeInTheDocument();
  });

  it('renders assigned technician for each row', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('Ali')).toBeInTheDocument();
    expect(screen.getByText('John')).toBeInTheDocument();
  });

  it('renders a dash when assigned technician is null', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('renders status for each row', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('Assigned')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  // ── Row count ──────────────────────────────────────────────────────────────

  it('renders the correct number of rows', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    // 3 data rows (tbody tr)
    const rows = screen.getAllByRole('row');
    // 1 header row + 3 data rows
    expect(rows).toHaveLength(4);
  });

  it('renders a single order correctly', () => {
    render(<RecentOrdersTable orders={[sampleOrders[0]]} />);
    expect(screen.getByText('ORDER0001')).toBeInTheDocument();
    expect(screen.getByText('Ahmad Bin Ali')).toBeInTheDocument();
    expect(screen.getByText('Repair')).toBeInTheDocument();
    expect(screen.getByText('Ali')).toBeInTheDocument();
    expect(screen.getByText('Assigned')).toBeInTheDocument();
  });

  // ── Title ──────────────────────────────────────────────────────────────────

  it('renders the section title', () => {
    render(<RecentOrdersTable orders={sampleOrders} />);
    expect(screen.getByText('Recent Orders')).toBeInTheDocument();
  });

  it('renders the section title even when empty', () => {
    render(<RecentOrdersTable orders={[]} />);
    expect(screen.getByText('Recent Orders')).toBeInTheDocument();
  });
});
