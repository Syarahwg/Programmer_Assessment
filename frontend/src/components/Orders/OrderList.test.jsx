import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OrderList from './OrderList';

// Mock the api service module
vi.mock('../../services/api', () => ({
  getOrders: vi.fn(),
  getOrder: vi.fn(),
}));

import { getOrders, getOrder } from '../../services/api';

const sampleOrders = [
  {
    id: 1,
    orderNo: 'ORDER0001',
    customerName: 'Ahmad Bin Ali',
    serviceType: 'Repair',
    assignedTechnician: 'Ali',
    status: 'Assigned',
    quotedPrice: 150.0,
    createdAt: '2025-01-01T10:00:00Z',
  },
  {
    id: 2,
    orderNo: 'ORDER0002',
    customerName: 'Siti Binti Hassan',
    serviceType: 'Servicing',
    assignedTechnician: null,
    status: 'New',
    quotedPrice: 80.5,
    createdAt: '2025-01-02T09:00:00Z',
  },
  {
    id: 3,
    orderNo: 'ORDER0003',
    customerName: 'Ravi Kumar',
    serviceType: 'Installation',
    assignedTechnician: 'John',
    status: 'In Progress',
    quotedPrice: 300.0,
    createdAt: '2025-01-03T08:00:00Z',
  },
];

const sampleOrderDetail = {
  id: 1,
  orderNo: 'ORDER0001',
  customerName: 'Ahmad Bin Ali',
  phone: '0123456789',
  address: 'No. 12, Jalan Sejuk, Shah Alam',
  problemDescription: 'Unit not cooling',
  serviceType: 'Repair',
  quotedPrice: 150.0,
  assignedTechnician: 'Ali',
  adminNotes: 'Check compressor',
  status: 'Assigned',
  createdAt: '2025-01-01T10:00:00Z',
  updatedAt: '2025-01-01T11:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  // Default: getOrder resolves with detail
  getOrder.mockResolvedValue(sampleOrderDetail);
});

describe('OrderList', () => {
  // ── Loading state ──────────────────────────────────────────────────────────

  it('shows loading state while fetching', () => {
    getOrders.mockReturnValue(new Promise(() => {}));
    render(<OrderList />);
    expect(screen.getByText(/loading orders/i)).toBeInTheDocument();
  });

  it('hides loading state after fetch completes', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.queryByText(/loading orders/i)).not.toBeInTheDocument();
    });
  });

  // ── Error state ────────────────────────────────────────────────────────────

  it('shows error message when fetch fails', async () => {
    getOrders.mockRejectedValue(new Error('Network error'));
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('shows fallback error message when error has no message', async () => {
    getOrders.mockRejectedValue({});
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText(/failed to load orders/i)).toBeInTheDocument();
    });
  });

  // ── Empty state ────────────────────────────────────────────────────────────

  it('shows empty message when no orders returned', async () => {
    getOrders.mockResolvedValue([]);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText(/no orders found/i)).toBeInTheDocument();
    });
  });

  // ── Column headers ─────────────────────────────────────────────────────────

  it('renders all required column headers', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText('Order No')).toBeInTheDocument();
      expect(screen.getByText('Customer Name')).toBeInTheDocument();
      expect(screen.getByText('Service Type')).toBeInTheDocument();
      expect(screen.getByText('Assigned Technician')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
      expect(screen.getByText('Quoted Price')).toBeInTheDocument();
      expect(screen.getByText('Created Date')).toBeInTheDocument();
    });
  });

  // ── Row data ───────────────────────────────────────────────────────────────

  it('renders order numbers for each row', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText('ORDER0001')).toBeInTheDocument();
      expect(screen.getByText('ORDER0002')).toBeInTheDocument();
      expect(screen.getByText('ORDER0003')).toBeInTheDocument();
    });
  });

  it('renders customer names for each row', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText('Ahmad Bin Ali')).toBeInTheDocument();
      expect(screen.getByText('Siti Binti Hassan')).toBeInTheDocument();
      expect(screen.getByText('Ravi Kumar')).toBeInTheDocument();
    });
  });

  it('renders a dash when assigned technician is null', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText('—')).toBeInTheDocument();
    });
  });

  it('renders quoted price formatted as RM', async () => {
    getOrders.mockResolvedValue([sampleOrders[0]]);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByText('RM 150.00')).toBeInTheDocument();
    });
  });

  it('renders the correct number of data rows', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      // tbody rows have role="button" (clickable rows), so query by that
      const dataRows = screen.getAllByRole('button', { name: /view details for order/i });
      expect(dataRows).toHaveLength(3);
    });
  });

  // ── Page title ─────────────────────────────────────────────────────────────

  it('renders the Orders page title', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /orders/i, level: 1 })).toBeInTheDocument();
    });
  });

  // ── Status filter dropdown ─────────────────────────────────────────────────

  it('renders the status filter dropdown', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /filter by status/i })).toBeInTheDocument();
    });
  });

  it('renders "All" as the default filter option', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      const select = screen.getByRole('combobox', { name: /filter by status/i });
      expect(select.value).toBe('');
      expect(within(select).getByText('All')).toBeInTheDocument();
    });
  });

  it('renders all 6 valid status options in the dropdown', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      const select = screen.getByRole('combobox', { name: /filter by status/i });
      const options = within(select).getAllByRole('option');
      const optionValues = options.map((o) => o.value);
      expect(optionValues).toContain('New');
      expect(optionValues).toContain('Assigned');
      expect(optionValues).toContain('In Progress');
      expect(optionValues).toContain('Job Done');
      expect(optionValues).toContain('Reviewed');
      expect(optionValues).toContain('Closed');
    });
  });

  // ── Status filter re-fetch (task 9.2) ──────────────────────────────────────

  it('calls getOrders with no status on initial mount', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);
    await waitFor(() => {
      expect(getOrders).toHaveBeenCalledWith(undefined);
    });
  });

  it('re-fetches with status param when filter changes', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);

    await waitFor(() => screen.getByRole('combobox', { name: /filter by status/i }));

    const select = screen.getByRole('combobox', { name: /filter by status/i });
    await userEvent.selectOptions(select, 'New');

    await waitFor(() => {
      expect(getOrders).toHaveBeenCalledWith('New');
    });
  });

  it('re-fetches with different status when filter changes again', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);

    await waitFor(() => screen.getByRole('combobox', { name: /filter by status/i }));

    const select = screen.getByRole('combobox', { name: /filter by status/i });
    await userEvent.selectOptions(select, 'In Progress');

    await waitFor(() => {
      expect(getOrders).toHaveBeenCalledWith('In Progress');
    });
  });

  it('re-fetches with no status when filter is reset to All', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    render(<OrderList />);

    await waitFor(() => screen.getByRole('combobox', { name: /filter by status/i }));

    const select = screen.getByRole('combobox', { name: /filter by status/i });
    await userEvent.selectOptions(select, 'Assigned');
    await userEvent.selectOptions(select, '');

    await waitFor(() => {
      // Last call should be with undefined (All)
      const calls = getOrders.mock.calls;
      expect(calls[calls.length - 1][0]).toBeUndefined();
    });
  });

  // ── Row click opens OrderDetail ────────────────────────────────────────────

  it('opens OrderDetail when a row is clicked', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    getOrder.mockResolvedValue(sampleOrderDetail);
    render(<OrderList />);

    await waitFor(() => screen.getByText('ORDER0001'));

    const row = screen.getByRole('button', { name: /view details for order ORDER0001/i });
    await userEvent.click(row);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  it('calls getOrder with the correct id when a row is clicked', async () => {
    getOrders.mockResolvedValue(sampleOrders);
    getOrder.mockResolvedValue(sampleOrderDetail);
    render(<OrderList />);

    await waitFor(() => screen.getByText('ORDER0001'));

    const row = screen.getByRole('button', { name: /view details for order ORDER0001/i });
    await userEvent.click(row);

    await waitFor(() => {
      expect(getOrder).toHaveBeenCalledWith(1);
    });
  });
});
